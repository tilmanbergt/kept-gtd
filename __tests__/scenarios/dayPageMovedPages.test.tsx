import {device} from '../../test-helpers/fakeDevice/device';
import {openApp, reopenApp, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {
  boxStroke,
  DAYS_NOTE,
  drain,
  erase,
  gutterDot,
  gutterStroke,
  insertDayPageAt,
  rowBox,
  rowStrokes,
  slotStrokes,
  write,
} from '../../test-helpers/scenario/dayPagePen';

// Rows stay with their day and their ink when pages move, strokes are erased or items renamed
// (docs/dev/history/technical-design-day-page.md §4, §5; R2, R9a, R10b).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};

async function onTodaysPage(settings: object = ON): Promise<void> {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  await openApp({settings});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
}

scenario('After an earlier day\'s page was put in front, a row on it is filed with that day', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  given('today\'s page was the first page, and a page for 14 Dec went in front of it', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(1, ['Water', 'plants']));
    await write(0, [boxStroke(1)]);
    insertDayPageAt(0, '2026-12-14');
  });
  when('I write a row on the first page (14 Dec now) and box it', async () => {
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
  });
  then('its source is 14 Dec, not today', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks').find(l => l.includes('Call Lena'))).toContain('[source:: Days/Days 2026@2026-12-14]');
  });
});

scenario('A pending replacement lands on its day\'s page after the pages moved', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a filed row waits to be replaced when Kept opens, and a page for 14 Dec went in front of it', async () => {
    await onTodaysPage({...ON, dayPage: {folder: 'Note/Days', replaceMode: 'onOpen', printedTodos: 5, colourFeedback: true}});
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    insertDayPageAt(0, '2026-12-14');
  });
  when('I open Kept from the day note', async () => {
    await reopenApp({fromNote: DAYS_NOTE});
    await drain();
  });
  then('the text box is on today\'s page (now the second), the first page is untouched', () => {
    expect(rowBox(1, '2026-12-15-l2')?.textBox?.textContentFull).toBe('☐ Call Lena');
    expect(device().sdk.pageElements(DAYS_NOTE, 0)).toEqual([]);
  });
});

scenario('An erased word is not read again when the row is boxed again', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  let nums: number[] = [];
  given('"Call Lena" was filed', async () => {
    await onTodaysPage();
    nums = await write(0, rowStrokes(3, ['Call', 'Lena']));
    await write(0, [boxStroke(3)]);
  });
  when('I erase "Lena" and the box, write "Mia" after it and box the row again', async () => {
    erase(0, [nums[1], nums[1] + 1]);
    await write(0, rowStrokes(3, ['Call', '', 'Mia']).slice(2));
    await write(0, [boxStroke(3, 8)]);
  });
  then('the one todo reads "Call Mia"', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Mia \[/)]);
  });
});

scenario('A todo renamed in Kept is updated, not doubled, when its row is boxed again', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('"Call Lena" was filed and renamed in Kept to "Ring Lena"', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(3, ['Call', 'Lena']));
    await write(0, [boxStroke(3)]);
    const line = sectionLines(INBOX_FILE, 'Tasks')[0];
    putFile(INBOX_FILE, dataFile('inbox', {Tasks: [line.replace('Call Lena', 'Ring Lena')], Meetings: []}));
  });
  when('I add "today" on the page and box the row again', async () => {
    device().sdk.pen.recognitionOverride = 'Call Lena today';
    await write(0, [boxStroke(3)]);
  });
  then('there is still one todo, with the row\'s new text', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena today \[/)]);
  });
});

scenario('A dot in the gutter replaces a meeting only at the lower end of its line', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('"Sync Mieke" was filed from 14:00 to 15:30', async () => {
    await onTodaysPage();
    await write(0, slotStrokes('14:00', ['Sync', 'Mieke']));
    await write(0, [gutterStroke('14:00', '15:30')]);
  });
  when('I put a dot in the gutter at 14:45', () => write(0, [gutterDot('14:45')]));
  then('nothing is replaced', () => expect(rowBox(0, '2026-12-15-s14:00')).toBeUndefined());
  when('I put a dot at the line\'s lower end', () => write(0, [gutterDot('15:30')]));
  then('the meeting is a bar with its title, as a printed one', () => {
    expect(rowBox(0, '2026-12-15-s14:00')?.textBox?.textContentFull).toBe('Sync Mieke');
    expect(device().sdk.pageElements(DAYS_NOTE, 0).some(el => el.userData === 'kept:day:rowbar:2026-12-15-s14:00')).toBe(true);
  });
});
