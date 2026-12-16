/**
 * The day page's zone map (docs/dev/history/technical-design-day-page.md §3.1, requirements R3, R4):
 * A5 X portrait (1404 × 1872 page pixels), hours 7-20. Left the schedule: hour labels, a narrow
 * gutter for the meeting commit line, one slot of 112 px per hour. Right a small area for the
 * todos Kept prints, then 14 ruled writing lines of 88 px, each with a box margin at its left.
 * The header runs across the top; the host's page bar covers about the bottom 100 px
 * (supernote-host-facts.md §2), so nothing is placed there.
 *
 * Every constant of the page lives here; the template the plugin renders (`templateSpec`), the
 * stroke classification and Kept's printed elements are built from it. Pure.
 */
import type {PxRect} from '../marks';

export const PAGE = {width: 1404, height: 1872};

/** Bump when the drawing changes: the template file name carries it, an older file is redrawn. */
export const TEMPLATE_VERSION = 1;

export const FIRST_HOUR = 7;
export const LAST_HOUR = 20;
export const HOURS = LAST_HOUR - FIRST_HOUR + 1;
export const HOUR_PX = 112;
export const LINE_COUNT = 14;
export const LINE_PX = 88;
/** Meetings snap to quarter hours (R12). */
export const SNAP_MINUTES = 15;

export const HEADER = {left: 24, top: 24, right: 1380, bottom: 136};
export const SCHEDULE_TOP = 152;
export const SCHEDULE_BOTTOM = SCHEDULE_TOP + HOURS * HOUR_PX;
export const HOUR_LABEL = {left: 24, right: 84};
export const GUTTER = {left: 84, right: 140};
export const SLOTS = {left: 140, right: 620};
export const RIGHT = {left: 660, right: 1380};
export const BOX_MARGIN = {left: 660, right: 740};
export const LINES_BOTTOM = SCHEDULE_BOTTOM;
export const LINES_TOP = LINES_BOTTOM - LINE_COUNT * LINE_PX;
export const PRINTED = {left: RIGHT.left, top: SCHEDULE_TOP, right: RIGHT.right, bottom: LINES_TOP - 16};

export type Zone = 'header' | 'gutter' | 'slot' | 'printed' | 'box' | 'line' | 'outside';

const inside = (x: number, y: number, r: {left: number; right: number; top: number; bottom: number}) =>
  x >= r.left && x < r.right && y >= r.top && y < r.bottom;

