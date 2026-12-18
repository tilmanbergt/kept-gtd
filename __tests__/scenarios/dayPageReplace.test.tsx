import {device} from '../../test-helpers/fakeDevice/device';
import {openApp, reopenApp, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {areaFile, dataFile, INBOX_FILE, loggedErrors, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxDot, boxStroke, DAYS_NOTE, editRowBox, rowBox, rowStrokes, write} from '../../test-helpers/scenario/dayPagePen';

// Replacing a row's handwriting with Kept's text box (docs/dev/history/technical-design-day-page.md §5.1, §9; R9, R9a, R17).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};
const ROW = '2026-12-15-l2';

function data(): void {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  putFile(areaFile('Garden'), dataFile('area', {Scope: [], Tasks: [], Meetings: []}, ['abbrev: GA']));
}

async function onTodaysPage(settings: object = ON): Promise<void> {
  data();
  await openApp({settings});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
}

/** "Call Lena" on line 2, filed; returns the numbers of its ink and its box. */
async function filedRow(): Promise<number[]> {
  const ink = await write(0, rowStrokes(2, ['Call', 'Lena']));
  const box = await write(0, [boxStroke(2)]);
  return [...ink, ...box];
}

const strokesLeft = () => device().sdk.pageElements(DAYS_NOTE, 0).filter(el => el.type === 0 && !el.userData).length;

scenario('A dot in a black box replaces the handwriting and the box with a typed open todo', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('"Call Lena" was filed from line 2', async () => {
    await onTodaysPage();
    await filedRow();
  });
  when('I put a dot in its box', () => write(0, [boxDot(2)]));
  then('the row\'s handwriting, the drawn box and the dot are gone; a text box shows "☐ Call Lena"', () => {
    expect(rowBox(0, ROW)?.textBox?.textContentFull).toBe('☐ Call Lena');
    expect(strokesLeft()).toBe(0);
  });
  and('there is no tick, and the todo is still the one open todo', () => {
    expect(device().sdk.pageElements(DAYS_NOTE, 0).some(el => (el.userData ?? '').startsWith('kept:day:tick:'))).toBe(false);
    expect(sectionLines(INBOX_FILE, 'Tasks')[0]).toMatch(/^- \[ \] /);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toHaveLength(1);
    expect(loggedErrors()).toEqual([]);
  });
});

scenario('Replace "immediately": the handwriting is replaced as soon as the todo is filed', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('today\'s page is open with Replace handwriting set to immediately', () =>
    onTodaysPage({...ON, dayPage: {folder: 'Note/Days', replaceMode: 'immediate', printedTodos: 5, colourFeedback: true}}),
  );
  when('I write "Call Lena" and draw its box', () => filedRow());
  then('a text box shows the todo without a dot', () => {
    expect(rowBox(0, ROW)?.textBox?.textContentFull).toBe('☐ Call Lena');
  });
});

scenario('Replace "when Kept opens": a dot changes nothing on the page', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('a filed row, with Replace handwriting set to when Kept opens', async () => {
    await onTodaysPage({...ON, dayPage: {folder: 'Note/Days', replaceMode: 'onOpen', printedTodos: 5, colourFeedback: true}});
    await filedRow();
  });
  when('I put a dot in its box', () => write(0, [boxDot(2)]));
  then('the handwriting stays', () => {
    expect(rowBox(0, ROW)).toBeUndefined();
  });
});

scenario('An edit in the text box goes into the todo with the next dot', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a row was replaced by its text box', async () => {
    await onTodaysPage();
    await filedRow();
    await write(0, [boxDot(2)]);
  });
  when('I change the text box to "☐ Call Lena about bulbs" and put a dot in the box', async () => {
    editRowBox(0, ROW, '☐ Call Lena about bulbs');
    await write(0, [boxDot(2)]);
  });
  then('the one todo has the new text, still with the day page as its source', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena about bulbs \[created:: 2026-12-15\] \[source:: Days\/Days 2026@2026-12-15\]$/)]);
  });
});

scenario('Changed in Kept and on the page: Kept\'s todo wins', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a replaced row whose todo was renamed in Kept to "Ring Lena"', async () => {
    await onTodaysPage();
    await filedRow();
    await write(0, [boxDot(2)]);
    const line = sectionLines(INBOX_FILE, 'Tasks')[0];
    putFile(INBOX_FILE, dataFile('inbox', {Tasks: [line.replace('Call Lena', 'Ring Lena')], Meetings: []}));
  });
  when('I change the text box on the page as well and put a dot in the box', async () => {
    editRowBox(0, ROW, 'Call Lena tomorrow');
    await write(0, [boxDot(2)]);
  });
  then('the todo keeps Kept\'s text', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Ring Lena /)]);
  });
});
