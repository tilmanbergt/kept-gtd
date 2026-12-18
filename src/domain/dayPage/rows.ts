/**
 * The commit state machine of a day-page row (docs/dev/history/technical-design-day-page.md §3.1,
 * §4, §5.1; requirements R7-R10b, R13, R17, R18). Pure: each event returns the row's next state
 * and the effects to perform, so storage/dayPage/capture.ts only executes them.
 *
 *   waiting ──ink + dot──▶ received
 *   received ──read──▶ recognised (filed, box black)  │  tooLittle (box light grey, a mark)
 *   recognised ──dot──▶ replaced (ink → typed text box with a tick)
 *   replaced ──dot──▶ replaced (the text box is read back into the item)
 *   any ──new box in the same row──▶ received (re-commit: the row's item is updated, R10b)
 *   received ──error──▶ failed (rerun by the write window)
 *
 * A row is a todo (a writing line, committed by a box) or a meeting (a stretch of the schedule,
 * committed by a gutter line). A box drawn on an empty line waits: a dot in it commits once
 * something is written.
 */
import type {FeedbackColour} from './ink';
import type {ReplaceMode} from './dayPageSettings';

export type RowKind = 'todo' | 'meeting';
export type RowStateName = 'waiting' | 'received' | 'recognised' | 'tooLittle' | 'replaced' | 'failed';

/** Where the row's item lives once filed: its owner (a Project, an Area or the Inbox) and its text as written. */
export interface ItemRef {
  owner: 'project' | 'area' | 'inbox';
  /** The owner's folder (the Inbox's folder for the Inbox). */
  path: string;
  kind: 'task' | 'meeting';
  /** The todo's text or the meeting's title as Kept wrote it, to find the line again. */
  text: string;
}

export interface Row {
  id: string;
  kind: RowKind;
  notePath: string;
  page: number;
  date: string;
  /** Todo: the writing line (0-based); its first line when it covers several. */
  line: number | null;
  /** Todo: how many lines its box covers (absent: one). */
  lines?: number;
  /** Meeting: the snapped times of its gutter line. */
  start: string | null;
  end: string | null;
  state: RowStateName;
  /** The commit stroke (box or gutter line) and its place, to restyle and to match a re-commit. */
  commitNum: number;
  /** Stroke numbers of the row's ink at the last commit. */
  inkNums: number[];
  text: string | null;
  item: ItemRef | null;
  markId: string | null;
  error: string | null;
  /** A colour the box should have but couldn't get yet (the day note wasn't open); the write window sets it. */
  pendingColour?: FeedbackColour | null;
}

export type Effect =
  | {kind: 'restyle'; num: number; colour: FeedbackColour}
  | {kind: 'recognise'}
  | {kind: 'file'; text: string; update: ItemRef | null}
  | {kind: 'mark'}
  | {kind: 'closeMark'; markId: string}
  | {kind: 'replace'}
  | {kind: 'readBack'};

export interface Step {
  row: Row;
  effects: Effect[];
}

/** The row id: a todo by its line, a meeting by its start, both on their day (page numbers move, R2). */
export function rowId(kind: RowKind, date: string, place: number | string): string {
  return `${date}-${kind === 'todo' ? 'l' : 's'}${place}`;
}

/** A commit stroke landed: a new row, or a re-commit of `existing` (R10b). `hasInk`: the row has strokes. */
export function onCommit(existing: Row | null, fresh: Omit<Row, 'state' | 'text' | 'item' | 'markId' | 'error' | 'inkNums'>, hasInk: boolean): Step {
  const base: Row = existing
    ? {...existing, commitNum: fresh.commitNum, start: fresh.start ?? existing.start, end: fresh.end ?? existing.end, lines: fresh.lines ?? existing.lines, error: null}
    : {...fresh, state: 'received', inkNums: [], text: null, item: null, markId: null, error: null};
  if (!hasInk) {return {row: {...base, state: 'waiting'}, effects: []};}
  return {row: {...base, state: 'received'}, effects: [{kind: 'restyle', num: base.commitNum, colour: 'darkGrey'}, {kind: 'recognise'}]};
}

