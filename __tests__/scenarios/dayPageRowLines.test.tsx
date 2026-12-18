import {device} from '../../test-helpers/fakeDevice/device';
import {PenStroke} from '../../test-helpers/fakeDevice/fakePen';
import {openApp, reopenApp, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {dataFile, INBOX_FILE, loggedErrors, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxDot, boxStroke, DAYS_NOTE, rowBox, rowStrokes, tallBoxStroke, write} from '../../test-helpers/scenario/dayPagePen';

// Which lines a todo row holds once it is typed, and which row a box or dot belongs to
// (docs/dev/history/technical-design-day-page.md §3.1, §5.1; layouts design L10; R9, R10b).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};
const FIRST = '2026-12-15-l6';
const SECOND = '2026-12-15-l7';

async function onTodaysPage(): Promise<void> {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  await openApp({settings: ON});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
}

/** "Call Lena about" on line 6, "the bulbs" on line 7, one tall box over both, then a dot: typed. */
async function typedTwoLineTodo(): Promise<void> {
  await write(0, rowStrokes(6, ['Call', 'Lena', 'about']));
  await write(0, rowStrokes(7, ['the', 'bulbs']));
  await write(0, [tallBoxStroke(6, 2)]);
  await write(0, [boxDot(6)]);
}

/** Words written by hand on a line where other words stood: never on the same pixels. */
const shifted = (strokes: PenStroke[], dx = 15): PenStroke[] => strokes.map(st => ({...st, points: st.points.map(p => ({...p, x: p.x + dx}))}));

const rowBoxes = (id: string) => device().sdk.pageElements(DAYS_NOTE, 0).filter(el => el.userData === `kept:day:row:${id}`);
const taskTexts = () => sectionLines(INBOX_FILE, 'Tasks').map(l => l.replace(/^- \[ \] /, '').replace(/ \[created::.*$/, ''));

scenario('A todo written over two lines that fits on one once typed frees the second line for a new todo', {feature: 'Day page', design: DESIGN, help: 'day-page.md#a-todo-over-several-lines'}, () => {
  given('"Call Lena about the bulbs" was written over lines 6 and 7, boxed, and typed with a dot', async () => {
    await onTodaysPage();
    await typedTwoLineTodo();
  });
  when('I write "Water plants" on line 7, box it and put a dot in its box', async () => {
    await write(0, shifted(rowStrokes(7, ['Water', 'plants'])));
    await write(0, [boxStroke(7)]);
    await write(0, [boxDot(7)]);
  });
  then('there are two todos, and the first keeps its text', () => {
    expect(taskTexts()).toEqual(['Call Lena about the bulbs', 'Water plants']);
  });
  and('each row has one text box on its own line', () => {
    expect(rowBoxes(FIRST).map(el => el.textBox?.textContentFull)).toEqual(['☐ Call Lena about the bulbs']);
    expect(rowBoxes(SECOND).map(el => el.textBox?.textContentFull)).toEqual(['☐ Water plants']);
    expect(loggedErrors()).toEqual([]);
  });
});

scenario('Opening Kept after a second todo on a typed row\'s line changes neither todo', {feature: 'Day page', design: DESIGN, help: 'day-page.md#back-to-the-page'}, () => {
  given('a typed two-line todo, and "Water plants" typed on its second line', async () => {
    await onTodaysPage();
    await typedTwoLineTodo();
    await write(0, shifted(rowStrokes(7, ['Water', 'plants'])));
    await write(0, [boxStroke(7)]);
    await write(0, [boxDot(7)]);
  });
  when('I open Kept from the day page', () => reopenApp({fromNote: DAYS_NOTE}));
  then('both todos are as they were written', () => {
    expect(taskTexts()).toEqual(['Call Lena about the bulbs', 'Water plants']);
  });
});

scenario('A dot NOTE announces twice replaces the row once and reads nothing back', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('"Call Lena" was filed from line 2, and NOTE announces every stroke twice', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    device().sdk.repeatPenUps = 'fresh';
  });
  when('I put a dot in its box', () => write(0, [boxDot(2)]));
  then('the row has one text box, and the repeated dot was ignored', () => {
    expect(rowBoxes('2026-12-15-l2')).toHaveLength(1);
    const texts = device().logs.map(l => l.text);
    expect(texts.some(t => t.includes('dayPage: dot again, ignored'))).toBe(true);
    expect(texts.some(t => t.includes('dayPage: dot todo replaced'))).toBe(false);
  });
});

scenario('A new box on a typed row\'s first line leaves the row with one text box', {feature: 'Day page', design: DESIGN, help: 'day-page.md#replacing-the-handwriting'}, () => {
  given('"Call Lena" was filed from line 2 and typed with a dot', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
    await write(0, [boxDot(2)]);
  });
  when('I write "tomorrow" on line 2, draw a new box there and put a dot in it', async () => {
    await write(0, shifted(rowStrokes(2, ['tomorrow'])));
    await write(0, [boxStroke(2, 4)]);
    await write(0, [boxDot(2)]);
  });
  then('the row still has exactly one text box', () => {
    expect(rowBoxes('2026-12-15-l2')).toHaveLength(1);
    expect(rowBox(0, '2026-12-15-l2')).toBeDefined();
  });
});
