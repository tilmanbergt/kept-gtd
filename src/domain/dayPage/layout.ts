/**
 * The day page's zone map as a value (docs/dev/history/technical-design-day-page-layouts.md §3.1,
 * requirements L2-L5, L7; the zones themselves: technical-design-day-page.md §3.1).
 *
 * A5 X portrait (1404 × 1872 page pixels). A layout's values - hours shown, writing-line height,
 * printed todos and their font, the meeting font, the side the Supernote toolbar is on - give one
 * `DayLayout`: the header across the top; at the left the schedule (hour labels, a narrow gutter
 * for the meeting commit line, the slots); at the right a printed-todo area sized for its todos,
 * then ruled writing lines, each with a box margin at its left. The toolbar's and the page bar's
 * areas stay white (L4).
 *
 * Every function that places something on a page takes the page's layout: a page keeps the layout
 * it was made with (L5), so capture, refresh and the template all read it from the page, never
 * from module constants. Pure.
 */
import type {PxRect} from '../marks';

export const PAGE = {width: 1404, height: 1872};

export type ToolbarSide = 'left' | 'right' | 'top' | 'bottom' | 'none';
export type PrintFrom = 'next' | 'due' | 'none';

/** What the user sets for a layout; what makes a template (every field is part of its code). */
export interface DayLayoutValues {
  /** 0-23. */
  firstHour: number;
  /** firstHour..23, at most `MAX_HOURS` hours shown. */
  lastHour: number;
  /** Writing-line height in page px (`LINE_PX_RANGE`; the editor steps in half millimetres). */
  linePx: number;
  /** 0-`MAX_PRINTED`: sizes the printed-todo area. */
  printedTodos: number;
  todoFont: number;
  meetingFont: number;
  /** The side the Supernote toolbar is on, kept free. */
  toolbar: ToolbarSide;
}

/** Bump when the drawing changes (not the values): the code changes, new pages get a new template. */
export const RENDER_VERSION = 2;

export const MAX_HOURS = 20;
export const MAX_PRINTED = 10;
/** Page pixels per millimetre on the A5 X (226 ppi, rounded so 8 mm is 72 px). */
export const PX_PER_MM = 9;
export const LINE_PX_RANGE = {min: 54, max: 90};
export const FONT_RANGE = {min: 20, max: 40};
/** Meetings snap to quarter hours (R12). */
export const SNAP_MINUTES = 15;
/**
 * The smallest quarter hour a layout may have: below it a gutter line for a quarter-hour meeting
 * can't be told from a dot (ink.ts: dot ≤ 16 px). As built: the design's "6 mm" would refuse the
 * default 7-20 range (3 mm per quarter hour), §9.
 */
export const MIN_QUARTER_PX = 19;

/**
 * The reserved areas (L4), page px. Measured from two screenshots; adjust after a device test
 * (design §8).
 */
export const RESERVED = {side: 90, toolbarBand: 100, pageBar: 120, pageBarTop: 100};

/** The e69c311 geometry, for pages made with `day-page-a5x-v1.png` (registry code `a5x-v1`). */
export const LEGACY_V1: DayLayoutValues = {firstHour: 7, lastHour: 20, linePx: 88, printedTodos: 5, todoFont: 26, meetingFont: 26, toolbar: 'none'};
export const LEGACY_CODE = 'a5x-v1';

/** A new user's layout (L2): 7-20, 8 mm lines, 5 printed todos, fonts 30, toolbar left. */
export const DEFAULT_LAYOUT_VALUES: DayLayoutValues = {firstHour: 7, lastHour: 20, linePx: 72, printedTodos: 5, todoFont: 30, meetingFont: 30, toolbar: 'left'};

const MARGIN = 24;
const HEADER_HEIGHT = 112;
const GAP = 16;
/** Space between the schedule's last hour and the bottom reserve. */
const BOTTOM_GAP = 32;
const HOUR_LABEL_WIDTH = 60;
const GUTTER_WIDTH = 56;
const COLUMN_GAP = 40;
const BOX_MARGIN_WIDTH = 80;
/** The slots' share of the width left for slots and the right column. */
const SLOT_SHARE = 0.4;
/** A printed todo's line height, per point of its font (with room for the text box's spacing). */
const PRINTED_LINE_FACTOR = 1.8;

type Band = {left: number; right: number};
type Box = {left: number; top: number; right: number; bottom: number};

/** Everything a layout's values give. */
export interface DayLayout {
  values: DayLayoutValues;
  code: string;
  hours: number;
  hourPx: number;
  lineCount: number;
  linePx: number;
  /** The page areas kept free for the toolbar and the page bar (L4). */
  reserved: Box[];
  header: Box;
  scheduleTop: number;
  scheduleBottom: number;
  hourLabel: Band;
  gutter: Band;
  slots: Band;
  right: Band;
  boxMargin: Band;
  printed: Box;
  linesTop: number;
  linesBottom: number;
}

