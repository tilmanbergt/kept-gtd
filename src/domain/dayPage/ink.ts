/**
 * What a stroke on the day page means, and which strokes belong to a row
 * (docs/dev/history/technical-design-day-page.md §3.1, §4; requirements R7, R8, R11-R13, D16).
 * Decided from where a stroke lies and how big it is, never from its colour: the user may write
 * with any pen. Pure.
 *
 * - a *box*: a small, roughly square stroke in a writing line's box margin - commits the row; a
 *   tall box that clearly covers two or three lines commits them as one todo;
 * - a *gutter line*: a tall, narrow stroke in the schedule's gutter - commits a meeting;
 * - a *dot*: a tiny stroke in the box margin, the gutter or the meeting bars' strip at the slots'
 *   left - confirms (R9) or re-reads (R9a; at a bar's lower end, layouts design L10);
 * - a *trail*: the lasso's own trail; everything else is *ink*.
 *
 * Every rule takes the page's layout (technical-design-day-page-layouts.md §3.1); the size
 * thresholds stay absolute - the layouts' smallest line (54 px) and quarter hour (19 px) keep a
 * dot and a box or gutter line apart.
 */
import type {PxRect} from '../marks';
import {clockOf, DayLayout, lineBand, lineIndexAt, minutesOf, SNAP_MINUTES, slotTimeAt, zoneOf} from './layout';
import {barStrip} from './printed';

/** The pen colours Kept sets on the user's commit stroke (D16; the NOTE app's grey values). */
export const PEN = {black: 0x00, darkGrey: 0x9d, lightGrey: 0xc9} as const;
export type FeedbackColour = keyof typeof PEN;

/** A dot fits in this square (page px). */
export const DOT_MAX_PX = 16;
/** A box is at least this wide and high, and fits in the box margin and its line. */
export const BOX_MIN_PX = 18;
/** A box covers at most this many writing lines (one todo written over several lines). */
export const MAX_BOX_LINES = 3;
/** A tall box may be this many times higher than wide (a narrow rectangle down the margin). */
const TALL_BOX_RATIO = 7;
/** A line counts as covered by a tall box when the box overlaps this share of its height. */
const COVER_SHARE = 2 / 3;
/** A gutter line spans at least a quarter hour's height, less a little for a short stroke. */
export const GUTTER_MIN_PX = 22;

/** The shortest gutter line on `layout`: a quarter hour less a little, at most GUTTER_MIN_PX, above a dot. */
export function gutterMinPx(layout: DayLayout): number {
  return Math.max(DOT_MAX_PX + 1, Math.min(GUTTER_MIN_PX, Math.floor(layout.hourPx / 4) - 2));
}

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

export function classifyStroke(layout: DayLayout, {rect, trail = false}: ClassifiedInput): StrokeClass {
  if (trail) {return 'trail';}
  const zone = zoneOf(layout, rect);
  if (zone === 'slot') {
    const strip = barStrip(layout);
    const x = centreX(rect);
    return isDotSized(rect) && x >= strip.left && x < strip.right ? 'dot' : 'ink';
  }
  if (zone !== 'box' && zone !== 'gutter') {return 'ink';}
  if (isDotSized(rect)) {return 'dot';}
  const w = width(rect);
  const h = height(rect);
  if (zone === 'box') {
    const fits = w <= layout.boxMargin.right - layout.boxMargin.left + 8 && h <= MAX_BOX_LINES * layout.linePx + 8;
    const shaped = w >= BOX_MIN_PX && h >= BOX_MIN_PX && w / h <= 2.5 && h / w <= (h > layout.linePx + 8 ? TALL_BOX_RATIO : 2.5);
    return fits && shaped ? 'box' : 'ink';
  }
  const narrow = w <= layout.gutter.right - layout.gutter.left + 8;
  return narrow && h >= gutterMinPx(layout) && h >= 2 * w ? 'gutterLine' : 'ink';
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
export function lineOfBox(layout: DayLayout, rect: PxRect): number | null {
  return lineIndexAt(layout, centreY(rect));
}

/**
 * The writing lines a box commits: every line it clearly covers (at least two thirds of the
 * line's height - touching the next line doesn't count), at most `MAX_BOX_LINES`; a small box
 * commits the line of its centre. Empty when it is outside the lines.
 */
export function linesOfBox(layout: DayLayout, rect: PxRect): number[] {
  const covered: number[] = [];
  for (let index = 0; index < layout.lineCount; index++) {
    const band = lineBand(layout, index);
    const overlap = Math.min(rect.bottom, band.bottom) - Math.max(rect.top, band.top);
    if (overlap >= COVER_SHARE * layout.linePx) {covered.push(index);}
  }
  if (covered.length > 0) {return covered.slice(0, MAX_BOX_LINES);}
  const line = lineOfBox(layout, rect);
  return line === null ? [] : [line];
}

/**
 * The strokes of writing line `line` - and of the `count - 1` lines below it for a todo written
 * over several lines: right of the box margin, centre inside the lines' band (a descender
 * reaching into the next line still belongs to its own), not a trail and not one of `owned`
 * (boxes, dots, what Kept wrote). Returned in reading order: line by line, then by number.
 */
export function gatherRow(layout: DayLayout, line: number, strokes: PlacedStroke[], owned: ReadonlySet<number> = new Set(), count = 1): PlacedStroke[] {
  const top = lineBand(layout, line).top;
  const bottom = lineBand(layout, line + Math.max(1, count) - 1).bottom;
  const lineOf = (s: PlacedStroke) => lineIndexAt(layout, centreY(s.rect)) ?? 0;
  return strokes
    .filter(s => !s.trail && !owned.has(s.num))
    .filter(s => centreX(s.rect) >= layout.boxMargin.right && centreY(s.rect) >= top && centreY(s.rect) < bottom)
    .sort((a, b) => lineOf(a) - lineOf(b) || a.num - b.num);
}

/** The strokes in the schedule's slots between `top` and `bottom` (page px), by their centre. */
export function gatherSlot(layout: DayLayout, top: number, bottom: number, strokes: PlacedStroke[], owned: ReadonlySet<number> = new Set()): PlacedStroke[] {
  return strokes
    .filter(s => !s.trail && !owned.has(s.num))
    .filter(s => centreX(s.rect) >= layout.slots.left && centreX(s.rect) < layout.slots.right && centreY(s.rect) >= top && centreY(s.rect) < bottom)
    .sort((a, b) => a.num - b.num);
}

/** The meeting time a gutter line stands for, snapped to 15 minutes (R12); at least a quarter hour. */
export function gutterTimes(layout: DayLayout, rect: PxRect): {start: string; end: string} {
  const start = slotTimeAt(layout, rect.top);
  const end = slotTimeAt(layout, rect.bottom);
  return end > start ? {start, end} : {start, end: clockOf((minutesOf(start) ?? 0) + SNAP_MINUTES)};
}

/** R8: almost nothing was read - empty, or under 3 characters while the row has more than 5 strokes. */
export function isTooLittle(text: string, strokeCount: number): boolean {
  const read = text.replace(/\s+/g, '');
  return read.length === 0 || (read.length < 3 && strokeCount > 5);
}
