/**
 * What a stroke on the day page means, and which strokes belong to a row
 * (docs/dev/history/technical-design-day-page.md §3.1, §4; requirements R7, R8, R11-R13, D16).
 * Decided from where a stroke lies and how big it is, never from its colour: the user may write
 * with any pen. Pure.
 *
 * - a *box*: a small, roughly square stroke in a writing line's box margin - commits the row;
 * - a *gutter line*: a tall, narrow stroke in the schedule's gutter - commits a meeting;
 * - a *dot*: a tiny stroke in the box margin or the gutter - confirms (R9) or re-reads (R9a);
 * - a *trail*: the lasso's own trail; everything else is *ink*.
 */
import type {PxRect} from '../marks';
import {BOX_MARGIN, clockOf, GUTTER, LINE_PX, lineBand, lineIndexAt, minutesOf, SLOTS, SNAP_MINUTES, slotTimeAt, zoneOf} from './layout';

/** The pen colours Kept sets on the user's commit stroke (D16; the NOTE app's grey values). */
export const PEN = {black: 0x00, darkGrey: 0x9d, lightGrey: 0xc9} as const;
export type FeedbackColour = keyof typeof PEN;

/** A dot fits in this square (page px). */
export const DOT_MAX_PX = 16;
/** A box is at least this wide and high, and fits in the box margin and its line. */
export const BOX_MIN_PX = 18;
/** A gutter line spans at least a quarter hour's height, less a little for a short stroke. */
export const GUTTER_MIN_PX = 22;

export type StrokeClass = 'box' | 'gutterLine' | 'dot' | 'ink' | 'trail';

/** What the classifier needs of a stroke: its place and whether it is the lasso's trail. */
export interface ClassifiedInput {
  rect: PxRect;
  trail?: boolean;
}

const width = (r: PxRect) => r.right - r.left;
const height = (r: PxRect) => r.bottom - r.top;

/** Whether a stroke is a dot (by size alone). */
export function isDotSized(rect: PxRect): boolean {
  return width(rect) <= DOT_MAX_PX && height(rect) <= DOT_MAX_PX;
}

export function classifyStroke({rect, trail = false}: ClassifiedInput): StrokeClass {
  if (trail) {return 'trail';}
  const zone = zoneOf(rect);
  if (zone !== 'box' && zone !== 'gutter') {return 'ink';}
  if (isDotSized(rect)) {return 'dot';}
  const w = width(rect);
  const h = height(rect);
  if (zone === 'box') {
    const fits = w <= BOX_MARGIN.right - BOX_MARGIN.left + 8 && h <= LINE_PX + 8;
    const square = w >= BOX_MIN_PX && h >= BOX_MIN_PX && w / h <= 2.5 && h / w <= 2.5;
    return fits && square ? 'box' : 'ink';
  }
  const narrow = w <= GUTTER.right - GUTTER.left + 8;
  return narrow && h >= GUTTER_MIN_PX && h >= 2 * w ? 'gutterLine' : 'ink';
}

/** A stroke as the gatherers see it: its number on the page and its place. */
export interface PlacedStroke {
  num: number;
  rect: PxRect;
  trail?: boolean;
}

const centreX = (r: PxRect) => (r.left + r.right) / 2;
const centreY = (r: PxRect) => (r.top + r.bottom) / 2;

/** The writing line a box (or a dot in it) belongs to, by its centre. */
export function lineOfBox(rect: PxRect): number | null {
  return lineIndexAt(centreY(rect));
}

/**
 * The strokes of writing line `line`: right of the box margin, centre inside the line's band
 * (a descender reaching into the next line still belongs to its own), not a trail and not one
 * of `owned` (boxes, dots, what Kept wrote). Returned in page order of their numbers.
 */
export function gatherRow(line: number, strokes: PlacedStroke[], owned: ReadonlySet<number> = new Set()): PlacedStroke[] {
  const band = lineBand(line);
  return strokes
    .filter(s => !s.trail && !owned.has(s.num))
    .filter(s => centreX(s.rect) >= BOX_MARGIN.right && centreY(s.rect) >= band.top && centreY(s.rect) < band.bottom)
    .sort((a, b) => a.num - b.num);
}

/** The strokes in the schedule's slots between `top` and `bottom` (page px), by their centre. */
export function gatherSlot(top: number, bottom: number, strokes: PlacedStroke[], owned: ReadonlySet<number> = new Set()): PlacedStroke[] {
  return strokes
    .filter(s => !s.trail && !owned.has(s.num))
    .filter(s => centreX(s.rect) >= SLOTS.left && centreX(s.rect) < SLOTS.right && centreY(s.rect) >= top && centreY(s.rect) < bottom)
    .sort((a, b) => a.num - b.num);
}

/** The meeting time a gutter line stands for, snapped to 15 minutes (R12); at least a quarter hour. */
export function gutterTimes(rect: PxRect): {start: string; end: string} {
  const start = slotTimeAt(rect.top);
  const end = slotTimeAt(rect.bottom);
  return end > start ? {start, end} : {start, end: clockOf((minutesOf(start) ?? 0) + SNAP_MINUTES)};
}

/** R8: almost nothing was read - empty, or under 3 characters while the row has more than 5 strokes. */
export function isTooLittle(text: string, strokeCount: number): boolean {
  const read = text.replace(/\s+/g, '');
  return read.length === 0 || (read.length < 3 && strokeCount > 5);
}
