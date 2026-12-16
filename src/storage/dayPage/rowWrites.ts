/**
 * Kept's writes for a day-page row (docs/dev/history/technical-design-day-page.md §5.1, R9, R9a,
 * R13, R17): the row's ink (and the dot) replaced by a typed text box - with a tick in a todo's
 * box - and that text box read back. Elements carry `kept:day:row:<id>` and `kept:day:tick:<id>`.
 * Only in the note open in NOTE (page-level calls); the caller holds the page-write gate.
 */
import {lineTextRect, slotBand, SLOTS} from '../../domain/dayPage/layout';
import type {Row} from '../../domain/dayPage/rows';
import {formatTimeSpan} from '../../domain/dateFormat';
import {managedUserData, parseManagedUserData} from '../../domain/managedElements';
import {checkPolygon, PxRect} from '../../domain/marks';
import {buildPolygonElement, buildTextboxElement} from '../../supernote/noteElements';
import {Element, getElements} from '../../supernote/noteFileApi';
import {deleteManaged, replaceStrokes, saveNote} from '../../supernote/pageEdits';
import {log} from '../../utils/log';

/** The marker of a row's text box and tick. */
export const ROW_PREFIX = 'kept:day:';
const ROW_FONT = 30;
const TICK_PEN = {penColor: 0x00, penType: 10, penWidth: 300};

/** The text a row's box shows: a todo as filed, a meeting with its times. */
export function rowBoxText(row: Row, text: string): string {
  return row.kind === 'meeting' ? `${formatTimeSpan(row.start ?? '', row.end ?? '')} ${text}` : text;
}

/** Where a row's text box goes. */
function boxRect(row: Row): {x: number; y: number; width: number; height: number} {
  if (row.kind === 'todo' && row.line !== null) {
    const r = lineTextRect(row.line);
    return {x: r.left + 8, y: r.top + 14, width: r.right - r.left - 16, height: r.bottom - r.top - 20};
  }
  const band = slotBand(row.start ?? '', row.end ?? '');
  return {x: SLOTS.left + 8, y: band.top + 4, width: SLOTS.right - SLOTS.left - 16, height: Math.max(40, band.bottom - band.top - 8)};
}

async function rowElements(row: Row, page: number, text: string, commitRect: PxRect | null): Promise<Element[]> {
  const elements: Element[] = [
    await buildTextboxElement({text: rowBoxText(row, text), ...boxRect(row), fontSize: ROW_FONT, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true}),
  ];
  if (row.kind === 'todo' && commitRect) {
    elements.push(await buildPolygonElement({points: checkPolygon(commitRect), userData: managedUserData(ROW_PREFIX, 'tick', row.id), pageNum: page, pen: TICK_PEN}));
  }
  return elements;
}

/** Replaces the strokes at `rects` (the row's ink, the dot) by the row's text box and tick. */
export async function replaceRow(row: Row, page: number, path: string, rects: PxRect[], commitRect: PxRect | null): Promise<number> {
  const elements = await rowElements(row, page, row.text ?? '', commitRect);
  const {deleted} = await replaceStrokes(page, path, rects, elements);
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
  return row.kind === 'meeting' ? plain.replace(/^\d{1,2}:\d{2}(\s*[–-]\s*\d{1,2}:\d{2})?\s*/, '') : plain;
}

/** Writes `text` into the row's text box again (Kept wins, R17); the tick stays. */
export async function rewriteRowBox(row: Row, page: number, path: string, text: string): Promise<void> {
  const box = await buildTextboxElement({text: rowBoxText(row, text), ...boxRect(row), fontSize: ROW_FONT, userData: managedUserData(ROW_PREFIX, 'row', row.id), pageNum: page, editable: true});
  // By its exact marker: one row's id can start another's (`…-l1`, `…-l12`).
  const marker = managedUserData(ROW_PREFIX, 'row', row.id);
  await saveNote();
  await deleteManaged(path, page, userData => userData === marker, true);
  await replaceStrokes(page, path, [], [box]);
}
