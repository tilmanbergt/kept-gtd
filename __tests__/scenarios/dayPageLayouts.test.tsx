import {PEN} from '../../src/domain/dayPage/ink';
import {computeLayout, DayLayoutValues, DEFAULT_LAYOUT_VALUES, LEGACY_V1} from '../../src/domain/dayPage/layout';
import {ensureTemplate} from '../../src/storage/dayPage/template';
import {device} from '../../test-helpers/fakeDevice/device';
import {openApp, reopenApp} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, loggedErrors, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxStroke, DAYS_NOTE, lastColourOf, rowStrokes, write} from '../../test-helpers/scenario/dayPagePen';

// Day page layouts: a page keeps the layout it was made with
// (docs/dev/history/technical-design-day-page-layouts.md §3.3, §5; L1, L5).
const DESIGN = 'technical-design-day-page-layouts.md';
const ON = {modules: {closeOut: true, dayPage: true}};
const TEMPLATES = '/storage/emulated/0/MyStyle/kept-gtd';

function data(): void {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
}

/** Today's page made with the template `template`, opened from it. */
async function onPageWithTemplate(template: string): Promise<void> {
  data();
  device().sdk.putNote(DAYS_NOTE, [{keywords: ['2026-12-15 day']}], template);
  await openApp({settings: ON, fromNote: DAYS_NOTE});
}

/** Today's page made with a layout of `values` (registered and drawn as + Page does). */
async function onPageWithLayout(values: DayLayoutValues): Promise<void> {
  const {path} = await ensureTemplate(values);
  await onPageWithTemplate(path);
}

scenario('A page made with an older layout is read with its own grid', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  const old = {...DEFAULT_LAYOUT_VALUES, firstHour: 6, lastHour: 21, linePx: 63, toolbar: 'top' as const};
  const grid = computeLayout(old);
  given('today\'s page was made with a layout of 6-21 and 7 mm lines', () => onPageWithLayout(old));
  let box = 0;
  when('I write "Call Lena" on its line 9 and draw the box there', async () => {
    await write(0, rowStrokes(9, ['Call', 'Lena'], grid));
    [box] = await write(0, [boxStroke(9, 0, grid)]);
  });
  then('the todo is filed and its box turns black', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena \[created:: 2026-12-15\]/)]);
    expect(lastColourOf(0, box)).toBe(PEN.black);
    expect(loggedErrors()).toEqual([]);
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