const clampInt = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : fallback;

const SIDES: readonly ToolbarSide[] = ['left', 'right', 'top', 'bottom', 'none'];

/** Values with every missing or malformed field filled from `fallback` and kept in range. */
export function normaliseLayoutValues(raw: unknown, fallback: DayLayoutValues = DEFAULT_LAYOUT_VALUES): DayLayoutValues {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const firstHour = clampInt(r.firstHour, 0, 23, fallback.firstHour);
  return {
    firstHour,
    lastHour: clampInt(r.lastHour, firstHour, Math.min(23, firstHour + MAX_HOURS - 1), Math.max(firstHour, Math.min(fallback.lastHour, firstHour + MAX_HOURS - 1))),
    linePx: clampInt(r.linePx, LINE_PX_RANGE.min, LINE_PX_RANGE.max, fallback.linePx),
    printedTodos: clampInt(r.printedTodos, 0, MAX_PRINTED, fallback.printedTodos),
    todoFont: clampInt(r.todoFont, FONT_RANGE.min, FONT_RANGE.max, fallback.todoFont),
    meetingFont: clampInt(r.meetingFont, FONT_RANGE.min, FONT_RANGE.max, fallback.meetingFont),
    toolbar: SIDES.includes(r.toolbar as ToolbarSide) ? (r.toolbar as ToolbarSide) : fallback.toolbar,
  };
}

/** A polynomial hash modulo the largest 32-bit prime, as 8 hex digits (exact in doubles). */
function hash(text: string): string {
  const PRIME = 4294967291;
  let h = 7;
  for (let i = 0; i < text.length; i++) {h = (h * 131 + text.charCodeAt(i)) % PRIME;}
  return h.toString(16).padStart(8, '0');
}

/**
 * The short, stable code of a layout's values (the template file is `day-page-<code>.png`). The
 * legacy `a5x-v1` is never computed: it names the e69c311 template only, in the registry.
 */
export function layoutCode(values: DayLayoutValues): string {
  const v = values;
  return `a5x-${hash(`r${RENDER_VERSION}|${v.firstHour}|${v.lastHour}|${v.linePx}|${v.printedTodos}|${v.todoFont}|${v.meetingFont}|${v.toolbar}`)}`;
}

/** Whether two values make the same layout. */
export function sameValues(a: DayLayoutValues, b: DayLayoutValues): boolean {
  return (Object.keys(LEGACY_V1) as Array<keyof DayLayoutValues>).every(k => a[k] === b[k]);
}

/** The height of the printed-todo area the values ask for (0 without printed todos). */
function printedHeight(v: DayLayoutValues): number {
  return v.printedTodos > 0 ? v.printedTodos * Math.round(v.todoFont * PRINTED_LINE_FACTOR) + GAP : 0;
}

/** The reserved bands at the top and bottom, and at the sides (L4). */
function reservedOf(toolbar: ToolbarSide): {top: number; bottom: number; left: number; right: number} {
  const {side, toolbarBand, pageBar, pageBarTop} = RESERVED;
  if (toolbar === 'bottom') {return {top: pageBarTop, bottom: toolbarBand, left: 0, right: 0};}
  return {top: toolbar === 'top' ? toolbarBand : 0, bottom: pageBar, left: toolbar === 'left' ? side : 0, right: toolbar === 'right' ? side : 0};
}

/** L3, L4: the page as the values lay it out. */
export function computeLayout(input: DayLayoutValues): DayLayout {
  const values = normaliseLayoutValues(input, input);
  const res = reservedOf(values.toolbar);
  const reserved: Box[] = [];
  if (res.top) {reserved.push({left: 0, top: 0, right: PAGE.width, bottom: res.top});}
  if (res.bottom) {reserved.push({left: 0, top: PAGE.height - res.bottom, right: PAGE.width, bottom: PAGE.height});}
  if (res.left) {reserved.push({left: 0, top: 0, right: res.left, bottom: PAGE.height});}
  if (res.right) {reserved.push({left: PAGE.width - res.right, top: 0, right: PAGE.width, bottom: PAGE.height});}
  const left = res.left + MARGIN;
  const rightEdge = PAGE.width - res.right - MARGIN;
  const header = {left, top: res.top + MARGIN, right: rightEdge, bottom: res.top + MARGIN + HEADER_HEIGHT};
  const scheduleTop = header.bottom + GAP;
  const available = PAGE.height - res.bottom - BOTTOM_GAP - scheduleTop;
  const hours = values.lastHour - values.firstHour + 1;
  const hourPx = Math.floor(available / hours);
  const scheduleBottom = scheduleTop + hours * hourPx;
  const hourLabel = {left, right: left + HOUR_LABEL_WIDTH};
  const gutter = {left: hourLabel.right, right: hourLabel.right + GUTTER_WIDTH};
  const shared = rightEdge - gutter.right - COLUMN_GAP;
  const slotWidth = Math.round(shared * SLOT_SHARE);
  const slots = {left: gutter.right, right: gutter.right + slotWidth};
  const right = {left: slots.right + COLUMN_GAP, right: rightEdge};
  const boxMargin = {left: right.left, right: right.left + BOX_MARGIN_WIDTH};
  const linePx = values.linePx;
  const lineCount = Math.max(0, Math.floor((scheduleBottom - scheduleTop - printedHeight(values) - GAP) / linePx));
  const linesBottom = scheduleBottom;
  const linesTop = linesBottom - lineCount * linePx;
  const printed = {left: right.left, top: scheduleTop, right: right.right, bottom: Math.max(scheduleTop, linesTop - GAP)};
  return {values, code: layoutCode(values), hours, hourPx, lineCount, linePx, reserved, header, scheduleTop, scheduleBottom, hourLabel, gutter, slots, right, boxMargin, printed, linesTop, linesBottom};
}

