import {PEN} from '../../src/domain/dayPage/ink';
import {computeLayout, DayLayoutValues, layoutCode, LEGACY_V1, yOfTime} from '../../src/domain/dayPage/layout';
import {DayLayoutDef, DayPageSettings, DEFAULT_DAY_PAGE, valuesOf} from '../../src/domain/dayPage/dayPageSettings';
import {ContextDef} from '../../src/domain/contexts';
import {device} from '../../test-helpers/fakeDevice/device';
import {PRIVATE_DIR} from '../../test-helpers/fakeDevice/fakeFs';
import {openApp, reopenApp, storeSettings, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {areaFile, dataFile, INBOX_FILE, loggedErrors, pageTexts, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {
  barEndDot,
  boxStroke,
  DAYS_NOTE,
  editRowBox,
  gutterDot,
  gutterStroke,
  lastColourOf,
  meetingOnPage,
  rowBox,
  rowStrokes,
  slotStrokes,
  write,
} from '../../test-helpers/scenario/dayPagePen';

// Day page layouts: per-weekday layouts, a page keeps the layout it was made with, what is printed
// (docs/dev/history/technical-design-day-page-layouts.md §3, §5; L1, L5, L9-L14).
const DESIGN = 'technical-design-day-page-layouts.md';
const TEMPLATES = '/storage/emulated/0/MyStyle/kept-gtd';
const WORKDAY: DayLayoutDef = {...DEFAULT_DAY_PAGE.layouts[0]};
const WEEKEND: DayLayoutDef = {...WORKDAY, id: '2', name: 'Weekend', firstHour: 9, lastHour: 18, linePx: 81, printedTodos: 3, toolbar: 'right'};
const TWO: DayPageSettings = {...DEFAULT_DAY_PAGE, layouts: [WORKDAY, WEEKEND], weekdays: ['1', '1', '1', '1', '1', '2', '2'], nextLayoutId: 3};
const on = (dayPage: Partial<DayPageSettings> = {}, more: object = {}) => ({modules: {closeOut: true, dayPage: true}, dayPage: {...DEFAULT_DAY_PAGE, ...dayPage}, ...more});

function data(at = new Date(2026, 11, 15, 9, 0)): void {
  fixedClock(at);
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
}

/** Today's page made with the template `template`, opened from it. */
async function onPageWithTemplate(template: string): Promise<void> {
  data();
  device().sdk.putNote(DAYS_NOTE, [{keywords: ['2026-12-15 day']}], template);
  await openApp({settings: on(), fromNote: DAYS_NOTE});
}

/** The template a page of the day note was made with. */
function templateOf(page: number): string | undefined {
  const note = device().sdk.note(DAYS_NOTE);
  return note?.pages[page]?.template ?? (page === 0 ? note?.template : undefined);
}

/** The registry's values for `code`, as stored in the plugin's private data. */
function registered(code: string): DayLayoutValues | undefined {
  const text = device().fs.get(`${PRIVATE_DIR}/data/day-page/layouts.json`);
  return text ? (JSON.parse(text) as {layouts: Record<string, DayLayoutValues>}).layouts[code] : undefined;
}

scenario('+ Page on a Saturday makes the page with the Weekend layout', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  given('Workday is for Monday to Friday and Weekend for Saturday and Sunday; it is Saturday', () => data(new Date(2026, 11, 19, 9, 0)));
  when('I tap "+ Page" on Daily', async () => {
    await openApp({settings: on(TWO)});
    await tap('+ Page');
  });
  then('the page has Weekend\'s template, and the registry holds its values', () => {
    const code = layoutCode(valuesOf(WEEKEND));
    expect(templateOf(0)).toBe(`${TEMPLATES}/day-page-${code}.png`);
    expect(registered(code)).toEqual(valuesOf(WEEKEND));
    expect(device().pdf.templates.map(t => t.outPath)).toEqual([`${TEMPLATES}/day-page-${code}.png`]);
  });
});

scenario('A page keeps its layout after the layout changed', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  const before = computeLayout(valuesOf(WORKDAY));
  given('today\'s page was made with Workday (8 mm lines)', async () => {
    data();
    await openApp({settings: on()});
    await tap('+ Page');
  });
  and('then Workday\'s lines were changed to 7 mm', async () => {
    await storeSettings(on({layouts: [{...WORKDAY, linePx: 63}]}));
    await reopenApp({fromNote: DAYS_NOTE});
  });
  let box = 0;
  when('I write "Call Lena" on the old page\'s line 12 and box it', async () => {
    await write(0, rowStrokes(12, ['Call', 'Lena'], before));
    [box] = await write(0, [boxStroke(12, 0, before)]);
  });
  then('the row is read with the page\'s own grid: filed, box black', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena \[created:: 2026-12-15\]/)]);
    expect(lastColourOf(0, box)).toBe(PEN.black);
    expect(loggedErrors()).toEqual([]);
  });
  and('the page kept its template', () => {
    expect(templateOf(0)).toBe(`${TEMPLATES}/day-page-${layoutCode(valuesOf(WORKDAY))}.png`);
  });
});

