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
import {oneLine} from '../../supernote/textboxMetrics';
import {log} from '../../utils/log';
import {meetingBarElements} from './refresh';

/** The marker of a row's text box and a meeting row's bar. */
export const ROW_PREFIX = 'kept:day:';
const ROW_FONT = 30;
/** A todo's open box, as the printed todos show it. */
const OPEN_BOX = '☐ ';

const marker = (row: Row) => ({prefix: ROW_PREFIX, role: 'row', id: row.id, editable: true});

/** A todo row's text box: over every line its box covered, the `☐` where the drawn box was. */
function todoElement(layout: DayLayout, row: Row, page: number, text: string): Promise<Element> {
  const line = row.line ?? 0;
  const r = lineTextRect(layout, line);
  const bottom = lineTextRect(layout, line + (row.lines ?? 1) - 1).bottom;
  const inset = Math.round(layout.linePx / 6);
  const rect = {x: layout.boxMargin.left + 8, y: r.top + inset, width: r.right - layout.boxMargin.left - 16, height: bottom - r.top - inset - 6};
  return buildTextboxElement({text: `${OPEN_BOX}${text}`, ...rect, fontSize: ROW_FONT, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true});
}

/**
 * Replaces the strokes at `rects` (the row's ink, the commit stroke, the dot) by the row's typed
 * version; a meeting needs its `bar` (its column beside the day's other meetings).
 */
export async function replaceRow(layout: DayLayout, row: Row, page: number, path: string, rects: PxRect[], bar: MeetingBar | null = null): Promise<number> {
  const text = row.text ?? '';
  const elements = row.kind === 'meeting' && bar ? await meetingBarElements(layout, bar, text, page, marker(row)) : [await todoElement(layout, row, page, text)];
  const {deleted} = await replaceStrokes(page, path, rects, elements);
  log('dayPage: row replaced', row.kind, `deleted=${deleted}`);
  return deleted;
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
