/**
 * Kept's printed elements on a day page (docs/dev/history/technical-design-day-page.md §5.2 step
 * 3, R5, R16, D11; technical-design-day-page-layouts.md §3.4, L8-L14): the header (date in bold,
 * week, last refresh), Kept's meetings of that day as bars with a one-line title, and a few of
 * Daily's todos, all in the page's own layout. They carry the marker `kept:day:print:` and are
 * replaced as a set; the user's ink and Kept's written-back rows (other roles) stay.
 *
 * `meetingBarElements` is the one builder of a meeting's bar and title: printed meetings and
 * meetings the user wrote (rowWrites.ts) look the same (L10).
 */
import {DayLayoutDef, DayPageSettings, layoutForDate} from '../../domain/dayPage/dayPageSettings';
import {DayLayout, slotBand} from '../../domain/dayPage/layout';
import {daySourceKey} from '../../domain/dayPage/pageRef';
import {barPolygon, barTitleRect, headerParts, MeetingBar, meetingBars, meetingsToPrint, printedLines, printedTodoEntries, shortened} from '../../domain/dayPage/printed';
import {activeContext, contextMatcher} from '../../domain/contexts';
import {splitDaily} from '../../domain/listTabs';
import {stripAllTags} from '../../domain/markdown';
import {managedUserData} from '../../domain/managedElements';
import {meetingDisplayTitle} from '../../domain/meetingTracking';
import {isoDateOffset} from '../../domain/meetingTime';
import {sourceKey} from '../../domain/provenance';
import {resolvePaths, GtdParaSettings} from '../../domain/settings';
import {Element} from '../../supernote/noteFileApi';
import {buildPolygonElement, buildTextboxElement} from '../../supernote/noteElements';
import {replaceManaged} from '../../supernote/pageEdits';
import {oneLine} from '../../supernote/textboxMetrics';
import {log} from '../../utils/log';
import {buildDailyAggregate, dailyEntryDate, groupDailyTasksByItem} from '../dailyAggregate';
import {getCachedData, getCachedInbox} from '../dataCache';
import type {DayPageRef} from './dayNote';
import {layoutOfPage} from './pageLayout';
import {rowsOfDay} from './record';

/** The marker of everything this file writes. */
export const PRINT_PREFIX = 'kept:day:print:';

const DATE_FONT = 40;
const WEEK_FONT = 30;
const REFRESHED_FONT = 24;

export interface PrintedMeeting {
  start: string;
  end: string;
  title: string;
}

/**
 * The day's meetings and the todos the page prints (L11-L14): Daily's Next list under the context
 * chosen on Daily (as Daily filters it), chosen and ordered by the layout's "From", without the
 * todos written on this very page (`notePath`).
 */
export function printedContent(
  settings: GtdParaSettings,
  date: string,
  from: DayLayoutDef['printFrom'],
  notePath: string | null,
): {meetings: PrintedMeeting[]; todos: string[]} {
  const cache = getCachedData();
  const inbox = getCachedInbox();
  const items = cache?.items ?? [];
  const [y, m, d] = date.split('-').map(Number);
  const noon = new Date(y, m - 1, d, 12, 0, 0);
  // L12: the same matcher Daily builds (ui/context/useContextMatcher.ts), without Show.
  const matcher = contextMatcher(activeContext(settings), items, date);
  const aggregate = buildDailyAggregate(items, inbox ? {tasks: inbox.tasks, meetings: inbox.meetings} : null, resolvePaths(settings).inbox, noon, matcher);
  const meetings = aggregate.meetings
    .filter(entry => dailyEntryDate(entry) === date && entry.meeting.time)
    .map(entry => ({start: entry.meeting.time, end: entry.meeting.endTime ?? '', title: stripAllTags(meetingDisplayTitle(entry.meeting)) || meetingDisplayTitle(entry.meeting)}));
  const ordered = groupDailyTasksByItem(aggregate.tasks).flatMap(group => group.entries);
  const next = splitDaily(ordered, [], date).lists.next;
  const noteKey = notePath && cache ? sourceKey(notePath, cache.paths.base) : null;
  const chosen = printedTodoEntries(next, {from, today: date, tomorrow: isoDateOffset(1, noon), pageSourceKey: noteKey ? daySourceKey(noteKey, date) : null});
  return {meetings, todos: chosen.map(entry => stripAllTags(entry.task.text) || entry.task.text)};
}