scenario('A page made before layouts (day-page-a5x-v1.png) still captures', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  const legacy = computeLayout(LEGACY_V1);
  given('today\'s page was made with the first day template', () => onPageWithTemplate(`${TEMPLATES}/day-page-a5x-v1.png`));
  let box = 0;
  when('I write "Buy bulbs" on line 13 and draw its box', async () => {
    await write(0, rowStrokes(13, ['Buy', 'bulbs'], legacy));
    [box] = await write(0, [boxStroke(13, 0, legacy)]);
  });
  then('the todo is filed and its box turns black', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Buy bulbs \[created:: 2026-12-15\]/)]);
    expect(lastColourOf(0, box)).toBe(PEN.black);
  });
});

scenario('A page with a day keyword but another template is not read', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  given('a page of the day note carries today\'s keyword but a plain template', () => onPageWithTemplate('style_white'));
  when('I write a row and draw a box', async () => {
    await write(0, rowStrokes(2, ['Call', 'Lena'], computeLayout(LEGACY_V1)));
    await write(0, [boxStroke(2, 0, computeLayout(LEGACY_V1))]);
  });
  then('nothing is filed and no stroke changes colour', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    expect(device().sdk.modifications).toEqual([]);
  });
  and('Kept opens again without an error', async () => {
    await reopenApp({fromNote: DAYS_NOTE});
    expect(loggedErrors()).toEqual([]);
  });
});

const WORK: ContextDef = {id: 'c1', name: 'Work', shows: [{kind: 'item', itemKind: 'area', name: 'Team'}], hides: [], outsideMeetings: 'dim'};

/** Garden and Team with Next todos, some due; a meeting today. */
function twoAreas(): void {
  data();
  putFile(
    areaFile('Garden'),
    dataFile('area', {Scope: [], Tasks: ['- [ ] Buy bulbs #next', '- [ ] Water the lawn [due:: 2026-12-15]'], Meetings: ['- 2026-12-15 10:00-11:00 Planting plan']}, ['dailyFocus: true', 'abbrev: GA']),
  );
  putFile(
    areaFile('Team'),
    dataFile('area', {Scope: [], Tasks: ['- [ ] Prepare offer #next', '- [ ] Send the report [due:: 2026-12-16]', '- [ ] Book the venue [due:: 2026-12-10]'], Meetings: []}, ['dailyFocus: true', 'abbrev: TE']),
  );
}

/** The printed todos' text box on today's page, line by line. */
function printedTodos(): string[] {
  const box = device().sdk.pageElements(DAYS_NOTE, 0).find(el => el.userData === 'kept:day:print:todos:2026-12-15');
  return (box?.textBox?.textContentFull ?? '').split('\n').filter(Boolean);
}

