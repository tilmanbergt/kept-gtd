/**
 * The day page's capture pipeline (docs/dev/history/technical-design-day-page.md §4; requirements
 * R7-R13, R19): headless, registered from index.js and App while the Day page module is on.
 *
 * The pen-up handler is synchronous and tiny - it notes each stroke in the record and queues work;
 * the pen is never blocked. Everything else runs one job at a time on the host queue: reading a
 * stroke's points, and for a box, a gutter line or a dot the row's step - recognise, file, restyle,
 * mark - as domain/dayPage/rows.ts decides. Page edits (restyles) hold the page-write gate.
 * Strokes on any note that isn't a day page are noted and then left alone. Every stroke is read
 * with the layout of the page it lies on (technical-design-day-page-layouts.md §3.3).
 *
 * Logs counts, ids, kinds and times only - never what was written.
 */
import {modulesOf} from '../../domain/features';
import {dayPageOf, DayPageSettings} from '../../domain/dayPage/dayPageSettings';
import {classifyStroke, gatherRow, gatherSlot, gutterTimes, isTooLittle, lineOfBox, linesOfBox, MAX_BOX_LINES, PEN, PlacedStroke, StrokeClass} from '../../domain/dayPage/ink';
import {DayLayout, PAGE, slotBand, yOfTime, zoneOf} from '../../domain/dayPage/layout';
import type {MeetingBar} from '../../domain/dayPage/printed';
import {isDayNotePath} from '../../domain/dayPage/pageRef';
import {normalizeNotePath} from '../../domain/returnContext';
import {cutAbove, Effect, onCommit, onDot, onFailed, onFiled, onMarkFinished, onRecognised, onReplaced, overlaps, recommitTarget, Row, rowId, Step, todoRowAt} from '../../domain/dayPage/rows';
import {normaliseRowText} from '../../domain/dayPage/text';
import {HostQueue} from '../../domain/hostQueue';
import {PageWriteGate} from '../../domain/pageWriteGate';
import {payloadItems, rectOfRecognizeResult, sameStroke} from '../../domain/penCoordinates';
import {kindOf, PenUpRecord, RecordEntry, storedStrokeOf} from '../../domain/penUpRecord';
import {GtdParaSettings} from '../../domain/settings';
import {MarkSource, PxRect, StoredStroke} from '../../domain/marks';
import {INTERNAL_STORAGE} from '../../supernote/devicePaths';
import {getCurrentNotePath} from '../../supernote/hostContext';
import {getElements} from '../../supernote/noteFileApi';
import {restyleStroke} from '../../supernote/pageEdits';
import {addLifeHandler, addPenUpHandler, hasPenUpHandler, removeLifeHandler, removePenUpHandler} from '../../supernote/penUpListener';
import {readPenUpStroke} from '../../supernote/penUpStrokeRead';
import {recognizeStrokes} from '../../supernote/strokeRecognition';
import {errorMessage} from '../../utils/errorMessage';
import {log, logError, logWarn} from '../../utils/log';
import {currentKnownTagIndex} from '../knownTagIndex';
import {getLearnedFixesSync, loadLearnedFixes} from '../learnedTagFixes';
import {closeMarkQuietly, createMarkFromStrokes} from '../marks';
import {loadSettings} from '../settingsStorage';
import {dateOfDayPage, findDayPage, forgetDayPages} from './dayNote';
import {fileRow, itemAsWritten, keptVersion} from './filing';
import {layoutOfPage} from './pageLayout';
import {barOfMeeting, printedContent} from './refresh';
import {forgetTemplateRegistry} from './template';
import {readRowBox, replaceRow, rewriteRowBox} from './rowWrites';
import {flushRecord, forgetRecord, getRow, putRow, rowsOfDay, rowsWhere} from './record';

