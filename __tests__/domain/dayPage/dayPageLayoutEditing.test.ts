// docs/dev/history/technical-design-day-page-layouts.md §3.5: the steppers, the layouts list's
// summary, weekday chips, a new layout, the Save check, and the preview's overlay.
import {DEFAULT_DAY_PAGE, DayLayoutDef, DayPageSettings} from '../../../src/domain/dayPage/dayPageSettings';
import {computeLayout, LINE_PX_RANGE} from '../../../src/domain/dayPage/layout';
import {
  assignWeekday,
  daysText,
  firstLayoutProblem,
  layoutSummary,
  lineMm,
  newLayout,
  stepLayout,
  stepperHint,
  stepperValue,
} from '../../../src/domain/dayPage/layoutEditing';
import {headerRects, previewOverlay, printedRect} from '../../../src/domain/dayPage/printed';

const WORKDAY: DayLayoutDef = DEFAULT_DAY_PAGE.layouts[0];

describe('steppers', () => {
  it('step hours by one within 0-23', () => {
    expect(stepLayout(WORKDAY, 'firstHour', -1).firstHour).toBe(6);
    expect(stepLayout({...WORKDAY, lastHour: 23}, 'lastHour', 1).lastHour).toBe(23);
    expect(stepLayout({...WORKDAY, firstHour: 0}, 'firstHour', -1).firstHour).toBe(0);
  });
  it('step the line height by half a millimetre, within 6-10 mm', () => {
    expect(stepLayout(WORKDAY, 'linePx', 1).linePx).toBe(77);
    expect(stepLayout(WORKDAY, 'linePx', -1).linePx).toBe(68);
    expect(stepLayout({...WORKDAY, linePx: LINE_PX_RANGE.max}, 'linePx', 1).linePx).toBe(LINE_PX_RANGE.max);
    expect(stepLayout({...WORKDAY, linePx: LINE_PX_RANGE.min}, 'linePx', -1).linePx).toBe(LINE_PX_RANGE.min);
    expect(lineMm(72)).toBe('8');
    expect(lineMm(77)).toBe('8.5');
  });
  it('step printed todos 0-10 and fonts 20-40 by two', () => {
    expect(stepLayout({...WORKDAY, printedTodos: 10}, 'printedTodos', 1).printedTodos).toBe(10);
    expect(stepLayout({...WORKDAY, printedTodos: 0}, 'printedTodos', -1).printedTodos).toBe(0);
    expect(stepLayout(WORKDAY, 'todoFont', 1).todoFont).toBe(32);
    expect(stepLayout({...WORKDAY, meetingFont: 20}, 'meetingFont', -1).meetingFont).toBe(20);
  });
  it('show values and hints', () => {
    expect(stepperValue(WORKDAY, 'firstHour')).toBe('7:00');
    expect(stepperValue(WORKDAY, 'linePx')).toBe('8');
    expect(stepperHint(WORKDAY, 'lastHour')).toBe('14 hours');
    expect(stepperHint(WORKDAY, 'linePx')).toBe(`${computeLayout(WORKDAY).lineCount} lines`);
    expect(stepperHint({...WORKDAY, firstHour: 21}, 'linePx')).toBeNull();
    expect(stepperHint(WORKDAY, 'todoFont')).toBeNull();
  });
});

describe('the list and the weekday chips', () => {
  const TWO: DayPageSettings = {...DEFAULT_DAY_PAGE, layouts: [WORKDAY, {...WORKDAY, id: '2', name: 'Weekend'}], weekdays: ['1', '1', '1', '1', '1', '2', '2'], nextLayoutId: 3};
  it('names the days in runs', () => {
    expect(daysText(TWO.weekdays, '1')).toBe('Mo-Fr');
    expect(daysText(TWO.weekdays, '2')).toBe('Sa, Su');
    expect(daysText(DEFAULT_DAY_PAGE.weekdays, '1')).toBe('every day');
    expect(daysText(TWO.weekdays, '9')).toBe('no day');
    expect(daysText(['1', '2', '1', '1', '1', '2', '1'], '1')).toBe('Mo, We-Fr, Su');
    expect(layoutSummary(WORKDAY, TWO.weekdays)).toBe('Mo-Fr · 7-21 h · 8 mm lines · 5 printed');
  });
  it('a chip moves its day to the selected layout', () => {
    expect(assignWeekday(TWO, 5, '1').weekdays).toEqual(['1', '1', '1', '1', '1', '1', '2']);
    expect(assignWeekday(TWO, 5, '2')).toBe(TWO);
  });
  it('+ New layout adds the defaults under the next id, without days', () => {
    const {dayPage, id} = newLayout(TWO);
    expect(id).toBe('3');
    expect(dayPage.layouts[2]).toMatchObject({id: '3', name: 'Layout 3', printFrom: 'next', linePx: 72});
    expect(dayPage.weekdays).toEqual(TWO.weekdays);
    expect(dayPage.nextLayoutId).toBe(4);
  });
  it('Save names the first layout that cannot make a page', () => {
    expect(firstLayoutProblem(TWO)).toBeNull();
    const bad = {...TWO, layouts: [WORKDAY, {...WORKDAY, id: '2', name: 'Long', firstHour: 4, lastHour: 23, toolbar: 'top' as const}]};
    expect(firstLayoutProblem(bad)).toEqual({id: '2', name: 'Long', problem: 'Less than 2 mm per quarter hour: show fewer hours.'});
  });
});

describe('the preview overlay', () => {
  const layout = computeLayout(WORKDAY);
  const content = {
    date: '2026-12-15',
    refreshedAt: new Date(2026, 11, 15, 9, 5),
    meetings: [
      {start: '10:00', end: '11:00', title: 'Team'},
      {start: '10:30', end: '11:30', title: 'Overlapping meeting with a very long title that will not fit'},
    ],
    todos: ['One', 'Two'],
  };
  const overlay = previewOverlay(layout, content);
  it('prints the header, the bars with titles and the todos in black where the page has them', () => {
    expect(overlay.texts.every(t => t.grey === 0)).toBe(true);
    expect(overlay.texts[0]).toMatchObject({text: 'Tue 15 Dec 2026', bold: true, x: headerRects(layout).date.x});
    expect(overlay.texts.map(t => t.text)).toEqual(expect.arrayContaining(['Week 51', 'Refreshed 9:05', 'Team', '☐ One', '☐ Two']));
    expect(overlay.texts.find(t => t.text === '☐ One')!.x).toBe(printedRect(layout).x);
    expect(overlay.texts.find(t => t.text.startsWith('Overlapping'))!.text.endsWith('…')).toBe(true);
  });
  it('draws each bar in its column', () => {
    const bars = overlay.lines.filter(l => l.x1 === l.x2);
    expect(bars).toHaveLength(2);
    expect(bars[1].x1).toBeGreaterThan(bars[0].x1);
    expect(overlay.lines.every(l => l.grey === 0)).toBe(true);
  });
});