/** Recognition finished: file it (or update the row's item), or keep it as a mark when almost nothing was read. */
export function onRecognised(row: Row, read: {text: string; inkNums: number[]; tooLittle: boolean}): Step {
  if (read.tooLittle) {
    const effects: Effect[] = [{kind: 'restyle', num: row.commitNum, colour: 'lightGrey'}];
    if (!row.markId) {effects.push({kind: 'mark'});}
    return {row: {...row, state: 'tooLittle', inkNums: read.inkNums, text: null}, effects};
  }
  return {row: {...row, state: 'received', inkNums: read.inkNums, text: read.text}, effects: [{kind: 'file', text: read.text, update: row.item}]};
}

/** The item is in its file: the box turns black; a mark of this row is done; "immediately" replaces at once. */
export function onFiled(row: Row, item: ItemRef, mode: ReplaceMode): Step {
  const effects: Effect[] = [{kind: 'restyle', num: row.commitNum, colour: 'black'}];
  if (row.markId) {effects.push({kind: 'closeMark', markId: row.markId});}
  if (mode === 'immediate') {effects.push({kind: 'replace'});}
  return {row: {...row, state: 'recognised', item, markId: null}, effects};
}

/** A dot in the row's box (or at the end of its gutter line), R9 / R9a. */
export function onDot(row: Row, mode: ReplaceMode, hasInk: boolean): Step {
  switch (row.state) {
    case 'waiting':
      return hasInk ? {row: {...row, state: 'received'}, effects: [{kind: 'restyle', num: row.commitNum, colour: 'darkGrey'}, {kind: 'recognise'}]} : {row, effects: []};
    case 'recognised':
      return mode === 'onOpen' ? {row, effects: []} : {row, effects: [{kind: 'replace'}]};
    case 'replaced':
      return {row, effects: [{kind: 'readBack'}]};
    default:
      return {row, effects: []};
  }
}

/**
 * The ink was replaced by Kept's text box. A todo then holds only the `lines` its typed text
 * needs: a todo written over two lines that types onto one leaves the second line free.
 */
export function onReplaced(row: Row, lines?: number): Row {
  if (row.kind !== 'todo' || lines === undefined) {return {...row, state: 'replaced'};}
  return {...row, state: 'replaced', lines: Math.max(1, Math.min(lines, row.lines ?? 1))};
}

/** Whether todo row `row` holds writing line `line`. */
export function spansLine(row: Row, line: number): boolean {
  return row.kind === 'todo' && row.line !== null && line >= row.line && line < row.line + (row.lines ?? 1);
}

/**
 * The todo row a box over writing lines `covered` commits again (R10b): one whose first line the
 * box covers, or one whose handwriting is still on a covered line. A typed row's lower lines hold
 * no handwriting, so a box there starts a row of its own.
 */
export function recommitTarget(rows: ReadonlyArray<Row>, covered: ReadonlyArray<number>): Row | null {
  const todos = rows.filter(r => r.kind === 'todo' && r.line !== null);
  return todos.find(r => covered.includes(r.line!)) ?? todos.find(r => r.state !== 'replaced' && covered.some(l => spansLine(r, l))) ?? null;
}

/** The todo row a dot on writing line `line` belongs to: the row starting there, else the row holding it. */
export function todoRowAt(rows: ReadonlyArray<Row>, line: number): Row | null {
  return rows.find(r => r.kind === 'todo' && r.line === line) ?? rows.find(r => spansLine(r, line)) ?? null;
}

/** The rows that held line `line` before a new row started there, each ending just above it. */
export function cutAbove(rows: ReadonlyArray<Row>, line: number): Row[] {
  return rows.filter(r => spansLine(r, line) && r.line! < line).map(r => ({...r, lines: line - r.line!}));
}

/** A step failed; the write window reruns it. */
export function onFailed(row: Row, error: string): Row {
  return {...row, state: 'failed', error};
}

/**
 * The row's mark was processed on the marks screen (R18, §6.2): Save filed the typed text there, so
 * the row is recognised with that item and its box is to turn black (now or once the note is open);
 * Discard settles it - the box stays light grey, the ink stays. The marks screen may have filed the
 * item anywhere and in any form, so the row keeps the item it had (none for a first commit).
 */
export function onMarkFinished(row: Row, saved: {text: string} | null): Row {
  if (!saved) {return {...row, markId: null};}
  return {...row, state: 'recognised', text: saved.text, markId: null, error: null, pendingColour: 'black'};
}

/** A meeting row whose band overlaps the new gutter line's band is re-committed instead of doubled (R13). */
export function overlaps(a: {start: string; end: string}, b: {start: string; end: string}): boolean {
  return a.start < b.end && b.start < a.end;
}