const KEY = 'dayPage';
/** A row's error when its text box was edited on the page after the item changed in Kept (R17). */
export const CHANGED_IN_KEPT = 'changed in Kept';
/** NOTE's shape type: a stroke the user drew that NOTE turned into a shape is still theirs. */
const SHAPE_TYPE = 700;
/** How far (page pixels) a dot may be from the lower end of a meeting's gutter line. */
const DOT_REACH = 30;
/** A dot NOTE announces again at the same number and place within this time is the same dot. */
const DOT_REPEAT_MS = 10_000;

const record = new PenUpRecord();
/** Pen-ups ignored as repeats, for the log. */
const counts = {repeated: 0, sameCommit: 0, sameDot: 0};
const queue = new HostQueue((label, error) => logError('dayPage: job failed', label, errorMessage(error)));
/** Held by every page edit of the day page (capture jobs and the write window). */
export const dayPageGate = new PageWriteGate();

/** The open note, asked once per life event (the user may have switched notes in between). */
let openNote: {path: string | null} | null = null;

const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/** Starts or stops capturing to match the module switch (index.js at start, App and Settings on change). */
export function syncDayPageCapture(on: boolean): void {
  if (on && !hasPenUpHandler(KEY)) {
    if (addPenUpHandler(KEY, onPenUp)) {
      addLifeHandler(KEY, onLife);
      log('dayPage: capture on');
    }
  } else if (!on && hasPenUpHandler(KEY)) {
    removePenUpHandler(KEY);
    removeLifeHandler(KEY);
    log('dayPage: capture off');
  }
}

/** Whether the pen-up handler is registered (tests, debug bundle). */
export function dayPageCaptureOn(): boolean {
  return hasPenUpHandler(KEY);
}

/** Resolves once every queued job has run (tests; the write window). */
export function whenDayPageIdle(): Promise<void> {
  return new Promise(resolve => queue.queue('idle', async () => resolve()));
}

function onLife(): void {
  openNote = null;
  strokeLayouts.clear();
  queue.queue('flush', flushRecord);
}

/** Strokes already noted, by uuid: NOTE can announce a stroke more than once (R19: one commit per stroke). */
const seen = new Set<string>();
const SEEN_MAX = 2000;

function onPenUp(payload: unknown, at: number): void {
  for (const item of payloadItems(payload)) {
    const page = num(item.pageNum);
    const number = num(item.numInPage);
    if (page === null || number === null) {continue;}
    const id = typeof item.uuid === 'string' ? item.uuid : null;
    if (id) {
      if (seen.has(id)) {
        counts.repeated += 1;
        continue;
      }
      if (seen.size >= SEEN_MAX) {seen.clear();}
      seen.add(id);
    }
    const type = num(item.type);
    const thickness = num(item.thickness);
    const kind = kindOf(type, thickness);
    if (kind === 'other' && type !== SHAPE_TYPE) {continue;}
    const stroke = item.stroke && typeof item.stroke === 'object' ? (item.stroke as Record<string, unknown>) : {};
    const rect = rectOfRecognizeResult(item.recognizeResult);
    const entry: RecordEntry = {
      at,
      notePath: '',
      page,
      num: number,
      rect,
      kind,
      thickness,
      penColor: num(stroke.penColor),
      penType: num(stroke.penType),
      layerNum: num(item.layerNum),
      maxX: num(item.maxX),
      maxY: num(item.maxY),
      points: null,
      pressures: null,
      error: null,
    };
    record.add(entry);
    if (kind === 'trail' || !rect) {continue;}
    const uuid = typeof item.uuid === 'string' ? item.uuid : null;
    // One job per stroke, in pen-up order: where it lies needs the page's layout (a host read).
    queue.queue('dayPage.stroke', async () => {
      entry.notePath = (await currentNote()) ?? '';
      const layout = entry.notePath ? await strokeLayout(entry.notePath, page) : null;
      if (!layout) {return;}
      const zone = zoneOf(layout, rect);
      if (uuid && zone !== 'header' && zone !== 'printed' && zone !== 'outside') {
        record.setPoints(at, number, await readPenUpStroke(uuid));
      }
      const cls = classifyStroke(layout, {rect});
      if (cls === 'box' || cls === 'gutterLine' || cls === 'dot') {await onSignal(entry, cls);}
    });
  }
}

