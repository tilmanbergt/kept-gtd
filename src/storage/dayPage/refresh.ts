/**
 * Kept's printed elements on a day page (docs/dev/history/technical-design-day-page.md §5.2 step
 * 3, R5, R16, D11): the header (date, week, last refresh), Kept's meetings of that day as text in
 * their slots, and a few of Daily's todos. They carry the marker `kept:day:print:` and are
 * replaced as a set; the user's ink and Kept's written-back rows (other roles) stay.
 */
import {headerText, meetingsToPrint, printedTodos, refreshedText} from '../../domain/dayPage/printed';
import {slotBand} from '../../domain/dayPage/layout';
import {DayPageSettings} from '../../domain/dayPage/dayPageSettings';
import {formatTimeSpan} from '../../domain/dateFormat';
import {splitDaily} from '../../domain/listTabs';
import {stripAllTags} from '../../domain/markdown';
import {managedUserData} from '../../domain/managedElements';
import {meetingDisplayTitle} from '../../domain/meetingTracking';
import {resolvePaths, GtdParaSettings} from '../../domain/settings';
import {Element} from '../../supernote/noteFileApi';
import {buildTextboxElement} from '../../supernote/noteElements';
import {replaceManaged} from '../../supernote/pageEdits';
import {log} from '../../utils/log';
import {buildDailyAggregate, dailyEntryDate, groupDailyTasksByItem} from '../dailyAggregate';
import {getCachedData, getCachedInbox} from '../dataCache';
import type {DayPageRef} from './dayNote';
import {layoutOfPage} from './pageLayout';
import {rowsOfDay} from './record';

/** The marker of everything this file writes. */
export const PRINT_PREFIX = 'kept:day:print:';

const HEADER_FONT = 40;
const REFRESHED_FONT = 24;

/** The day's meetings and Daily's Next todos, as the page prints them. */
export function printedContent(settings: GtdParaSettings, date: string): {meetings: Array<{start: string; end: string; title: string}>; todos: string[]} {
  const cache = getCachedData();
  const inbox = getCachedInbox();
  const [y, m, d] = date.split('-').map(Number);
  const noon = new Date(y, m - 1, d, 12, 0, 0);
  const aggregate = buildDailyAggregate(cache?.items ?? [], inbox ? {tasks: inbox.tasks, meetings: inbox.meetings} : null, resolvePaths(settings).inbox, noon);
  const meetings = aggregate.meetings
    .filter(entry => dailyEntryDate(entry) === date && entry.meeting.time)
    .map(entry => ({start: entry.meeting.time, end: entry.meeting.endTime ?? '', title: stripAllTags(meetingDisplayTitle(entry.meeting)) || meetingDisplayTitle(entry.meeting)}));
  const ordered = groupDailyTasksByItem(aggregate.tasks).flatMap(group => group.entries);
  const next = splitDaily(ordered, [], date).lists.next.filter(entry => !entry.task.done);
  const todos = next.map(entry => stripAllTags(entry.task.text) || entry.task.text);
  return {meetings, todos};
}

/** Writes the header, meetings and printed todos of `ref`'s day onto its page. */
export async function writePrinted(
  settings: GtdParaSettings,
  dayPage: DayPageSettings,
  ref: DayPageRef,
  options: {now?: Date; inOpenNote?: boolean} = {},
): Promise<{meetings: number; todos: number}> {
  const now = options.now ?? new Date();
  // Printed in the page's own layout (layouts design L5).
  const layout = await layoutOfPage(ref);
  if (!layout) {return {meetings: 0, todos: 0};}
  const {header, slots, printed} = layout;
  const content = printedContent(settings, ref.date);
  // Meetings written on this page are shown by their own row, not printed again.
  const written = (await rowsOfDay(ref.path, ref.date)).filter(r => r.kind === 'meeting' && r.item && r.start).map(r => r.start!);
  const meetings = meetingsToPrint(content.meetings, written);
  const todos = content.todos;
  const box = (text: string, rect: {x: number; y: number; width: number; height: number}, fontSize: number, role: string, id: string) =>
    buildTextboxElement({text, ...rect, fontSize, userData: managedUserData(PRINT_PREFIX, role, id), pageNum: ref.page, editable: false});
  const elements: Element[] = [];
  elements.push(await box(headerText(ref.date), {x: header.left, y: header.top + 20, width: 900, height: 60}, HEADER_FONT, 'header', ref.date));
  elements.push(await box(refreshedText(now), {x: header.right - 300, y: header.top + 36, width: 300, height: 40}, REFRESHED_FONT, 'refreshed', ref.date));
  for (let index = 0; index < meetings.length; index++) {
    const meeting = meetings[index];
    const band = slotBand(layout, meeting.start, meeting.end);
    const text = `${formatTimeSpan(meeting.start, meeting.end)} ${meeting.title}`;
    elements.push(
      await box(text, {x: slots.left + 8, y: band.top + 2, width: slots.right - slots.left - 16, height: Math.max(32, band.bottom - band.top - 4)}, layout.values.meetingFont, 'meeting', String(index)),
    );
  }
  const lines = printedTodos(todos, dayPage.printedTodos);
  if (lines.length > 0) {
    elements.push(await box(lines.join('\n'), {x: printed.left, y: printed.top + 8, width: printed.right - printed.left, height: printed.bottom - printed.top - 8}, layout.values.todoFont, 'todos', ref.date));
  }
  await replaceManaged(ref.path, ref.page, PRINT_PREFIX, elements, options.inOpenNote ?? false);
  log('dayPage: printed', `page=${ref.page}`, `meetings=${meetings.length}`, `todos=${lines.length}`);
  return {meetings: meetings.length, todos: lines.length};
}
