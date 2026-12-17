/**
 * Writing on the fake day page (docs/dev/history/technical-design-day-page.md §9): rows, boxes,
 * gutter lines and dots placed by the page's layout, and a wait until the capture's host queue is
 * empty. Coordinates are page pixels; text is what the fake recognition reads for a stroke. Every
 * helper takes the layout of the page written on; without one, the layout a new page gets.
 */
import {act} from '@testing-library/react-native';
import {computeLayout, DayLayout, LEGACY_V1, lineBand, yOfTime} from '../../src/domain/dayPage/layout';
import {whenDayPageIdle} from '../../src/storage/dayPage/capture';
import {device} from '../fakeDevice/device';
import {PenStroke} from '../fakeDevice/fakePen';
import {settle} from './app';

export const DAYS_NOTE = '/storage/emulated/0/Note/Days/Days 2026.note';

/** The layout a new page gets when nothing else is set. */
export const NEW_PAGE_LAYOUT: DayLayout = computeLayout(LEGACY_V1);

const line = (x1: number, y1: number, x2: number, y2: number) => [
  {x: x1, y: y1},
  {x: (x1 + x2) / 2, y: (y1 + y2) / 2},
  {x: x2, y: y2},
];

/** `words` written on writing line `index`, one stroke per word (with that word as its text). */
export function rowStrokes(index: number, words: string[], l: DayLayout = NEW_PAGE_LAYOUT): PenStroke[] {
  const top = lineBand(l, index).top;
  return words.map((word, i) => {
    const left = l.boxMargin.right + 20 + i * 110;
    return {points: line(left, top + 30, left + 90, top + 62), text: word};
  });
}

/** A box drawn in the box margin of line `index`; `shift` moves it (a box drawn again by hand never lands on the same pixels). */
export function boxStroke(index: number, shift = 0, l: DayLayout = NEW_PAGE_LAYOUT): PenStroke {
  const top = lineBand(l, index).top + Math.round((l.linePx - 36) / 2) + shift;
  const left = l.boxMargin.left + 20 + shift;
  return {points: [{x: left, y: top}, {x: left + 36, y: top}, {x: left + 36, y: top + 36}, {x: left, y: top + 36}, {x: left, y: top + 2}]};
}

/** A tall box down the box margin over `count` lines from line `first` (one todo over several lines). */
export function tallBoxStroke(first: number, count: number, l: DayLayout = NEW_PAGE_LAYOUT): PenStroke {
  const top = lineBand(l, first).top + 12;
  const bottom = lineBand(l, first + count - 1).bottom - 12;
  const left = l.boxMargin.left + 20;
  return {points: [{x: left, y: top}, {x: left + 36, y: top}, {x: left + 36, y: bottom}, {x: left, y: bottom}, {x: left, y: top + 2}]};
}

/** A dot in the box margin of line `index`. */
export function boxDot(index: number, l: DayLayout = NEW_PAGE_LAYOUT): PenStroke {
  const top = lineBand(l, index).top + Math.round(l.linePx / 2);
  const left = l.boxMargin.left + 36;
  return {points: [{x: left, y: top}, {x: left + 4, y: top + 4}]};
}

/** A meeting's title written in the slot at `start`. */
export function slotStrokes(start: string, words: string[], l: DayLayout = NEW_PAGE_LAYOUT): PenStroke[] {
  const top = yOfTime(l, start) + 20;
  return words.map((word, i) => {
    const left = l.slots.left + 20 + i * 110;
    return {points: line(left, top, left + 90, top + 40), text: word};
  });
}

/** A gutter line from `start` to `end`. */
export function gutterStroke(start: string, end: string, l: DayLayout = NEW_PAGE_LAYOUT): PenStroke {
  const x = l.gutter.left + 24;
  return {points: [{x, y: yOfTime(l, start) + 2}, {x: x + 2, y: (yOfTime(l, start) + yOfTime(l, end)) / 2}, {x: x + 1, y: yOfTime(l, end) - 2}]};
}

/** The user writes `strokes` on `page` of the open note; waits until the capture has done its work. */
export async function write(page: number, strokes: PenStroke[]): Promise<number[]> {
  const nums = device().sdk.penUp(page, strokes);
  await drain();
  return nums;
}

/** Waits until every capture job has run. */
export async function drain(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await whenDayPageIdle();
    });
    await settle(2);
  }
}

/** The pen colour Kept last gave stroke `num` on `page` (null: never restyled). */
export function lastColourOf(page: number, num: number): number | null {
  const changes = device().sdk.modifications.filter(m => m.page === page && m.num === num);
  return changes.length ? changes[changes.length - 1].penColor : null;
}

/** Kept's text box of a row on `page` (marker `kept:day:row:<id>`), or undefined. */
export function rowBox(page: number, id: string) {
  return device().sdk.pageElements(DAYS_NOTE, page).find(el => el.userData === `kept:day:row:${id}`);
}

/** The user types `text` into the row's text box in NOTE. */
export function editRowBox(page: number, id: string, text: string): void {
  const note = device().sdk.note(DAYS_NOTE);
  const box = note?.pages[page]?.elements.find(el => el.userData === `kept:day:row:${id}`);
  if (!note || !box) {throw new Error(`dayPagePen: no text box for row ${id}`);}
  box.textBox = {textContentFull: text};
  device().fs.put(DAYS_NOTE, JSON.stringify(note));
}

/** The user erases strokes `nums` on `page` (the strokes after them move up, as in NOTE). */
export function erase(page: number, nums: number[]): void {
  const note = device().sdk.note(DAYS_NOTE);
  if (!note) {throw new Error('dayPagePen: no day note');}
  const p = note.pages[page];
  p.elements = p.elements.filter(el => !nums.includes(el.numInPage)).map((el, i) => ({...el, numInPage: i + 1}));
  device().fs.put(DAYS_NOTE, JSON.stringify(note));
}

/** A page for `date` with the day template `template` is put in front of page `at` of the day note (pages after it move down). */
export function insertDayPageAt(at: number, date: string, template = device().sdk.note(DAYS_NOTE)?.template ?? ''): void {
  const note = device().sdk.note(DAYS_NOTE);
  if (!note) {throw new Error('dayPagePen: no day note');}
  note.pages.splice(at, 0, {keywords: [`${date} day`], titles: [], elements: [], template});
  device().fs.put(DAYS_NOTE, JSON.stringify(note));
}

/** A dot in the gutter at `time`'s height. */
export function gutterDot(time: string, l: DayLayout = NEW_PAGE_LAYOUT): PenStroke {
  const x = l.gutter.left + 24;
  const y = yOfTime(l, time) - 4;
  return {points: [{x, y}, {x: x + 4, y: y + 4}]};
}