/** Per open note and page: the layout its strokes are read with (null: not a day page). Cleared on life events. */
const strokeLayouts = new Map<string, DayLayout | null>();

/** The layout of `page` of the open note `path` when it is a day page of the module's folder, else null. */
async function strokeLayout(path: string, page: number): Promise<DayLayout | null> {
  const key = `${path}|${page}`;
  if (strokeLayouts.has(key)) {return strokeLayouts.get(key)!;}
  const settings = await loadSettings();
  let layout: DayLayout | null = null;
  if (modulesOf(settings).dayPage && isDayNotePath(path, `${INTERNAL_STORAGE}/${dayPageOf(settings).folder}`)) {
    const date = await dateOfDayPage(path, page);
    layout = date ? await layoutOfPage({path, page, date}) : null;
  }
  strokeLayouts.set(key, layout);
  return layout;
}

async function currentNote(): Promise<string | null> {
  if (!openNote) {
    const raw = await getCurrentNotePath();
    openNote = {path: raw ? normalizeNotePath(raw) : null};
  }
  return openNote.path;
}

/** Everything a row's step needs, read once per signal. */
interface Job {
  settings: GtdParaSettings;
  dayPage: DayPageSettings;
  path: string;
  page: number;
  date: string;
  /** The layout of the date's page: every place on it is read with this. */
  layout: DayLayout;
  /** The signal stroke's pen-up time, for the timing log. */
  at: number;
  /** A dot's place: it is replaced with the row's ink. */
  dotRect: PxRect | null;
}

async function onSignal(entry: RecordEntry, cls: StrokeClass): Promise<void> {
  const settings = await loadSettings();
  if (!modulesOf(settings).dayPage || !entry.rect) {return;}
  const dayPage = dayPageOf(settings);
  const path = await currentNote();
  if (!path || !isDayNotePath(path, `${INTERNAL_STORAGE}/${dayPage.folder}`)) {return;}
  const date = await dateOfDayPage(path, entry.page);
  if (!date) {return;}
  // Read again by the page's date: a page moved since the stroke's layout was cached is read right.
  const layout = await layoutOfPage({path, page: entry.page, date});
  if (!layout || classifyStroke(layout, {rect: entry.rect}) !== cls) {return;}
  const job: Job = {settings, dayPage, path, page: entry.page, date, layout, at: entry.at, dotRect: cls === 'dot' ? entry.rect : null};
  if (cls === 'box') {await onBox(job, entry, entry.rect);}
  else if (cls === 'gutterLine') {await onGutterLine(job, entry, entry.rect);}
  else {await onDotStroke(job, entry, entry.rect);}
}

/** The strokes the record holds for a page of a note. */
function entriesOf(path: string, page: number): RecordEntry[] {
  return record.strokesSince(path, page, 0);
}

/**
 * The row's ink: the strokes the record saw in its line or slot (on the page the row was written
 * on) that are still on the page now - an erased stroke stays in the record but must not be read
 * again on a re-commit. Found by place, as element numbers change.
 */
async function inkOf(job: Job, row: Row): Promise<PlacedStroke[]> {
  // A number stands for the newest stroke the record saw with it (numbers are reused after an erase).
  const latest = new Map<number, RecordEntry>();
  for (const e of entriesOf(row.notePath, row.page)) {latest.set(e.num, e);}
  const placed = [...latest.values()].filter(e => e.rect).map(e => ({num: e.num, rect: e.rect!}));
  let ink: PlacedStroke[];
  if (row.kind === 'todo' && row.line !== null) {ink = gatherRow(job.layout, row.line, placed, new Set(), row.lines ?? 1);}
  else {
    const band = slotBand(job.layout, row.start ?? '', row.end ?? '');
    ink = gatherSlot(job.layout, band.top, band.bottom, placed);
  }
  if (ink.length === 0) {return ink;}
  const onPage = (await getElements(job.page, job.path))
    .filter(el => el.type === 0)
    .map(el => rectOfRecognizeResult((el as {recognizeResult?: unknown}).recognizeResult))
    .filter((r): r is PxRect => r !== null);
  return ink.filter(s => onPage.some(r => sameStroke(r, s.rect)));
}