/** The zone a rect belongs to, decided by its centre. */
export function zoneOf(rect: PxRect): Zone {
  const x = (rect.left + rect.right) / 2;
  const y = (rect.top + rect.bottom) / 2;
  if (inside(x, y, HEADER)) {return 'header';}
  const schedule = {top: SCHEDULE_TOP, bottom: SCHEDULE_BOTTOM};
  if (inside(x, y, {...GUTTER, ...schedule})) {return 'gutter';}
  if (inside(x, y, {...SLOTS, ...schedule})) {return 'slot';}
  if (inside(x, y, PRINTED)) {return 'printed';}
  const lines = {top: LINES_TOP, bottom: LINES_BOTTOM};
  if (inside(x, y, {...BOX_MARGIN, ...lines})) {return 'box';}
  if (inside(x, y, {left: BOX_MARGIN.right, right: RIGHT.right, ...lines})) {return 'line';}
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

/** The time at height `y` of the schedule, snapped to 15 minutes and kept within 7:00-21:00. */
export function slotTimeAt(y: number): string {
  const raw = ((y - SCHEDULE_TOP) / HOUR_PX) * 60;
  const snapped = Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES;
  const clamped = Math.max(0, Math.min(HOURS * 60, snapped));
  return clockOf(FIRST_HOUR * 60 + clamped);
}

/** The height of a time in the schedule (7:00 at its top); times outside are kept at its edges. */
export function yOfTime(hhmm: string): number {
  const minutes = minutesOf(hhmm) ?? FIRST_HOUR * 60;
  const offset = Math.max(0, Math.min(HOURS * 60, minutes - FIRST_HOUR * 60));
  return SCHEDULE_TOP + (offset / 60) * HOUR_PX;
}

/** The band of the schedule from `start` to `end` (one hour when `end` is empty or not after it). */
export function slotBand(start: string, end: string): {top: number; bottom: number} {
  const top = yOfTime(start);
  const endMinutes = minutesOf(end);
  const startMinutes = minutesOf(start);
  const bottom = endMinutes !== null && startMinutes !== null && endMinutes > startMinutes ? yOfTime(end) : Math.min(SCHEDULE_BOTTOM, top + HOUR_PX);
  return {top, bottom: Math.max(bottom, top + HOUR_PX / 4)};
}

/** The writing line at height `y` (0-based), or null outside the lines. */
export function lineIndexAt(y: number): number | null {
  if (y < LINES_TOP || y >= LINES_BOTTOM) {return null;}
  return Math.floor((y - LINES_TOP) / LINE_PX);
}

/** The band of writing line `index`. */
export function lineBand(index: number): {top: number; bottom: number} {
  const top = LINES_TOP + index * LINE_PX;
  return {top, bottom: top + LINE_PX};
}

/** The rect of a line's text part (right of its box margin). */
export function lineTextRect(index: number): PxRect {
  const band = lineBand(index);
  return {left: BOX_MARGIN.right, top: band.top, right: RIGHT.right, bottom: band.bottom};
}

/** The rect of a line's box margin. */
export function lineBoxRect(index: number): PxRect {
  const band = lineBand(index);
  return {left: BOX_MARGIN.left, top: band.top, right: BOX_MARGIN.right, bottom: band.bottom};
}

// ---- The template (D10): what the native renderer draws, built from the constants above ----

/** Greys of the template: lines light enough not to read as ink, labels darker. */
export const TEMPLATE_GREY = {rule: 200, guide: 225, label: 120};

export type TemplateLine = {x1: number; y1: number; x2: number; y2: number; width: number; grey: number};
export type TemplateText = {x: number; y: number; text: string; size: number; grey: number};
export type TemplateRect = {left: number; top: number; right: number; bottom: number; width: number; grey: number};

export type TemplateSpec = {
  version: number;
  width: number;
  height: number;
  lines: TemplateLine[];
  rects: TemplateRect[];
  texts: TemplateText[];
};

/** The A5 X / 7-20 day template, as `renderDayTemplate` (native) draws it. */
export function templateSpec(): TemplateSpec {
  const {rule, guide, label} = TEMPLATE_GREY;
  const lines: TemplateLine[] = [];
  const rects: TemplateRect[] = [];
  const texts: TemplateText[] = [];
  // Header rule.
  lines.push({x1: HEADER.left, y1: HEADER.bottom, x2: HEADER.right, y2: HEADER.bottom, width: 3, grey: rule});
  // Schedule: one rule per hour, the hour label, the gutter's edges and quarter ticks.
  for (let h = 0; h <= HOURS; h++) {
    const y = SCHEDULE_TOP + h * HOUR_PX;
    lines.push({x1: HOUR_LABEL.left, y1: y, x2: SLOTS.right, y2: y, width: 2, grey: rule});
    if (h < HOURS) {
      texts.push({x: HOUR_LABEL.left, y: y + 30, text: String(FIRST_HOUR + h), size: 26, grey: label});
      for (let q = 1; q < 4; q++) {
        const qy = y + (q * HOUR_PX) / 4;
        lines.push({x1: GUTTER.left + 16, y1: qy, x2: GUTTER.right - 16, y2: qy, width: 2, grey: guide});
      }
    }
  }
  lines.push({x1: GUTTER.left, y1: SCHEDULE_TOP, x2: GUTTER.left, y2: SCHEDULE_BOTTOM, width: 2, grey: guide});
  lines.push({x1: GUTTER.right, y1: SCHEDULE_TOP, x2: GUTTER.right, y2: SCHEDULE_BOTTOM, width: 2, grey: rule});
  // Writing lines: a rule under each, the box margin's edge, a faint box guide per line.
  lines.push({x1: RIGHT.left, y1: LINES_TOP, x2: RIGHT.right, y2: LINES_TOP, width: 2, grey: rule});
  for (let i = 0; i < LINE_COUNT; i++) {
    const band = lineBand(i);
    lines.push({x1: RIGHT.left, y1: band.bottom, x2: RIGHT.right, y2: band.bottom, width: 2, grey: rule});
    const size = 36;
    const left = BOX_MARGIN.left + (BOX_MARGIN.right - BOX_MARGIN.left - size) / 2;
    const top = band.bottom - size - 16;
    rects.push({left, top, right: left + size, bottom: top + size, width: 2, grey: guide});
  }
  lines.push({x1: BOX_MARGIN.right, y1: LINES_TOP, x2: BOX_MARGIN.right, y2: LINES_BOTTOM, width: 2, grey: guide});
  return {version: TEMPLATE_VERSION, width: PAGE.width, height: PAGE.height, lines, rects, texts};
}