/** Why the values can't make a page, or null (L3). */
export function layoutProblem(values: DayLayoutValues): string | null {
  if (values.lastHour < values.firstHour) {return 'The last hour comes before the first.';}
  if (values.lastHour - values.firstHour + 1 > MAX_HOURS) {return `At most ${MAX_HOURS} hours on a page.`;}
  const layout = computeLayout(values);
  if (layout.hourPx / 4 < MIN_QUARTER_PX) {return 'Less than 2 mm per quarter hour: show fewer hours.';}
  if (layout.lineCount < 1) {return 'No room for writing lines: print fewer todos.';}
  return null;
}

export type Zone = 'header' | 'gutter' | 'slot' | 'printed' | 'box' | 'line' | 'outside';

const inside = (x: number, y: number, r: Box) => x >= r.left && x < r.right && y >= r.top && y < r.bottom;

/** The zone a rect belongs to, decided by its centre. */
export function zoneOf(layout: DayLayout, rect: PxRect): Zone {
  const x = (rect.left + rect.right) / 2;
  const y = (rect.top + rect.bottom) / 2;
  if (inside(x, y, layout.header)) {return 'header';}
  const schedule = {top: layout.scheduleTop, bottom: layout.scheduleBottom};
  if (inside(x, y, {...layout.gutter, ...schedule})) {return 'gutter';}
  if (inside(x, y, {...layout.slots, ...schedule})) {return 'slot';}
  if (inside(x, y, layout.printed)) {return 'printed';}
  const lines = {top: layout.linesTop, bottom: layout.linesBottom};
  if (inside(x, y, {...layout.boxMargin, ...lines})) {return 'box';}
  if (inside(x, y, {left: layout.boxMargin.right, right: layout.right.right, ...lines})) {return 'line';}
  return 'outside';
}