/**
 * The row's own commit stroke announced again (a repeat, or after Kept changed its colour) - not a
 * new box: same number and same place. A box drawn again is a new stroke with a new number.
 */
function isSameCommit(row: Row, entry: RecordEntry): boolean {
  if (row.commitNum !== entry.num || !entry.rect) {return false;}
  const commit = entriesOf(row.notePath, row.page).filter(e => e.num === row.commitNum && e !== entry).pop();
  if (!commit?.rect || !sameStroke(commit.rect, entry.rect)) {return false;}
  counts.sameCommit += 1;
  log('dayPage: commit stroke again, ignored', row.kind, `repeated=${counts.repeated}`, `sameCommit=${counts.sameCommit}`);
  return true;
}

async function onBox(job: Job, entry: RecordEntry, rect: NonNullable<RecordEntry['rect']>): Promise<void> {
  const covered = linesOfBox(job.layout, rect);
  if (covered.length === 0) {return;}
  // A box over a row's first line, or over its handwriting, commits that row again (R10b).
  const rows = await rowsOfDay(job.path, job.date);
  const earlier = recommitTarget(rows, covered);
  if (earlier && isSameCommit(earlier, entry)) {return;}
  const line = earlier?.line !== undefined && earlier.line !== null ? Math.min(earlier.line, covered[0]) : covered[0];
  // A new row on a line a typed row still held: that row ends above it.
  if (!earlier) {
    for (const cut of cutAbove(rows, line)) {await putRow(cut);}
  }
  const last = covered[covered.length - 1];
  const lines = Math.min(MAX_BOX_LINES, last - line + 1);
  const id = earlier?.id ?? rowId('todo', job.date, line);
  const fresh = {id, kind: 'todo' as const, notePath: job.path, page: job.page, date: job.date, line, lines, start: null, end: null, commitNum: entry.num};
  const ink = await inkOf(job, {...fresh, state: 'received', inkNums: [], text: null, item: null, markId: null, error: null});
  log('dayPage: box', `line=${line}`, `lines=${lines}`, `ink=${ink.length}`, `recommit=${earlier !== null}`);
  await run(job, onCommit(earlier, fresh, ink.length > 0));
}


async function onGutterLine(job: Job, entry: RecordEntry, rect: NonNullable<RecordEntry['rect']>): Promise<void> {
  const times = gutterTimes(job.layout, rect);
  const earlier = (await rowsOfDay(job.path, job.date)).find(r => r.kind === 'meeting' && r.start && r.end && overlaps({start: r.start, end: r.end}, times)) ?? null;
  if (earlier && isSameCommit(earlier, entry)) {return;}
  const id = earlier?.id ?? rowId('meeting', job.date, times.start);
  const fresh = {id, kind: 'meeting' as const, notePath: job.path, page: job.page, date: job.date, line: null, start: times.start, end: times.end, commitNum: entry.num};
  const ink = await inkOf(job, {...fresh, state: 'received', inkNums: [], text: null, item: null, markId: null, error: null});
  log('dayPage: gutter line', `ink=${ink.length}`, `recommit=${earlier !== null}`);
  await run(job, onCommit(earlier, fresh, ink.length > 0));
}

/**
 * NOTE can announce a dot again with a new id, moments later (also after Kept changed the page):
 * the same number at the same place within DOT_REPEAT_MS is the dot already handled.
 */
function isRepeatedDot(job: Job, entry: RecordEntry, rect: PxRect): boolean {
  const repeat = entriesOf(job.path, job.page).some(
    e => e !== entry && e.num === entry.num && !!e.rect && sameStroke(e.rect, rect) && e.at <= entry.at && entry.at - e.at <= DOT_REPEAT_MS,
  );
  if (repeat) {
    counts.sameDot += 1;
    log('dayPage: dot again, ignored', `sameDot=${counts.sameDot}`);
  }
  return repeat;
}

