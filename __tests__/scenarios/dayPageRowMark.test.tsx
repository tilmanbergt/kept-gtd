import {screen} from '@testing-library/react-native';
import {PEN} from '../../src/domain/dayPage/ink';
import {device} from '../../test-helpers/fakeDevice/device';
import {expectNotShows, expectShows, openApp, reopenApp, tap, tapTab, type} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxStroke, DAYS_NOTE, drain, lastColourOf, rowStrokes, write} from '../../test-helpers/scenario/dayPagePen';

// A day-page row read as too little waits as a mark (docs/dev/history/technical-design-day-page.md §6, §9; R18).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};

let box = 0;

/** Today's page is open and line 5 is a light-grey row waiting as a mark. */
async function greyRow(): Promise<void> {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  await openApp({settings: ON});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
  await write(0, rowStrokes(5, ['o', '', '', '', '', '']));
  [box] = await write(0, [boxStroke(5)]);
  expect(lastColourOf(0, box)).toBe(PEN.lightGrey);
}

async function openTheMark(): Promise<void> {
  await tapTab('Daily');
  await tap(/^Inbox/);
  await tap(/1 mark/);
}

scenario('A day-page mark shows its handwriting, typed and saved it is filed and its box turns black', {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
  given('a light-grey row waits as a mark', greyRow);
  when('I open the mark from Daily\'s Inbox tab', openTheMark);
  then('its handwriting is drawn from its strokes', () => {
    expect(screen.queryAllByTestId(/^strokes-/).length).toBeGreaterThan(0);
  });
  when('I type "Order seeds" and save', async () => {
    await type('Todo text', 'Order seeds');
    await tap(/^Save & close/);
    await drain();
  });
  then('the Inbox has the todo and the mark is gone', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Order seeds/)]);
    expect(sectionLines(INBOX_FILE, 'Marks')).toEqual([]);
  });
  and('the box on the page is black', () => {
    expect(lastColourOf(0, box)).toBe(PEN.black);
  });
});

scenario('A discarded day-page mark, asked without a bookmark, leaves the box light grey and the handwriting as it is', {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
  given('a light-grey row waits as a mark', greyRow);
  when('I open the mark and discard it', async () => {
    await openTheMark();
    await tap(/^Discard/);
    expectShows(/^Discard mark/);
    expectNotShows(/bookmark/);
    await tap('Discard');
    await drain();
  });
  then('the mark is gone, nothing is filed, the box stays light grey', () => {
    expect(sectionLines(INBOX_FILE, 'Marks')).toEqual([]);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    expect(lastColourOf(0, box)).toBe(PEN.lightGrey);
  });
});

scenario('Writing the row more clearly and boxing it again closes its mark', {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
  given('a light-grey row waits as a mark', greyRow);
  when('I write it again and draw a new box', async () => {
    device().sdk.pen.recognitionOverride = 'Order seeds';
    await write(0, [boxStroke(5)]);
  });
  then('the todo is filed and the mark is gone', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Order seeds/)]);
    expect(sectionLines(INBOX_FILE, 'Marks')).toEqual([]);
  });
});
