import {PEN} from '../../src/domain/dayPage/ink';
import {device} from '../../test-helpers/fakeDevice/device';
import {expectShows, openApp, reopenApp, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxDot, boxStroke, DAYS_NOTE, drain, editRowBox, lastColourOf, rowBox, rowStrokes, write} from '../../test-helpers/scenario/dayPagePen';

// The write window: what Kept does on the day note when it opens over it (docs/dev/history/technical-design-day-page.md §5.2, §9; R16, R17).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};
const ROW = '2026-12-15-l2';

async function onTodaysPage(settings: object = ON): Promise<void> {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  await openApp({settings});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
}

async function openKeptOverThePage(): Promise<void> {
  await reopenApp({fromNote: DAYS_NOTE});
  await drain();
}

scenario('Replace "when Kept opens": the handwriting is replaced the next time Kept opens over the page', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a filed row, with Replace handwriting set to when Kept opens', async () => {
    await onTodaysPage({...ON, dayPage: {folder: 'Note/Days', replaceMode: 'onOpen', printedTodos: 5, colourFeedback: true}});
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    expect(rowBox(0, ROW)).toBeUndefined();
  });
  when('I open Kept from the day page', openKeptOverThePage);
  then('the row is a text box now', () => {
    expect(rowBox(0, ROW)?.textBox?.textContentFull).toBe('☐ Call Lena');
  });
});

scenario('A row whose reading failed is read again when Kept opens', {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
  let box = 0;
  given('the recognizer failed for a row', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    device().sdk.pen.recognitionError = 'busy';
    [box] = await write(0, [boxStroke(2)]);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    device().sdk.pen.recognitionError = null;
  });
  when('I open Kept from the day page', openKeptOverThePage);
  then('the todo is filed and its box is black', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena /)]);
    expect(lastColourOf(0, box)).toBe(PEN.black);
  });
});

scenario('An edit on the page after the todo changed in Kept: Kept\'s text goes back into the box, and the status line says so', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a replaced row whose todo was renamed in Kept to "Ring Lena"', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    await write(0, [boxDot(2)]);
    const line = sectionLines(INBOX_FILE, 'Tasks')[0];
    putFile(INBOX_FILE, dataFile('inbox', {Tasks: [line.replace('Call Lena', 'Ring Lena')], Meetings: []}));
  });
  when('I change the text box on the page and open Kept from the day page', async () => {
    editRowBox(0, ROW, 'Call Lena tomorrow');
    await openKeptOverThePage();
  });
  then('the todo keeps Kept\'s text and the text box shows it again', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Ring Lena /)]);
    expect(rowBox(0, ROW)?.textBox?.textContentFull).toBe('☐ Ring Lena');
  });
  and('the status line says the edit was not taken', () => expectShows('1 edit on the page not taken: changed in Kept'));
});

scenario('An edit on the page is taken when Kept opens', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('a replaced row', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    await write(0, [boxDot(2)]);
  });
  when('I change its text box and open Kept from the day page, without a dot', async () => {
    editRowBox(0, ROW, 'Call Lena at noon');
    await openKeptOverThePage();
  });
  then('the todo has the new text', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena at noon /)]);
  });
});