async function onDotStroke(job: Job, entry: RecordEntry, rect: NonNullable<RecordEntry['rect']>): Promise<void> {
  if (isRepeatedDot(job, entry, rect)) {return;}
  const rows = await rowsOfDay(job.path, job.date);
  let row: Row | null = null;
  if (zoneOf(job.layout, rect) === 'box') {
    const line = lineOfBox(job.layout, rect);
    row = line === null ? null : todoRowAt(rows, line);
  } else {
    // A dot at the lower end of a meeting's gutter line or bar (where the line ended, else its end time).
    const y = (rect.top + rect.bottom) / 2;
    row = rows.find(r => {
      if (r.kind !== 'meeting' || !r.end) {return false;}
      const end = rectOfNum(r, r.commitNum)?.bottom ?? yOfTime(job.layout, r.end);
      return Math.abs(y - end) <= DOT_REACH;
    }) ?? null;
  }
  if (!row) {return;}
  log('dayPage: dot', row.kind, row.state);
  await run(job, onDot(row, job.dayPage.replaceMode, (await inkOf(job, row)).length > 0));
}

/** Executes a step's effects in order, storing the row after each; follow-up steps run the same way. */
async function run(job: Job, step: Step): Promise<void> {
  let row = step.row;
  await putRow(row);
  for (const effect of step.effects) {
    try {
      const next = await perform(job, row, effect);
      if (next) {
        await run(job, next);
        return;
      }
    } catch (e) {
      row = onFailed(row, errorMessage(e));
      await putRow(row);
      logWarn('dayPage: row failed', row.kind, effect.kind, errorMessage(e));
      break;
    }
  }
  await flushRecord();
}

/** One effect; returns the follow-up step when the effect moves the row on. */
async function perform(job: Job, row: Row, effect: Effect): Promise<Step | null> {
  switch (effect.kind) {
    case 'restyle':
      await restyle(job, effect.num, rectOfNum(row, effect.num), effect.colour);
      return null;
    case 'recognise':
      return recognise(job, row);
    case 'file': {
      const item = await fileRow(job.settings, row, effect.text, await otherItemTexts(row));
      log('dayPage: row filed', row.kind, `boxToFiledMs=${Date.now() - job.at}`);
      return onFiled(row, item, job.dayPage.replaceMode);
    }
    case 'mark': {
      const markId = await markRow(job, row);
      await putRow({...row, markId});
      return null;
    }
    case 'replace':
      {
        // The ink, the stroke that committed the row and the dot make way for Kept's version: a
        // todo's text box (`☐ …` where the box was), a meeting's bar and title (layouts design L10).
        const commit = rectOfNum(row, row.commitNum);
        const bar = row.kind === 'meeting' ? meetingBarOf(job, row) : null;
        const {lines} = await withGate(() => replaceRow(job.layout, row, job.page, job.path, [...inkRects(row), ...(commit ? [commit] : []), ...(job.dotRect ? [job.dotRect] : [])], bar));
        return {row: onReplaced(row, lines), effects: []};
      }
    case 'readBack':
      await readBack(job, row);
      return null;
    case 'closeMark':
      await closeMarkQuietly(effect.markId);
      return null;
  }
}

/** A meeting row's bar: its times, its column beside the day's other meetings (as refresh.ts prints them). */
function meetingBarOf(job: Job, row: Row): MeetingBar {
  const day = printedContent(job.settings, row.date, 'none', null).meetings;
  return barOfMeeting(job.layout, day, row.start ?? '', row.end ?? '');
}

/** The item texts of the other rows of the row's day (a renamed todo is found without taking theirs). */
async function otherItemTexts(row: Row): Promise<string[]> {
  return (await rowsOfDay(row.notePath, row.date)).filter(r => r.id !== row.id && r.item).map(r => r.item!.text);
}

/** Where the record saw stroke `num` of the row's page. */
function rectOfNum(row: Row, strokeNum: number): PxRect | null {
  return entriesOf(row.notePath, row.page).filter(e => e.num === strokeNum).pop()?.rect ?? null;
}

