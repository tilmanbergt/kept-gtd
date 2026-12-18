/**
 * Kept's writes for a day-page row (docs/dev/history/technical-design-day-page.md §5.1, R9, R9a,
 * R13, R17; technical-design-day-page-layouts.md L10): the row's ink, the stroke the user drew to
 * commit it and the dot replaced by Kept's typed version, and that text read back.
 *
 * - a todo: one text box written as the printed todos are (`☐ Call Lena`, from the box margin on);
 *   no tick, the todo isn't done;
 * - a meeting: the same bar and one-line title a printed meeting gets (refresh.ts
 *   `meetingBarElements`); the gutter line goes with the title ink.
 *
 * The text box carries `kept:day:row:<id>`, a meeting's bar `kept:day:rowbar:<id>`. Only in the
 * note open in NOTE (page-level calls); the caller holds the page-write gate.
 */
import {DayLayout, lineTextRect} from '../../domain/dayPage/layout';
import {barTitleRect, MeetingBar, shortened} from '../../domain/dayPage/printed';
import type {Row} from '../../domain/dayPage/rows';
import {managedUserData, parseManagedUserData} from '../../domain/managedElements';
import {PxRect} from '../../domain/marks';
import {buildTextboxElement} from '../../supernote/noteElements';
import {Element, getElements} from '../../supernote/noteFileApi';
import {deleteManaged, replaceStrokes, saveNote} from '../../supernote/pageEdits';
import {measureTextHeight, oneLine} from '../../supernote/textboxMetrics';
import {log} from '../../utils/log';
import {meetingBarElements} from './refresh';

/** The marker of a row's text box and a meeting row's bar. */
export const ROW_PREFIX = 'kept:day:';
const ROW_FONT = 30;
/** A todo's open box, as the printed todos show it. */
const OPEN_BOX = '☐ ';

const marker = (row: Row) => ({prefix: ROW_PREFIX, role: 'row', id: row.id, editable: true});

/** Where a todo row's text box goes over `lines` writing lines from the row's first: the `☐` where the drawn box was. */
function todoRect(layout: DayLayout, row: Row, lines: number): {x: number; y: number; width: number; height: number} {
  const line = row.line ?? 0;
  const r = lineTextRect(layout, line);
  const bottom = lineTextRect(layout, line + lines - 1).bottom;
  const inset = Math.round(layout.linePx / 6);
  return {x: layout.boxMargin.left + 8, y: r.top + inset, width: r.right - layout.boxMargin.left - 16, height: bottom - r.top - inset - 6};
}

/** A todo row's text box over `lines` writing lines (default: every line the row holds). */
function todoElement(layout: DayLayout, row: Row, page: number, text: string, lines = row.lines ?? 1): Promise<Element> {
  return buildTextboxElement({text: `${OPEN_BOX}${text}`, ...todoRect(layout, row, lines), fontSize: ROW_FONT, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true});
}

/** How many of the row's writing lines its typed text needs (at least one, at most the lines it holds). */
async function linesNeeded(layout: DayLayout, row: Row, text: string): Promise<number> {
  const held = row.lines ?? 1;
  if (held <= 1) {return 1;}
  const rect = todoRect(layout, row, 1);
  const {heightPx} = await measureTextHeight(`${OPEN_BOX}${text}`, rect.width, ROW_FONT);
  // The first line's box is `rect.height` tall; every further line adds a whole line.
  return Math.max(1, Math.min(held, 1 + Math.ceil(Math.max(0, heightPx - rect.height) / layout.linePx)));
}

/** The exact markers of a row's elements: its text box and, for a meeting, its bar. */
function rowMarkers(row: Row): string[] {
  return [managedUserData(ROW_PREFIX, 'row', row.id), managedUserData(ROW_PREFIX, 'rowbar', row.id)];
}

/**
 * Replaces the strokes at `rects` (the row's ink, the commit stroke, the dot) by the row's typed
 * version; a meeting needs its `bar` (its column beside the day's other meetings). A text box or
 * bar the row already has goes first, so a row never has two. Returns the writing lines a todo's
 * text box takes (a meeting: its row's lines unchanged).
 */
export async function replaceRow(layout: DayLayout, row: Row, page: number, path: string, rects: PxRect[], bar: MeetingBar | null = null): Promise<{deleted: number; lines: number | undefined}> {
  const text = row.text ?? '';
  const lines = row.kind === 'todo' ? await linesNeeded(layout, row, text) : undefined;
  const elements = row.kind === 'meeting' && bar ? await meetingBarElements(layout, bar, text, page, marker(row)) : [await todoElement(layout, row, page, text, lines)];
  const markers = rowMarkers(row);
  await saveNote();
  const old = await deleteManaged(path, page, userData => markers.includes(userData ?? ''), true);
  const {deleted} = await replaceStrokes(page, path, rects, elements);
  log('dayPage: row replaced', row.kind, `deleted=${deleted}`, `oldBoxes=${old.deleted}`, `lines=${lines ?? '-'}`);
  return {deleted, lines};
}

/**
 * The text in the row's text box now; null when the box is gone. A meeting's title Kept shortened
 * with "…" and left as it is reads as the row's full text.
 */
export async function readRowBox(row: Row, page: number, path: string): Promise<string | null> {
  const elements = await getElements(page, path);
  const box = elements.find(el => {
    const managed = parseManagedUserData(el.userData, ROW_PREFIX);
    return managed?.role === 'row' && managed.id === row.id;
  });
  const text = box?.textBox?.textContentFull;
  if (typeof text !== 'string') {return null;}
  const plain = text.replace(/\s+/g, ' ').trim();
  if (row.kind !== 'meeting') {return plain.replace(/^[☐☑✓]\s*/, '');}
  const title = plain.replace(/^\d{1,2}:\d{2}(\s*[–-]\s*\d{1,2}:\d{2})?\s*/, '');
  const full = row.text ?? '';
  return title.endsWith('…') && full.startsWith(title.slice(0, -1).trimEnd()) ? full : title;
}

/** Writes `text` into the row's text box again (Kept wins, R17); a meeting's title on its bar. */
export async function rewriteRowBox(layout: DayLayout, row: Row, page: number, path: string, text: string, bar: MeetingBar | null = null): Promise<void> {
  let box: Element;
  if (row.kind === 'meeting' && bar) {
    const font = layout.values.meetingFont;
    const rect = barTitleRect(layout, bar, font);
    box = await buildTextboxElement({text: await oneLine(text, rect.width, font, shortened), ...rect, fontSize: font, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true});
  } else {
    box = await todoElement(layout, row, page, text);
  }
  // By its exact marker: one row's id can start another's (`…-l1`, `…-l12`).
  const exact = managedUserData(ROW_PREFIX, 'row', row.id);
  await saveNote();
  await deleteManaged(path, page, userData => userData === exact, true);
  await replaceStrokes(page, path, [], [box]);
}
