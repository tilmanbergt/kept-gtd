import {
  copyLayout,
  dayFolderPath,
  dayPageOf,
  DEFAULT_DAY_PAGE,
  deleteLayout,
  layoutForDate,
  normaliseDayFolder,
  valuesOf,
  weekdayIndex,
} from '../../../src/domain/dayPage/dayPageSettings';
import {DEFAULT_LAYOUT_VALUES} from '../../../src/domain/dayPage/layout';
import {DEFAULT_SETTINGS} from '../../../src/domain/settings';
import {DEVICE_WIDE_KEYS, PROFILE_KEYS, SECRET_KEYS} from '../../../src/domain/profiles';

// The day page's settings and its layouts (docs/dev/history/technical-design-day-page-layouts.md §3.2).
const WORKDAY = {id: '1', name: 'Workday', printFrom: 'next' as const, ...DEFAULT_LAYOUT_VALUES};
const WEEKEND = {...WORKDAY, id: '2', name: 'Weekend', firstHour: 9, lastHour: 18, printFrom: 'due' as const};
const TWO = {...DEFAULT_DAY_PAGE, layouts: [WORKDAY, WEEKEND], weekdays: ['1', '1', '1', '1', '1', '2', '2'] as typeof DEFAULT_DAY_PAGE.weekdays, nextLayoutId: 3};

describe('day page settings', () => {
  it('defaults to Note/Days, replace on a dot, colour feedback on, one Workday layout for every day', () => {
    expect(DEFAULT_SETTINGS.dayPage).toEqual({
      folder: 'Note/Days',
      replaceMode: 'dot',
      colourFeedback: true,
      layouts: [WORKDAY],
      weekdays: ['1', '1', '1', '1', '1', '1', '1'],
      nextLayoutId: 2,
    });
    expect(WORKDAY).toMatchObject({firstHour: 7, lastHour: 20, linePx: 72, printedTodos: 5, todoFont: 30, meetingFont: 30, toolbar: 'left'});
    expect(DEFAULT_SETTINGS.modules.dayPage).toBe(false);
    expect(dayPageOf({})).toEqual(DEFAULT_DAY_PAGE);
    expect(dayPageOf(null)).toEqual(DEFAULT_DAY_PAGE);
  });

  it('fills a partial or malformed map key by key', () => {
    expect(dayPageOf({dayPage: {replaceMode: 'onOpen'}})).toEqual({...DEFAULT_DAY_PAGE, replaceMode: 'onOpen'});
    expect(dayPageOf({dayPage: {replaceMode: 'later', colourFeedback: 'no', folder: '../x', layouts: 'x', weekdays: 3}})).toEqual(DEFAULT_DAY_PAGE);
    expect(dayPageOf({dayPage: {colourFeedback: false, folder: 'Note/Planner/'}})).toEqual({...DEFAULT_DAY_PAGE, colourFeedback: false, folder: 'Note/Planner'});
  });

  it('migrates the printed todos chosen before layouts into the first layout, and keeps the key', () => {
    const read = dayPageOf({dayPage: {folder: 'Note/Days', replaceMode: 'dot', printedTodos: 3, colourFeedback: true}});
    expect(read.layouts).toEqual([{...WORKDAY, printedTodos: 3}]);
    expect(read.printedTodos).toBe(3);
    // Once layouts are stored, the old key is ignored.
    expect(dayPageOf({dayPage: {printedTodos: 0, layouts: [WORKDAY]}}).layouts[0].printedTodos).toBe(5);
    // Out of its old range: the default.
    expect(dayPageOf({dayPage: {printedTodos: 9}}).layouts[0].printedTodos).toBe(5);
  });

  it('reads stored layouts, keeps their values in range and drops ones without an id', () => {
    const read = dayPageOf({dayPage: {layouts: [{...WEEKEND, linePx: 300, printFrom: 'all'}, {name: 'No id'}, WEEKEND], weekdays: ['2', '9']}});
    expect(read.layouts).toEqual([{...WEEKEND, linePx: 90, printFrom: 'next'}]);
    // An unknown weekday id falls back to the first layout.
    expect(read.weekdays).toEqual(['2', '2', '2', '2', '2', '2', '2']);
    expect(read.nextLayoutId).toBe(3);
  });

  it('gives each date its weekday\'s layout (L1)', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0);
    expect(weekdayIndex('2026-12-20')).toBe(6);
    expect(layoutForDate(TWO, '2026-12-18').name).toBe('Workday');
    expect(layoutForDate(TWO, '2026-12-19').name).toBe('Weekend');
    expect(valuesOf(WEEKEND)).toEqual({...DEFAULT_LAYOUT_VALUES, firstHour: 9, lastHour: 18});
  });

  it('copies a layout with a new id and "Copy of", for no weekday', () => {
    const {dayPage, id} = copyLayout(TWO, '2');
    expect(id).toBe('3');
    expect(dayPage.layouts[2]).toEqual({...WEEKEND, id: '3', name: 'Copy of Weekend'});
    expect(dayPage.weekdays).toEqual(TWO.weekdays);
    expect(dayPage.nextLayoutId).toBe(4);
  });

  it('deletes a layout, its weekdays going to the first remaining; never the last one', () => {
    expect(deleteLayout(TWO, '2')).toEqual({...TWO, layouts: [WORKDAY], weekdays: ['1', '1', '1', '1', '1', '1', '1']});
    expect(deleteLayout(TWO, '1')?.weekdays).toEqual(['2', '2', '2', '2', '2', '2', '2']);
    expect(deleteLayout(DEFAULT_DAY_PAGE, '1')).toBeNull();
    expect(deleteLayout(TWO, '7')).toBeNull();
  });

  it('keeps the folder inside Note', () => {
    expect(normaliseDayFolder(' Note//Days/ ')).toBe('Note/Days');
    expect(normaliseDayFolder('Note')).toBeNull();
    expect(normaliseDayFolder('Document/Days')).toBeNull();
    expect(normaliseDayFolder('Note/../Document')).toBeNull();
    expect(dayFolderPath(DEFAULT_DAY_PAGE, '/storage/emulated/0/')).toBe('/storage/emulated/0/Note/Days');
  });

  it('switches with a profile', () => {
    expect(PROFILE_KEYS).toContain('dayPage');
    expect(DEVICE_WIDE_KEYS).not.toContain('dayPage');
    expect(SECRET_KEYS).not.toContain('dayPage');
  });
});
