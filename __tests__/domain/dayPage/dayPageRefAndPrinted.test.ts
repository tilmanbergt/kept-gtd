import {dateOfDayKeyword, dayKeyword, dayNoteName, daySourceKey, isDayNotePath, yearOf} from '../../../src/domain/dayPage/pageRef';
import {computeLayout, DEFAULT_LAYOUT_VALUES, yOfTime} from '../../../src/domain/dayPage/layout';
import {barPolygon, barStrip, barTitleRect, headerParts, meetingBars, meetingsToPrint, printedLines, printedTodoEntries, shortened} from '../../../src/domain/dayPage/printed';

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
    expect(printedLines(titles.slice(0, 3), 5)).toEqual(['☐ Water the lawn', '☐ Call Lena', '☐ Book the venue']);
  });

  it('ends with how many more there are, within the limit', () => {
    expect(printedLines(titles, 5)).toEqual(['☐ Water the lawn', '☐ Call Lena', '☐ Book the venue', '☐ Order seeds', '+ 2 more in Kept']);
    expect(printedLines(titles, 2)).toEqual(['☐ Water the lawn', '+ 5 more in Kept']);
    expect(printedLines(titles, 9)).toHaveLength(6);
    expect(printedLines([...titles, ...titles], 10)).toHaveLength(10);
    expect(printedLines([...titles, ...titles], 40)).toHaveLength(10);
    expect(printedLines(titles, 0)).toEqual([]);
    expect(printedLines([], 5)).toEqual([]);
  });

  it('writes the header in three parts (L8)', () => {
    expect(headerParts('2026-12-15', new Date(2026, 11, 15, 9, 5))).toEqual({date: 'Tue 15 Dec 2026', week: 'Week 51', refreshed: 'Refreshed 9:05'});
    expect(headerParts('2027-01-01', new Date(2027, 0, 1, 18, 0)).week).toBe('Week 53');
  });
});

describe('meetingsToPrint', () => {
  it('leaves out meetings that start where a row on the page wrote one', () => {
    const meetings = [{start: '09:00', title: 'Standup'}, {start: '14:00', title: 'Sync'}];
    expect(meetingsToPrint(meetings, ['14:00'])).toEqual([{start: '09:00', title: 'Standup'}]);
    expect(meetingsToPrint(meetings, [])).toEqual(meetings);
  });
});

describe('printedTodoEntries (L11, L13, L14)', () => {
  const entry = (text: string, dueDate: string | null = null, source: string | null = null, done = false) => ({text, task: {done, dueDate, fields: {source}}});
  const DAILY = [
    entry('Plan the offsite'),
    entry('Order seeds', '2026-12-16'),
    entry('Call Lena', '2026-12-15'),
    entry('Water the lawn', null, 'Days/Days 2026@2026-12-15'),
    entry('Book the venue', '2026-12-10'),
    entry('Send minutes', null, null, true),
  ];
  const options = {today: '2026-12-15', tomorrow: '2026-12-16', pageSourceKey: 'Days/Days 2026@2026-12-15'};
  const texts = (list: Array<{text: string}>) => list.map(e => e.text);

  it('Next: overdue and due today first, then due tomorrow, then the rest in Daily\'s order', () => {
    expect(texts(printedTodoEntries(DAILY, {...options, from: 'next'}))).toEqual(['Call Lena', 'Book the venue', 'Order seeds', 'Plan the offsite']);
  });

  it('Due only: due today or earlier', () => {
    expect(texts(printedTodoEntries(DAILY, {...options, from: 'due'}))).toEqual(['Call Lena', 'Book the venue']);
  });

  it('Nothing: no todos', () => {
    expect(printedTodoEntries(DAILY, {...options, from: 'none'})).toEqual([]);
  });

  it('a todo written on this page is not printed on it; on another day\'s page it is', () => {
    expect(texts(printedTodoEntries(DAILY, {...options, from: 'next'}))).not.toContain('Water the lawn');
    expect(texts(printedTodoEntries(DAILY, {...options, from: 'next', pageSourceKey: 'Days/Days 2026@2026-12-16'}))).toContain('Water the lawn');
  });
});

describe('meetingBars (L9)', () => {
  const layout = computeLayout(DEFAULT_LAYOUT_VALUES);

  it('a bar runs from start to end; a meeting without an end gets an hour', () => {
    expect(meetingBars([{start: '09:00', end: '10:30'}], layout)).toEqual([{top: yOfTime(layout, '09:00'), bottom: yOfTime(layout, '10:30'), column: 0}]);
    expect(meetingBars([{start: '14:00', end: ''}], layout)[0].bottom).toBe(yOfTime(layout, '15:00'));
  });

  it('overlapping meetings stand beside each other; a later free column is used again', () => {
    const bars = meetingBars([
      {start: '09:00', end: '11:00'},
      {start: '10:00', end: '12:00'},
      {start: '11:30', end: '12:30'},
      {start: '13:00', end: '14:00'},
    ], layout);
    expect(bars.map(b => b.column)).toEqual([0, 1, 0, 0]);
  });

  it('orders by start, whatever the order given', () => {
    expect(meetingBars([{start: '10:00', end: '12:00'}, {start: '09:00', end: '11:00'}], layout).map(b => b.column)).toEqual([1, 0]);
  });

  it('draws a closed bar with its start tick, the title to its right, inside the slots', () => {
    const [bar] = meetingBars([{start: '09:00', end: '10:00'}], layout);
    const points = barPolygon(layout, bar);
    expect(points[0]).toEqual(points[points.length - 1]);
    expect(Math.min(...points.map(p => p.x))).toBeGreaterThanOrEqual(layout.slots.left);
    const title = barTitleRect(layout, bar, 30);
    expect(title.x).toBeGreaterThan(Math.max(...points.map(p => p.x)));
    expect(title.x + title.width).toBeLessThanOrEqual(layout.slots.right);
    expect(barStrip(layout).right).toBeLessThanOrEqual(title.x);
  });
});

describe('shortened', () => {
  it('cuts with "…"', () => {
    expect(shortened('Sync with Mieke about the garden', 9)).toBe('Sync wit…');
    expect(shortened('Standup', 9)).toBe('Standup');
  });
});
