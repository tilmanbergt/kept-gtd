import {act} from '@testing-library/react-native';
import {DayLayoutDef, DayPageSettings, DEFAULT_DAY_PAGE, valuesOf} from '../../src/domain/dayPage/dayPageSettings';
import {layoutCode} from '../../src/domain/dayPage/layout';
import {device} from '../../test-helpers/fakeDevice/device';
import {PRIVATE_DIR} from '../../test-helpers/fakeDevice/fakeFs';
import {expectNotShows, expectShows, openApp, settle, storedSettings, tap, tapTab, type} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, putFile} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {DAYS_NOTE} from '../../test-helpers/scenario/dayPagePen';

// Settings → Note setups → Day page and the template cleanup
// (docs/dev/history/technical-design-day-page-layouts.md §3.5, §3.6, §5 items 7 and 8; L1-L3, L16, L17).
const DESIGN = 'technical-design-day-page-layouts.md';
const TEMPLATES = '/storage/emulated/0/MyStyle/kept-gtd';
const WORKDAY: DayLayoutDef = {...DEFAULT_DAY_PAGE.layouts[0]};
const on = (dayPage: Partial<DayPageSettings> = {}) => ({modules: {closeOut: true, dayPage: true}, dayPage: {...DEFAULT_DAY_PAGE, ...dayPage}});

function data(): void {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
}

async function openNoteSetups(): Promise<void> {
  await tapTab('Settings');
  await tap('Note setups');
}

async function openDayPageSettings(): Promise<void> {
  await openNoteSetups();
  await tap('Day page ›');
}

/** Lets the preview's 400 ms wait pass and its picture be drawn. */
async function previewDrawn(): Promise<void> {
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 450));
  });
  await settle();
}

scenario('Note setups shows "Day page ›" only while the Day page is on', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('the Day page is off', () => data());
  when('I open Settings → Note setups', async () => {
    await openApp({settings: {modules: {closeOut: true, dayPage: false}}});
    await openNoteSetups();
  });
  then('there is no Day page row', () => expectNotShows('Day page ›'));
});

scenario('Day page settings: Save stores the draft, Cancel drops it', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('the Day page is on with the Workday layout', async () => {
    data();
    await openApp({settings: on()});
  });
  when('I open Note setups → Day page', openDayPageSettings);
  then('the layout, its values and the preview show', async () => {
    expectShows('Workday');
    expectShows('Todo line height');
    expectShows('14 hours');
    await previewDrawn();
    expect(device().pdf.templates.map(t => t.outPath)).toContainEqual(`${PRIVATE_DIR}/tmp/day-preview-${layoutCode(valuesOf(WORKDAY))}.png`);
  });
  when('I raise the line height and the printed todos, then Cancel', async () => {
    await tap('+', 2);
    await tap('+', 3);
    expectShows('8.5 mm');
    await tap('Cancel');
  });
  then('nothing is stored', async () => {
    expect((await storedSettings()).dayPage.layouts[0]).toEqual(WORKDAY);
  });
  when('I copy Workday, give the copy Saturday and Sunday, choose "Due only" and Save', async () => {
    await tap('Day page ›');
    await tap('Copy');
    expectShows('Copy of Workday');
    await tap('Sa');
    await tap('Su');
    await tap('☐ Due only');
    await tap('Save');
  });
  then('both layouts are stored, the copy for the weekend', async () => {
    const {dayPage} = await storedSettings();
    expect(dayPage.layouts.map(l => l.name)).toEqual(['Workday', 'Copy of Workday']);
    expect(dayPage.layouts[1]).toMatchObject({id: '2', printFrom: 'due'});
    expect(dayPage.weekdays).toEqual(['1', '1', '1', '1', '1', '2', '2']);
    expect(dayPage.nextLayoutId).toBe(3);
  });
});

