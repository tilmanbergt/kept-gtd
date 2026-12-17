/**
 * Kept's writes for a day-page row (docs/dev/history/technical-design-day-page.md §5.1, R9, R9a,
 * R13, R17): the row's ink, the box the user drew and the dot replaced by one typed text box -
 * a todo written as the printed todos are (`☐ Call Lena`, from the box margin on), a meeting with
 * its times - and that text box read back. No tick: the todo isn't done. The element carries
 * `kept:day:row:<id>`. Only in the note open in NOTE (page-level calls); the caller holds the
 * page-write gate.
 */
import {DayLayout, lineTextRect, slotBand} from '../../domain/dayPage/layout';
import type {Row} from '../../domain/dayPage/rows';
import {formatTimeSpan} from '../../domain/dateFormat';
import {managedUserData, parseManagedUserData} from '../../domain/managedElements';
import {PxRect} from '../../domain/marks';
import {buildTextboxElement} from '../../supernote/noteElements';
import {Element, getElements} from '../../supernote/noteFileApi';
import {deleteManaged, replaceStrokes, saveNote} from '../../supernote/pageEdits';
import {log} from '../../utils/log';

/** The marker of a row's text box and tick. */
export const ROW_PREFIX = 'kept:day:';
const ROW_FONT = 30;
/** A todo's open box, as the printed todos show it. */
const OPEN_BOX = '☐ ';

/** The text a row's box shows: a todo as filed, a meeting with its times. */
export function rowBoxText(row: Row, text: string): string {
  return row.kind === 'meeting' ? `${formatTimeSpan(row.start ?? '', row.end ?? '')} ${text}` : `${OPEN_BOX}${text}`;
}

/** Where a row's text box goes. */
function boxRect(layout: DayLayout, row: Row): {x: number; y: number; width: number; height: number} {
  if (row.kind === 'todo' && row.line !== null) {
    // From the box margin on: the typed `☐` stands where the drawn box was.
    // Over every line the box covered (a todo written over several lines).
    const r = lineTextRect(layout, row.line);
    const bottom = lineTextRect(layout, row.line + (row.lines ?? 1) - 1).bottom;
    const inset = Math.round(layout.linePx / 6);
    return {x: layout.boxMargin.left + 8, y: r.top + inset, width: r.right - layout.boxMargin.left - 16, height: bottom - r.top - inset - 6};
  }
  const band = slotBand(layout, row.start ?? '', row.end ?? '');
  return {x: layout.slots.left + 8, y: band.top + 4, width: layout.slots.right - layout.slots.left - 16, height: Math.max(40, band.bottom - band.top - 8)};
}

function rowElement(layout: DayLayout, row: Row, page: number, text: string): Promise<Element> {
  return buildTextboxElement({text: rowBoxText(row, text), ...boxRect(layout, row), fontSize: ROW_FONT, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true});
}

/** Replaces the strokes at `rects` (the row's ink, the drawn box, the dot) by the row's text box. */
export async function replaceRow(layout: DayLayout, row: Row, page: number, path: string, rects: PxRect[]): Promise<number> {
  const {deleted} = await replaceStrokes(page, path, rects, [await rowElement(layout, row, page, row.text ?? '')]);
  log('dayPage: row replaced', row.kind, `deleted=${deleted}`);
  return deleted;
}

/** The text in the row's text box now, without a meeting's times; null when the box is gone. */
export async function readRowBox(row: Row, page: number, path: string): Promise<string | null> {
  const elements = await getElements(page, path);
  const box = elements.find(el => {
    const managed = parseManagedUserData(el.userData, ROW_PREFIX);
    return managed?.role === 'row' && managed.id === row.id;
  });
  const text = box?.textBox?.textContentFull;
  if (typeof text !== 'string') {return null;}
  const plain = text.replace(/\s+/g, ' ').trim();
  return row.kind === 'meeting' ? plain.replace(/^\d{1,2}:\d{2}(\s*[–-]\s*\d{1,2}:\d{2})?\s*/, '') : plain.replace(/^[☐☑✓]\s*/, '');
}

/** Writes `text` into the row's text box again (Kept wins, R17). */
export async function rewriteRowBox(layout: DayLayout, row: Row, page: number, path: string, text: string): Promise<void> {
  const box = await rowElement(layout, row, page, text);
  // By its exact marker: one row's id can start another's (`…-l1`, `…-l12`).
  const marker = managedUserData(ROW_PREFIX, 'row', row.id);
  await saveNote();
  await deleteManaged(path, page, userData => userData === marker, true);
  await replaceStrokes(page, path, [], [box]);
}
