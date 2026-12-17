/**
 * What Kept prints on a day page (docs/dev/history/technical-design-day-page.md §3.1, R5;
 * technical-design-day-page-layouts.md §3.4, L8-L14): the header (date in bold, week in the
 * middle, when it was last refreshed), meetings as bars with a one-line title, and a few of Daily's
 * todos - chosen by the layout's "From", in Kept's order, at most the layout's count, the last line
 * "+ n more in Kept" when there are more. Pure.
 */
import {formatClock, formatFullDate} from '../dateFormat';
import {isoWeekOf} from '../weekDate';
import {DayLayout, MAX_PRINTED, minutesOf, PrintFrom, slotBand} from './layout';

/** The most todos a page prints (a layout offers up to this). */
export const MAX_PRINTED_TODOS = MAX_PRINTED;

/** What `printedTodoEntries` needs of a Daily entry. */
export interface PrintableEntry {
  task: {done: boolean; dueDate: string | null; fields: {source?: string | null}};
}

/**
 * L11, L13, L14: the todos a page prints, from Daily's Next list (`entries`, in Daily's order).
 * `due` keeps those due today or earlier, `none` keeps nothing; done ones and those written on this
 * very page (`pageSourceKey`) never print. Overdue and due today first, then due tomorrow, then the
 * rest as given.
 */
export function printedTodoEntries<E extends PrintableEntry>(
  entries: readonly E[],
  options: {from: PrintFrom; today: string; tomorrow: string; pageSourceKey: string | null},
): E[] {
  const {from, today, tomorrow, pageSourceKey} = options;
  if (from === 'none') {return [];}
  const open = entries.filter(e => !e.task.done && !(pageSourceKey && e.task.fields.source === pageSourceKey));
  const dueBy = (e: E, day: string) => e.task.dueDate !== null && e.task.dueDate <= day;
  const now = open.filter(e => dueBy(e, today));
  if (from === 'due') {return now;}
  const soon = open.filter(e => !dueBy(e, today) && dueBy(e, tomorrow));
  const rest = open.filter(e => !dueBy(e, tomorrow));
  return [...now, ...soon, ...rest];
}

/** The printed lines for the todo titles, in order: at most `max`, the last one "+ n more in Kept" when there are more. */
export function printedLines(titles: readonly string[], max: number): string[] {
  const limit = Math.max(0, Math.min(MAX_PRINTED_TODOS, Math.floor(max)));
  if (limit === 0 || titles.length === 0) {return [];}
  if (titles.length <= limit) {return titles.map(t => `☐ ${t}`);}
  const shown = titles.slice(0, limit - 1).map(t => `☐ ${t}`);
  return [...shown, `+ ${titles.length - shown.length} more in Kept`];
}

/** L8: the header's three parts - `Tue 15 Dec 2026`, `Week 51`, `Refreshed 9:05`. */
export function headerParts(date: string, refreshedAt: Date): {date: string; week: string; refreshed: string} {
  const [y, m, d] = date.split('-').map(Number);
  const {week} = isoWeekOf(new Date(y, m - 1, d));
  return {date: formatFullDate(date), week: `Week ${week}`, refreshed: `Refreshed ${formatClock(refreshedAt)}`};
}

/**
 * The day's meetings without those written on the page: a meeting filed from a gutter line is
 * already there as that row's bar, so printing it as well would put a second bar over it. Matched by
 * start (a meeting moved in Kept since is printed at its new time).
 */
export function meetingsToPrint<M extends {start: string}>(meetings: readonly M[], writtenStarts: readonly string[]): M[] {
  return meetings.filter(m => !writtenStarts.includes(m.start));
}

/** A meeting's bar: page px from its start to its end, and its column beside overlapping ones (L9). */
export interface MeetingBar {
  top: number;
  bottom: number;
  column: number;
}

/** A meeting's band in minutes: one hour when the end is missing or not after the start. */
function minutesBand(m: {start: string; end: string}): {from: number; to: number} {
  const from = minutesOf(m.start) ?? 0;
  const end = minutesOf(m.end);
  return {from, to: end !== null && end > from ? end : from + 60};
}

/**
 * L9: each meeting's bar, in the order given. A meeting overlapping earlier ones (by start) gets
 * the first column none of them uses, so its bar stands beside theirs.
 */
export function meetingBars(meetings: ReadonlyArray<{start: string; end: string}>, layout: DayLayout): MeetingBar[] {
  const order = meetings.map((m, i) => ({i, band: minutesBand(m)})).sort((a, b) => a.band.from - b.band.from || a.i - b.i);
  const columns = new Array<number>(meetings.length).fill(0);
  order.forEach((current, k) => {
    const taken = new Set(order.slice(0, k).filter(o => o.band.from < current.band.to && current.band.from < o.band.to).map(o => columns[o.i]));
    let column = 0;
    while (taken.has(column)) {column += 1;}
    columns[current.i] = column;
  });
  return meetings.map((m, i) => ({...slotBand(layout, m.start, m.end), column: columns[i]}));
}

/** The bar's width, the gap between columns and the start tick's length (page px). */
export const BAR = {width: 8, gap: 6, tick: 24, inset: 6};

/** Where bar column `column` starts. */
export function barLeft(layout: DayLayout, column: number): number {
  return layout.slots.left + BAR.inset + column * (BAR.width + BAR.gap);
}

/** The outline of a bar with its start tick (a closed polygon, page px). */
export function barPolygon(layout: DayLayout, bar: MeetingBar): Array<{x: number; y: number}> {
  const left = barLeft(layout, bar.column);
  const right = left + BAR.width;
  const top = Math.round(bar.top) + 2;
  const bottom = Math.max(top + BAR.width, Math.round(bar.bottom) - 2);
  return [
    {x: left, y: top},
    {x: right + BAR.tick, y: top},
    {x: right + BAR.tick, y: top + 4},
    {x: right, y: top + 4},
    {x: right, y: bottom},
    {x: left, y: bottom},
    {x: left, y: top},
  ];
}

/** The rect of a bar's one-line title: right of the bar's start tick, to the slots' right edge. */
export function barTitleRect(layout: DayLayout, bar: MeetingBar, font: number): {x: number; y: number; width: number; height: number} {
  const x = barLeft(layout, bar.column) + BAR.width + BAR.tick + 6;
  return {x, y: Math.round(bar.top) + 2, width: Math.max(40, layout.slots.right - 8 - x), height: Math.round(font * 1.6)};
}

/** The strip at the slots' left where the bars stand: a dot there is a bar-end dot (L10), never an i-dot of a title. */
export function barStrip(layout: DayLayout): {left: number; right: number} {
  return {left: layout.slots.left, right: barLeft(layout, 2) + BAR.width};
}

/** A title shortened to `chars` characters with "…". */
export function shortened(title: string, chars: number): string {
  if (title.length <= chars) {return title;}
  return `${title.slice(0, Math.max(0, chars - 1)).trimEnd()}…`;
}