scenario('With a context chosen on Daily, the page prints only its todos; Due only prints the due ones, overdue first', {feature: 'Day page', design: DESIGN, help: 'day-page.md#printed-todos'}, () => {
  given('Garden and Team have Next and due todos, and "Work" (Team) is chosen on Daily', twoAreas);
  when('I start today\'s page', async () => {
    await openApp({settings: on({}, {contexts: [WORK], activeContextId: 'c1'})});
    await tap('+ Page');
  });
  then('only Team\'s todos are printed: due ones first, then the rest', () => {
    expect(printedTodos()).toEqual(['☐ Book the venue', '☐ Send the report', '☐ Prepare offer']);
  });
  when('the layout prints "Due only" and Kept opens over the page', async () => {
    await storeSettings(on({layouts: [{...WORKDAY, printFrom: 'due'}]}, {contexts: [WORK], activeContextId: 'c1'}));
    await reopenApp({fromNote: DAYS_NOTE});
  });
  then('only what is due today or earlier is printed', () => {
    expect(printedTodos()).toEqual(['☐ Book the venue']);
  });
  when('no context is chosen', async () => {
    await storeSettings(on({layouts: [{...WORKDAY, printFrom: 'due'}]}));
    await reopenApp({fromNote: DAYS_NOTE});
  });
  then('every due todo is printed, overdue first', () => {
    expect(printedTodos()).toEqual(['☐ Water the lawn', '☐ Book the venue']);
  });
});

scenario('A todo written on today\'s page is not printed on it', {feature: 'Day page', design: DESIGN, help: 'day-page.md#printed-todos'}, () => {
  given('today\'s page is open; Garden has "Buy bulbs" as a Next todo', async () => {
    twoAreas();
    await openApp({settings: on()});
    await tap('+ Page');
    await reopenApp({fromNote: DAYS_NOTE});
  });
  when('I write "Call Lena #GA #next" on the page, box it, and Kept opens over the page again', async () => {
    await write(0, rowStrokes(4, ['Call', 'Lena', '#GA', '#next']));
    await write(0, [boxStroke(4)]);
    await reopenApp({fromNote: DAYS_NOTE});
  });
  then('Garden has the todo, and the page prints the others but not it', () => {
    expect(sectionLines(areaFile('Garden'), 'Tasks').some(l => l.startsWith('- [ ] Call Lena #next'))).toBe(true);
    expect(printedTodos()).toContain('☐ Buy bulbs');
    expect(printedTodos().some(l => l.includes('Call Lena'))).toBe(false);
  });
});

scenario('A meeting written in the gutter becomes a bar like a printed one; a dot at the bar\'s end takes an edited title', {feature: 'Day page', design: DESIGN, help: 'day-page.md#meetings-as-bars'}, () => {
  given('today\'s page is open', async () => {
    data();
    await openApp({settings: on()});
    await tap('+ Page');
    await reopenApp({fromNote: DAYS_NOTE});
  });
  let ink: number[] = [];
  let line = 0;
  when('I write "Sync Mieke" at 14:00, draw a gutter line to 15:30 and a dot at its end', async () => {
    ink = await write(0, slotStrokes('14:00', ['Sync', 'Mieke']));
    [line] = await write(0, [gutterStroke('14:00', '15:30')]);
    await write(0, [gutterDot('15:30')]);
  });
  then('the gutter line and the title ink are gone; a bar and the title stand at 14:00', () => {
    const elements = device().sdk.pageElements(DAYS_NOTE, 0);
    expect(elements.filter(el => el.type === 0)).toEqual([]);
    expect(ink.length + line).toBeGreaterThan(0);
    expect(meetingOnPage(DAYS_NOTE, 0, 'Sync Mieke')).toEqual({top: yOfTime(computeLayout(valuesOf(WORKDAY)), '14:00') + 2, bar: true});
    expect(rowBox(0, '2026-12-15-s14:00')?.textBox?.textContentFull).toBe('Sync Mieke');
  });
  when('I change the title to "Sync Mieke garden" and put a dot at the bar\'s lower end', async () => {
    editRowBox(0, '2026-12-15-s14:00', 'Sync Mieke garden');
    await write(0, [barEndDot('15:30')]);
  });
  then('the meeting takes the new title', () => {
    expect(sectionLines(INBOX_FILE, 'Meetings')).toEqual(['- 2026-12-15 14:00-15:30 Sync Mieke garden']);
    expect(pageTexts(DAYS_NOTE, 0)).toContain('Sync Mieke garden');
    expect(loggedErrors()).toEqual([]);
  });
});
