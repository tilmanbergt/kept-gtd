import {dateOfDayKeyword, dayKeyword, dayNoteName, daySourceKey, isDayNotePath, yearOf} from '../../../src/domain/dayPage/pageRef';
import {headerText, meetingsToPrint, printedTodos, refreshedText} from '../../../src/domain/dayPage/printed';

describe('day page names', () => {
  it('builds and reads the page keyword', () => {
    expect(dayKeyword('2026-12-15')).toBe('2026-12-15 day');
    expect(dateOfDayKeyword('2026-12-15 day')).toBe('2026-12-15');
    expect(dateOfDayKeyword('2026-12-15')).toBeNull();
    expect(dateOfDayKeyword('2026-12-15 day plan')).toBeNull();
  });

  it('names the yearly note and recognises its path', () => {
    expect(dayNoteName(2027)).toBe('Days 2027');
    expect(yearOf('2027-01-01')).toBe(2027);
    expect(isDayNotePath('/storage/emulated/0/Note/Days/Days 2026.note', '/storage/emulated/0/Note/Days')).toBe(true);
    expect(isDayNotePath('/storage/emulated/0/Note/Days/Days 2026 copy.note', '/storage/emulated/0/Note/Days/')).toBe(false);
    expect(isDayNotePath('/storage/emulated/0/Note/Other/Days 2026.note', '/storage/emulated/0/Note/Days')).toBe(false);
    expect(daySourceKey('Days/Days 2026', '2026-12-15')).toBe('Days/Days 2026@2026-12-15');
  });
});

describe('printed todos', () => {
  const titles = ['Water the lawn', 'Call Lena', 'Book the venue', 'Order seeds', 'Plan the offsite', 'Send minutes'];

  it('prints all when they fit', () => {
    expect(printedTodos(titles.slice(0, 3), 5)).toEqual(['☐ Water the lawn', '☐ Call Lena', '☐ Book the venue']);
  });

  it('ends with how many more there are, within the limit', () => {
    expect(printedTodos(titles, 5)).toEqual(['☐ Water the lawn', '☐ Call Lena', '☐ Book the venue', '☐ Order seeds', '+ 2 more in Kept']);
    expect(printedTodos(titles, 2)).toEqual(['☐ Water the lawn', '+ 5 more in Kept']);
    expect(printedTodos(titles, 9)).toHaveLength(5);
    expect(printedTodos(titles, 0)).toEqual([]);
    expect(printedTodos([], 5)).toEqual([]);
  });

  it('writes the header', () => {
    expect(headerText('2026-12-15')).toBe('Tue 15 Dec 2026 · Week 51');
    expect(headerText('2027-01-01')).toBe('Fri 1 Jan 2027 · Week 53');
    expect(refreshedText(new Date(2026, 11, 15, 9, 5))).toBe('Refreshed 9:05');
  });
});

describe('meetingsToPrint', () => {
  it('leaves out meetings that start where a row on the page wrote one', () => {
    const meetings = [{start: '09:00', title: 'Standup'}, {start: '14:00', title: 'Sync'}];
    expect(meetingsToPrint(meetings, ['14:00'])).toEqual([{start: '09:00', title: 'Standup'}]);
    expect(meetingsToPrint(meetings, [])).toEqual(meetings);
  });
});