async function withGate<T>(write: () => Promise<T>): Promise<T> {
  const end = dayPageGate.begin();
  try {
    return await write();
  } finally {
    end();
  }
}

/** Where the record saw the row's ink. */
function inkRects(row: Row): PxRect[] {
  return row.inkNums.map(n => rectOfNum(row, n)).filter((r): r is PxRect => r !== null);
}

/**
 * R9a / R17: the row's text box was edited on the page - its item takes the new text, unless the
 * item was changed in Kept since; then the box is left for the write window (Kept wins).
 */
async function readBack(job: Job, row: Row): Promise<'none' | 'taken' | 'notTaken'> {
  const text = await readRowBox(row, job.page, job.path);
  if (text === null || text === row.text || !row.item) {return 'none';}
  if (!(await itemAsWritten(job.settings, row.item, row.date))) {
    await putRow({...row, error: CHANGED_IN_KEPT});
    log('dayPage: page edit not taken, changed in Kept', row.kind);
    return 'notTaken';
  }
  const item = await fileRow(job.settings, row, text, await otherItemTexts(row));
  await putRow({...row, text, item, error: null});
  log('dayPage: page edit taken', row.kind);
  return 'taken';
}

async function restyle(job: Job, strokeNum: number, rect: PxRect | null, colour: keyof typeof PEN): Promise<void> {
  if (!job.dayPage.colourFeedback) {return;}
  const end = dayPageGate.begin();
  try {
    const error = await restyleStroke(job.path, job.page, strokeNum, rect, PEN[colour], true);
    if (error) {logWarn('dayPage: restyle failed', colour, error);}
    else {log('dayPage: restyled', colour, `msSincePenUp=${Date.now() - job.at}`);}
  } finally {
    end();
  }
}

/**
 * The stored strokes of numbers `nums` on the row's page. Numbers are reused after an erase, so a
 * number stands for the latest stroke the record saw with it.
 */
function strokesOf(row: Row, nums: number[]): StoredStroke[] {
  const latest = new Map<number, RecordEntry>();
  for (const e of entriesOf(row.notePath, row.page)) {latest.set(e.num, e);}
  return nums
    .map(n => latest.get(n))
    .filter((e): e is RecordEntry => e !== undefined)
    .map(e => storedStrokeOf(e, PAGE))
    .filter((s): s is StoredStroke => s !== null);
}

async function recognise(job: Job, row: Row): Promise<Step> {
  const ink = await inkOf(job, row);
  const nums = ink.map(s => s.num);
  const strokes = strokesOf(row, nums);
  const result = await recognizeStrokes(strokes, '', PAGE, job.page);
  if (result.error) {throw new Error(`recognition: ${result.error}`);}
  await loadLearnedFixes();
  const {text, learnedFixes} = normaliseRowText(result.text, row.kind, currentKnownTagIndex([]), getLearnedFixesSync());
  const tooLittle = isTooLittle(text, strokes.length);
  log('dayPage: recognised', row.kind, `strokes=${strokes.length}`, `chars=${text.length}`, `learned=${learnedFixes}`, `tooLittle=${tooLittle}`, `ms=${result.ms}`);
  return onRecognised(row, {text, inkNums: nums, tooLittle});
}

async function markRow(job: Job, row: Row): Promise<string> {
  const strokes = strokesOf(row, row.inkNums);
  const rects = entriesOf(row.notePath, row.page).filter(e => row.inkNums.includes(e.num) && e.rect).map(e => e.rect!);
  const rect = rects.length
    ? {left: Math.min(...rects.map(r => r.left)), top: Math.min(...rects.map(r => r.top)), right: Math.max(...rects.map(r => r.right)), bottom: Math.max(...rects.map(r => r.bottom))}
    : null;
  return createMarkFromStrokes({notePath: job.path, page: job.page, strokes, rect, pageSize: PAGE, source: {kind: 'day', date: job.date, rowId: row.id}});
}