/** `HH:MM` for a number of minutes after midnight. */
export function clockOf(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** Minutes after midnight of `HH:MM`; null when it isn't a time. */
export function minutesOf(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** The time at height `y` of the schedule, snapped to 15 minutes and kept within the hours shown. */
export function slotTimeAt(layout: DayLayout, y: number): string {
  const raw = ((y - layout.scheduleTop) / layout.hourPx) * 60;
  const snapped = Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES;
  const clamped = Math.max(0, Math.min(layout.hours * 60, snapped));
  return clockOf(layout.values.firstHour * 60 + clamped);
}

/** The height of a time in the schedule (the first hour at its top); times outside are kept at its edges. */
export function yOfTime(layout: DayLayout, hhmm: string): number {
  const first = layout.values.firstHour * 60;
  const minutes = minutesOf(hhmm) ?? first;
  const offset = Math.max(0, Math.min(layout.hours * 60, minutes - first));
  return layout.scheduleTop + (offset / 60) * layout.hourPx;
}

/** The band of the schedule from `start` to `end` (one hour when `end` is empty or not after it). */
export function slotBand(layout: DayLayout, start: string, end: string): {top: number; bottom: number} {
  const top = yOfTime(layout, start);
  const endMinutes = minutesOf(end);
  const startMinutes = minutesOf(start);
  const bottom = endMinutes !== null && startMinutes !== null && endMinutes > startMinutes ? yOfTime(layout, end) : Math.min(layout.scheduleBottom, top + layout.hourPx);
  return {top, bottom: Math.max(bottom, top + layout.hourPx / 4)};
}

/** The writing line at height `y` (0-based), or null outside the lines. */
export function lineIndexAt(layout: DayLayout, y: number): number | null {
  if (y < layout.linesTop || y >= layout.linesBottom) {return null;}
  return Math.floor((y - layout.linesTop) / layout.linePx);
}

/** The band of writing line `index`. */
export function lineBand(layout: DayLayout, index: number): {top: number; bottom: number} {
  const top = layout.linesTop + index * layout.linePx;
  return {top, bottom: top + layout.linePx};
}

/** The rect of a line's text part (right of its box margin). */
export function lineTextRect(layout: DayLayout, index: number): PxRect {
  const band = lineBand(layout, index);
  return {left: layout.boxMargin.right, top: band.top, right: layout.right.right, bottom: band.bottom};
}

/** The rect of a line's box margin. */
export function lineBoxRect(layout: DayLayout, index: number): PxRect {
  const band = lineBand(layout, index);
  return {left: layout.boxMargin.left, top: band.top, right: layout.boxMargin.right, bottom: band.bottom};
}

// ---- The template (L7): what the native renderer draws, built from the layout ----

/** Greys of the template: rules, guides (box guides, quarter ticks, half-hour dashes) and labels. */
export const TEMPLATE_GREY = {rule: 200, guide: 170, label: 110};
/** The dashed half-hour line in the slots: on, off (px). */
export const HALF_HOUR_DASH: [number, number] = [8, 10];

export type TemplateLine = {x1: number; y1: number; x2: number; y2: number; width: number; grey: number; dash?: [number, number]};
export type TemplateText = {x: number; y: number; text: string; size: number; grey: number; bold?: boolean};
export type TemplateRect = {left: number; top: number; right: number; bottom: number; width: number; grey: number};

export type TemplateSpec = {
  version: number;
  width: number;
  height: number;
  lines: TemplateLine[];
  rects: TemplateRect[];
  texts: TemplateText[];
};

/** The layout's day template, as `renderDayTemplate` (native) draws it. */
export function templateSpec(layout: DayLayout): TemplateSpec {
  const {rule, guide, label} = TEMPLATE_GREY;
  const {header, hourLabel, gutter, slots, right, boxMargin, scheduleTop, scheduleBottom, hourPx, hours, linesTop, linesBottom} = layout;
  const lines: TemplateLine[] = [];
  const rects: TemplateRect[] = [];
  const texts: TemplateText[] = [];
  // Header rule.
  lines.push({x1: header.left, y1: header.bottom, x2: header.right, y2: header.bottom, width: 3, grey: rule});
  // Schedule: one rule per hour, the hour label, quarter ticks in the gutter, a dashed half hour in the slots.
  for (let h = 0; h <= hours; h++) {
    const y = scheduleTop + h * hourPx;
    lines.push({x1: hourLabel.left, y1: y, x2: slots.right, y2: y, width: 2, grey: rule});
    if (h < hours) {
      texts.push({x: hourLabel.left, y: y + 30, text: String(layout.values.firstHour + h), size: 26, grey: label});
      for (let q = 1; q < 4; q++) {
        const qy = Math.round(y + (q * hourPx) / 4);
        lines.push({x1: gutter.left + 16, y1: qy, x2: gutter.right - 16, y2: qy, width: 2, grey: guide});
      }
      const half = Math.round(y + hourPx / 2);
      lines.push({x1: slots.left + 8, y1: half, x2: slots.right, y2: half, width: 2, grey: guide, dash: HALF_HOUR_DASH});
    }
  }
  lines.push({x1: gutter.left, y1: scheduleTop, x2: gutter.left, y2: scheduleBottom, width: 2, grey: guide});
  lines.push({x1: gutter.right, y1: scheduleTop, x2: gutter.right, y2: scheduleBottom, width: 2, grey: rule});
  // Writing lines: a rule under each, the box margin's edge, a box guide per line.
  if (layout.lineCount > 0) {
    lines.push({x1: right.left, y1: linesTop, x2: right.right, y2: linesTop, width: 2, grey: rule});
    const size = Math.min(36, layout.linePx - 28);
    for (let i = 0; i < layout.lineCount; i++) {
      const band = lineBand(layout, i);
      lines.push({x1: right.left, y1: band.bottom, x2: right.right, y2: band.bottom, width: 2, grey: rule});
      const boxLeft = boxMargin.left + (boxMargin.right - boxMargin.left - size) / 2;
      const top = band.bottom - size - Math.round((layout.linePx - size) / 2);
      rects.push({left: boxLeft, top, right: boxLeft + size, bottom: top + size, width: 2, grey: guide});
    }
    lines.push({x1: boxMargin.right, y1: linesTop, x2: boxMargin.right, y2: linesBottom, width: 2, grey: guide});
  }
  return {version: RENDER_VERSION, width: PAGE.width, height: PAGE.height, lines, rects, texts};
}
