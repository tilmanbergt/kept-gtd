import {dayFolderPath, dayPageOf, DEFAULT_DAY_PAGE, normaliseDayFolder} from '../../../src/domain/dayPage/dayPageSettings';
import {DEFAULT_SETTINGS} from '../../../src/domain/settings';
import {DEVICE_WIDE_KEYS, PROFILE_KEYS, SECRET_KEYS} from '../../../src/domain/profiles';

describe('day page settings', () => {
  it('defaults to Note/Days, replace on a dot, 5 printed todos, colour feedback on', () => {
    expect(DEFAULT_SETTINGS.dayPage).toEqual({folder: 'Note/Days', replaceMode: 'dot', printedTodos: 5, colourFeedback: true});
    expect(DEFAULT_SETTINGS.modules.dayPage).toBe(false);
    expect(dayPageOf({})).toEqual(DEFAULT_DAY_PAGE);
    expect(dayPageOf(null)).toEqual(DEFAULT_DAY_PAGE);
  });

  it('fills a partial or malformed map key by key', () => {
    expect(dayPageOf({dayPage: {replaceMode: 'onOpen'}})).toEqual({...DEFAULT_DAY_PAGE, replaceMode: 'onOpen'});
    expect(dayPageOf({dayPage: {replaceMode: 'later', printedTodos: 9, colourFeedback: 'no', folder: '../x'}})).toEqual(DEFAULT_DAY_PAGE);
    expect(dayPageOf({dayPage: {printedTodos: 0, colourFeedback: false, folder: 'Note/Planner/'}})).toEqual({
      ...DEFAULT_DAY_PAGE,
      printedTodos: 0,
      colourFeedback: false,
      folder: 'Note/Planner',
    });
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