scenario('Day page settings: the last layout can\'t be deleted, a page that doesn\'t fit isn\'t saved', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('Note setups → Day page is open with one layout', async () => {
    data();
    await openApp({settings: on()});
    await openDayPageSettings();
  });
  when('I tap Delete layout…', () => tap('Delete layout…'));
  then('it is refused with the reason', () => expectShows("The last layout can't be deleted: every day page needs one."));
  when('I set the hours to 4-23 with the toolbar on top and Save', async () => {
    for (let i = 0; i < 3; i++) await tap('−', 0);
    for (let i = 0; i < 3; i++) await tap('+', 1);
    await tap('☐ Top');
    await tap('Save');
  });
  then('the reason shows and nothing is stored', async () => {
    expectShows('Workday: Less than 2 mm per quarter hour: show fewer hours. Not saved.');
    expect((await storedSettings()).dayPage.layouts[0]).toEqual(WORKDAY);
  });
  and('the folder moves to "For all day pages", where a folder outside Note is refused', async () => {
    await tap('Cancel');
    await tap('Day page ›');
    await tap('For all day pages');
    await type('Note/Days', 'Document/Days');
    await tap('Save');
    expectShows('The folder must be inside Note, like Note/Days.');
    expect((await storedSettings()).dayPage.folder).toBe('Note/Days');
  });
});

scenario('Remove unused… deletes only the templates no recent page and no layout uses', {feature: 'Day page', design: DESIGN, help: 'day-page.md#unused-templates'}, () => {
  const current = `${TEMPLATES}/day-page-${layoutCode(valuesOf(WORKDAY))}.png`;
  const recent = `${TEMPLATES}/day-page-a5x-11111111.png`;
  const old = `${TEMPLATES}/day-page-a5x-22222222.png`;
  given('three day templates: the current layout\'s, one a page of last week uses, one only a page of October uses', () => {
    data();
    for (const path of [current, recent, old]) device().fs.put(path, 'PNG-fake');
    device().fs.put(`${TEMPLATES}/my-own.png`, 'PNG-fake');
    device().sdk.putNote(DAYS_NOTE, [
      {keywords: ['2026-10-01 day'], template: old},
      {keywords: ['2026-12-10 day'], template: recent},
    ]);
  });
  when('I open Note setups → Day page → For all day pages', async () => {
    await openApp({settings: on()});
    await openDayPageSettings();
    await tap('For all day pages');
  });
  then('the templates line counts 2 in use and 1 unused', () => expectShows('Templates: 2 in use · 1 unused'));
  when('I tap Remove unused… and confirm', async () => {
    await tap('Remove unused…');
    expectShows('Delete 1 unused day template from MyStyle/kept-gtd?');
    await tap('Delete');
  });
  then('only the unused template is gone; the others, my own picture and the Days note stay', () => {
    expect(device().fs.exists(old)).toBe(false);
    expect(device().fs.exists(current)).toBe(true);
    expect(device().fs.exists(recent)).toBe(true);
    expect(device().fs.exists(`${TEMPLATES}/my-own.png`)).toBe(true);
    expect(device().fs.exists(DAYS_NOTE)).toBe(true);
    expectShows('Deleted 1 unused day template.');
    expectShows('Templates: 2 in use · 0 unused');
  });
});

scenario("Remove Kept's data lists the day templates and capture record", {feature: 'Day page', design: DESIGN, help: 'settings.md#remove-kepts-data'}, () => {
  given('a day template and the capture record exist', () => {
    data();
    device().fs.put(`${TEMPLATES}/day-page-a5x-11111111.png`, 'PNG-fake');
    device().fs.put(`${PRIVATE_DIR}/data/day-page/record-2026.json`, '{}');
    device().sdk.putNote(DAYS_NOTE, [{keywords: ['2026-12-15 day']}]);
  });
  when("I open Settings → Data → Remove Kept's data…", async () => {
    await openApp({settings: on()});
    await tapTab('Settings');
    await tap('Data');
    await tap("Remove Kept's data…");
  });
  then('the kind is listed and checked, with its two files', () => expectShows('☑ Day page templates and capture record · 2 files'));
  when('I remove only it', async () => {
    for (const label of ['☑ Settings · 1 entry']) await tap(label);
    await tap('Remove…');
    await tap('Remove');
  });
  then('the template and the record are gone; the Days note stays', () => {
    expect(device().fs.exists(`${TEMPLATES}/day-page-a5x-11111111.png`)).toBe(false);
    expect(device().fs.exists(`${PRIVATE_DIR}/data/day-page/record-2026.json`)).toBe(false);
    expect(device().fs.exists(DAYS_NOTE)).toBe(true);
    expectShows('Day page templates and capture record: removed');
  });
});