/**
 * A day-page row's mark was saved or discarded on the marks screen (design-day-page §6.2): the row
 * follows on the capture queue. Save: the item is filed already, the row is recognised and its box
 * turns black - now when the day note is open (then "immediately" also replaces it), else in the
 * write window. Discard: the row settles as it is, its box stays light grey.
 */
export function settleDayMark(notePath: string, source: MarkSource, savedText: string | null): Promise<void> {
  return new Promise(resolve => {
    queue.queue('dayPage.markFinished', async () => {
      try {
        const row = await getRow(notePath, source.rowId, source.date);
        if (!row) {return;}
        let next = onMarkFinished(row, savedText === null ? null : {text: savedText});
        log('dayPage: mark finished', row.kind, `saved=${savedText !== null}`);
        await putRow(next);
        if (savedText === null || (await currentNote()) !== notePath) {return;}
        const settings = await loadSettings();
        const layout = await layoutOfPage({path: notePath, page: row.page, date: row.date});
        if (!layout) {return;}
        const job: Job = {settings, dayPage: dayPageOf(settings), path: notePath, page: row.page, date: row.date, layout, at: Date.now(), dotRect: null};
        await restyle(job, row.commitNum, rectOfNum(row, row.commitNum), 'black');
        next = {...next, pendingColour: null};
        await putRow(next);
        await run(job, {row: next, effects: job.dayPage.replaceMode === 'immediate' ? [{kind: 'replace'}] : []});
      } finally {
        await flushRecord();
        resolve();
      }
    });
  });
}

/** Runs `write` on the capture queue inside the page-write gate (the Page pill's printed elements). */
export function queueDayPageWrite<T>(label: string, write: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    queue.queue(label, async () => {
      try {
        resolve(await withGate(write));
      } catch (e) {
        // silent: the caller gets the error and logs it
        reject(e);
      }
    });
  });
}

/** What the write window did, for the log and the status line. */
export interface WindowResult {
  rerun: number;
  recoloured: number;
  replaced: number;
  editsTaken: number;
  /** Text-box edits not taken because the item changed in Kept (R17). */
  editsNotTaken: number;
}

/**
 * The write window (design-day-page §5.2), on the capture queue so it never meets a pen-up job:
 * with the day note `path` open, rows cut off or failed run again, boxes get their pending colour,
 * "when Kept opens" replaces recognised rows, `printToday` rewrites today's printed elements, and
 * today's text boxes are read back - an edit is taken while the item reads as Kept wrote it, else
 * Kept's version goes back into the box. Never throws; a row that fails again stays failed.
 */
export function runWriteWindow(settings: GtdParaSettings, path: string, today: string, printToday: () => Promise<unknown>): Promise<WindowResult> {
  const result: WindowResult = {rerun: 0, recoloured: 0, replaced: 0, editsTaken: 0, editsNotTaken: 0};
  return new Promise(resolve => {
    queue.queue('dayPage.window', async () => {
      try {
        openNote = {path};
        await flushRecord();
        const dayPage = dayPageOf(settings);
        // Pages move when a day is inserted or reordered: each row's page is found by its day's keyword.
        const pages = new Map<string, number | null>();
        const pageOfDay = async (date: string): Promise<number | null> => {
          if (!pages.has(date)) {
            const ref = await findDayPage(dayPage, date);
            pages.set(date, ref && normalizeNotePath(ref.path) === path ? ref.page : null);
          }
          return pages.get(date) ?? null;
        };
        const jobOf = async (row: Row, page: number): Promise<Job | null> => {
          const layout = await layoutOfPage({path, page, date: row.date});
          return layout ? {settings, dayPage, path, page, date: row.date, layout, at: Date.now(), dotRect: null} : null;
        };
        const year = Number(/(\d{4})\.note$/.exec(path)?.[1] ?? today.slice(0, 4));
        for (const row of await rowsWhere(year, r => r.notePath === path)) {
          try {
            const page = await pageOfDay(row.date);
            const job = page === null ? null : await jobOf(row, page);
            if (!job) {continue;}
            await windowRow(job, row, result);
          } catch (e) {
            logWarn('dayPage window: row failed', row.kind, errorMessage(e));
          }
        }
        await withGate(printToday).catch(e => logWarn('dayPage window: printing failed', errorMessage(e)));
        const todaysRows = await rowsOfDay(path, today);
        const todaysPage = await pageOfDay(today);
        for (const row of todaysPage === null ? [] : todaysRows.filter(r => r.state === 'replaced')) {
          try {
            const job = await jobOf(row, todaysPage!);
            if (!job) {continue;}
            const read = await readBack(job, row);
            if (read === 'taken') {result.editsTaken += 1;}
            const current = (await getRow(path, row.id, row.date)) ?? row;
            if (current.error === CHANGED_IN_KEPT) {
              result.editsNotTaken += 1;
              await keptWins(job, current, todaysRows.filter(r => r.id !== row.id).map(r => r.item?.text ?? ''));
            }
          } catch (e) {
            logWarn('dayPage window: reading a text box failed', row.kind, errorMessage(e));
          }
        }
        log('dayPage window', `rerun=${result.rerun}`, `recoloured=${result.recoloured}`, `replaced=${result.replaced}`, `taken=${result.editsTaken}`, `notTaken=${result.editsNotTaken}`);
      } catch (e) {
        logError('dayPage window failed', errorMessage(e));
      } finally {
        await flushRecord();
        resolve(result);
      }
    });
  });
}

