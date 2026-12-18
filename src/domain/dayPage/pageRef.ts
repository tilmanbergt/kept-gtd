/**
 * How a day page is named and found (docs/dev/history/technical-design-day-page.md §3.1, R1, R2):
 * one yearly note `Days <year>`, one page per day found by its keyword `<date> day`, never by page
 * number (pages move). A todo written on the page names it as `<note key>@<date>` (§3.4). Pure.
 */
import {fitKeyword} from '../keywordLength';

/** The keyword of a day's page: `2026-12-15 day`. */
export function dayKeyword(date: string): string {
  return fitKeyword(`${date} day`);
}

/** The date a day-page keyword names, or null for any other keyword. */
export function dateOfDayKeyword(keyword: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2}) day$/.exec(keyword.trim());
  return m ? m[1] : null;
}

/** The yearly note's name without extension: `Days 2026`. */
export function dayNoteName(year: number): string {
  return `Days ${year}`;
}

/** The year of an ISO date. */
export function yearOf(date: string): number {
  return Number(date.slice(0, 4));
}

/** Whether `path` is a day note in `folder` (`<folder>/Days <year>.note`). */
export function isDayNotePath(path: string, folder: string): boolean {
  const dir = folder.replace(/\/+$/, '');
  return new RegExp(`^${dir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/Days \\d{4}\\.note$`).test(path);
}

/** The source key of a todo written on a day page: the note's key, `@`, the day. */
export function daySourceKey(noteKey: string, date: string): string {
  return `${noteKey}@${date}`;
}
