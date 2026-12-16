/**
 * What Kept prints on a day page (docs/dev/history/technical-design-day-page.md §3.1, R5): the
 * header (date, week, when it was last refreshed) and a few of Daily's todos in small type - at
 * most `max` lines, the last one "+ n more in Kept" when there are more. Pure.
 */
import {formatClock, formatFullDate} from '../dateFormat';
import {isoWeekOf} from '../weekDate';

/** The most todos a page prints (Settings → Day page offers up to this). */
export const MAX_PRINTED_TODOS = 5;

/** The printed lines for Daily's todo titles, in Daily's order. */
export function printedTodos(titles: readonly string[], max: number): string[] {
  const limit = Math.max(0, Math.min(MAX_PRINTED_TODOS, Math.floor(max)));
  if (limit === 0 || titles.length === 0) {return [];}
  if (titles.length <= limit) {return titles.map(t => `☐ ${t}`);}
  const shown = titles.slice(0, limit - 1).map(t => `☐ ${t}`);
  return [...shown, `+ ${titles.length - shown.length} more in Kept`];
}

/** The header's date line: `Tue 15 Dec 2026 · Week 51`. */
export function headerText(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const {week} = isoWeekOf(new Date(y, m - 1, d));
  return `${formatFullDate(date)} · Week ${week}`;
}

/** The header's refresh line: `Refreshed 9:05`. */
export function refreshedText(at: Date): string {
  return `Refreshed ${formatClock(at)}`;
}

/**
 * The day's meetings without those written on the page: a meeting filed from a gutter line is
 * already there in the user's ink or Kept's text box for that row, so printing it as well would
 * put a second text over it. Matched by start (a meeting moved in Kept since is printed at its new
 * time).
 */
export function meetingsToPrint<M extends {start: string}>(meetings: readonly M[], writtenStarts: readonly string[]): M[] {
  return meetings.filter(m => !writtenStarts.includes(m.start));
}