/** One row in the write window; returns it as stored afterwards. */
async function windowRow(job: Job, row: Row, result: WindowResult): Promise<Row> {
  const again = async (effects: Effect[]) => {
    result.rerun += 1;
    await run(job, {row: {...row, state: 'received', error: null}, effects});
    return (await getRow(row.notePath, row.id, row.date)) ?? row;
  };
  if (row.state === 'received' || (row.state === 'failed' && !row.item)) {
    // Filing cut off or refused: the text is known. Recognition cut off: only with the ink still known.
    if (row.text) {return again([{kind: 'file', text: row.text, update: row.item}]);}
    if ((await inkOf(job, row)).some(s => strokesOf(row, [s.num]).length > 0)) {return again([{kind: 'recognise'}]);}
    if (row.state !== 'failed') {await putRow(onFailed(row, 'ink not known any more'));}
    return row;
  }
  const commitRect = rectOfNum(row, row.commitNum);
  // Without its place, a stroke is found by its number - only safe on the page it was written on.
  if (row.pendingColour && (commitRect || job.page === row.page)) {
    await restyle(job, row.commitNum, commitRect, row.pendingColour);
    row = {...row, pendingColour: null};
    await putRow(row);
    result.recoloured += 1;
  }
  if (row.state === 'recognised' && job.dayPage.replaceMode === 'onOpen' && inkRects(row).length > 0) {
    await run(job, {row, effects: [{kind: 'replace'}]});
    result.replaced += 1;
    return (await getRow(row.notePath, row.id, row.date)) ?? row;
  }
  return row;
}

/** R17: the item changed in Kept since the text box was written - Kept's version goes into the box. */
async function keptWins(job: Job, row: Row, otherTexts: string[]): Promise<void> {
  const item = await keptVersion(job.settings, row, otherTexts);
  if (!item) {
    log('dayPage window: Kept\'s version not found, text box left', row.kind);
    return;
  }
  await withGate(() => rewriteRowBox(job.layout, row, job.page, job.path, item.text, row.kind === 'meeting' ? meetingBarOf(job, row) : null));
  await putRow({...row, item, text: item.text, error: null});
  log('dayPage window: text box rewritten', row.kind);
}

/** Test-only: a fresh start - listener off, nothing noted, nothing remembered of any note. */
export function __resetDayPageCapture(): void {
  syncDayPageCapture(false);
  record.clear();
  seen.clear();
  counts.repeated = 0;
  counts.sameCommit = 0;
  openNote = null;
  strokeLayouts.clear();
  forgetRecord();
  forgetDayPages();
  forgetTemplateRegistry();
}