/**
 * L9, L10: a meeting's bar (with its start tick) and its title on one line, shortened with "…".
 * `prefix`/`role`/`id` make the elements' markers: the bar's role is `<role>bar`.
 */
export async function meetingBarElements(
  layout: DayLayout,
  bar: MeetingBar,
  title: string,
  page: number,
  marker: {prefix: string; role: string; id: string; editable: boolean},
): Promise<Element[]> {
  const font = layout.values.meetingFont;
  const rect = barTitleRect(layout, bar, font);
  const text = await oneLine(title, rect.width, font, shortened);
  const polygon = await buildPolygonElement({points: barPolygon(layout, bar), userData: managedUserData(marker.prefix, `${marker.role}bar`, marker.id), pageNum: page});
  const box = await buildTextboxElement({text, ...rect, fontSize: font, userData: managedUserData(marker.prefix, marker.role, marker.id), pageNum: page, editable: marker.editable});
  return [polygon, box];
}

/** The bar of the meeting starting at `start` among the day's meetings (its column beside overlapping ones). */
export function barOfMeeting(layout: DayLayout, dayMeetings: ReadonlyArray<{start: string; end: string}>, start: string, end: string): MeetingBar {
  const all = dayMeetings.some(m => m.start === start) ? dayMeetings : [...dayMeetings, {start, end}];
  const bars = meetingBars(all, layout);
  return {...slotBand(layout, start, end), column: bars[all.findIndex(m => m.start === start)].column};
}

/** Writes the header, meetings and printed todos of `ref`'s day onto its page, in the page's layout. */
export async function writePrinted(
  settings: GtdParaSettings,
  dayPage: DayPageSettings,
  ref: DayPageRef,
  options: {now?: Date; inOpenNote?: boolean} = {},
): Promise<{meetings: number; todos: number}> {
  const now = options.now ?? new Date();
  // Printed in the page's own layout (L5); what the todos come from is the weekday layout's choice now.
  const layout = await layoutOfPage(ref);
  if (!layout) {return {meetings: 0, todos: 0};}
  const {header, printed} = layout;
  const content = printedContent(settings, ref.date, layoutForDate(dayPage, ref.date).printFrom, ref.path);
  // Meetings written on this page are shown by their own row, not printed again.
  const written = (await rowsOfDay(ref.path, ref.date)).filter(r => r.kind === 'meeting' && r.item && r.start).map(r => r.start!);
  const meetings = meetingsToPrint(content.meetings, written);
  const box = (text: string, rect: {x: number; y: number; width: number; height: number}, fontSize: number, role: string, id: string, bold = false) =>
    buildTextboxElement({text, ...rect, fontSize, bold, userData: managedUserData(PRINT_PREFIX, role, id), pageNum: ref.page, editable: false});
  const parts = headerParts(ref.date, now);
  const middle = Math.round((header.left + header.right) / 2);
  const elements: Element[] = [];
  elements.push(await box(parts.date, {x: header.left, y: header.top + 20, width: middle - 120 - header.left, height: 60}, DATE_FONT, 'header', ref.date, true));
  elements.push(await box(parts.week, {x: middle - 100, y: header.top + 26, width: 200, height: 50}, WEEK_FONT, 'week', ref.date));
  elements.push(await box(parts.refreshed, {x: header.right - 260, y: header.top + 36, width: 260, height: 40}, REFRESHED_FONT, 'refreshed', ref.date));
  // Every meeting of the day takes its column, the written ones too: their bars stand beside each other.
  for (let index = 0; index < meetings.length; index++) {
    const meeting = meetings[index];
    const bar = barOfMeeting(layout, content.meetings, meeting.start, meeting.end);
    elements.push(...(await meetingBarElements(layout, bar, meeting.title, ref.page, {prefix: PRINT_PREFIX, role: 'meeting', id: String(index), editable: false})));
  }
  const lines = printedLines(content.todos, layout.values.printedTodos);
  if (lines.length > 0) {
    elements.push(await box(lines.join('\n'), {x: printed.left, y: printed.top + 8, width: printed.right - printed.left, height: printed.bottom - printed.top - 8}, layout.values.todoFont, 'todos', ref.date));
  }
  await replaceManaged(ref.path, ref.page, PRINT_PREFIX, elements, options.inOpenNote ?? false);
  log('dayPage: printed', `page=${ref.page}`, `layout=${layout.code}`, `meetings=${meetings.length}`, `todos=${lines.length}`);
  return {meetings: meetings.length, todos: lines.length};
}
