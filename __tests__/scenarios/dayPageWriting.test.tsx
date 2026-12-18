import {PEN} from '../../src/domain/dayPage/ink';
import {lineBand} from '../../src/domain/dayPage/layout';
import {NEW_PAGE_LAYOUT as L} from '../../test-helpers/scenario/dayPagePen';
import {dayPageCaptureOn} from '../../src/storage/dayPage/capture';
import {device} from '../../test-helpers/fakeDevice/device';
import {openApp, reopenApp, tap, tapTab, expectShows} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {areaFile, dataFile, fileText, INBOX_FILE, loggedErrors, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {boxDot, boxStroke, DAYS_NOTE, drain, gutterStroke, lastColourOf, rowStrokes, slotStrokes, tallBoxStroke, write} from '../../test-helpers/scenario/dayPagePen';

// Writing on the day page (docs/dev/history/technical-design-day-page.md §4, §9; R7-R13, R18, R19).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};

function data(): void {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  putFile(INBOX_FILE, dataFile('inbox', {Tasks: [], Meetings: []}));
  putFile(areaFile('Garden'), dataFile('area', {Scope: [], Tasks: [], Meetings: []}, ['abbrev: GA']));
}

/** Today's page exists and Kept was opened from it (the pen-up listener is on). */
async function onTodaysPage(settings: object = ON): Promise<void> {
  data();
  await openApp({settings});
  await tap('+ Page');
  await reopenApp({fromNote: DAYS_NOTE});
}

scenario('A row with a box becomes an Inbox todo from the day page, and the box turns black', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('today\'s page is open', () => onTodaysPage());
  let box = 0;
  when('I write "Call Lena" on line 2 and draw a box in front of it', async () => {
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    [box] = await write(0, [boxStroke(2)]);
  });
  then('the Inbox has the todo with the day page as its source', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena \[created:: 2026-12-15\] \[source:: Days\/Days 2026@2026-12-15\]$/)]);
  });
  and('the box went dark grey, then black', () => {
    const colours = device().sdk.modifications.filter(m => m.num === box).map(m => m.penColor);
    expect(colours).toEqual([PEN.darkGrey, PEN.black]);
    expect(loggedErrors()).toEqual([]);
  });
});

scenario('A row with a project or area abbreviation is filed there', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('today\'s page is open and Garden has the abbreviation GA', () => onTodaysPage());
  when('I write "Buy bulbs #GA" and draw its box', async () => {
    await write(0, rowStrokes(0, ['Buy', 'bulbs', '#GA']));
    await write(0, [boxStroke(0)]);
  });
  then('Garden has the todo, without the abbreviation; the Inbox has nothing', () => {
    expect(sectionLines(areaFile('Garden'), 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Buy bulbs \[created:: 2026-12-15\] \[source:: Days\/Days 2026@2026-12-15\]$/)]);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
  });
});

scenario('A gutter line makes a meeting at the snapped times, with no source', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-meeting'}, () => {
  given('today\'s page is open', () => onTodaysPage());
  when('I write "Sync Mieke" in the 14:00 slot and draw a gutter line from 14:00 to 15:30', async () => {
    await write(0, slotStrokes('14:00', ['Sync', 'Mieke']));
    await write(0, [gutterStroke('14:00', '15:30')]);
  });
  then('the Inbox has the meeting from 14:00 to 15:30', () => {
    expect(sectionLines(INBOX_FILE, 'Meetings')).toEqual(['- 2026-12-15 14:00-15:30 Sync Mieke']);
    expect(fileText(INBOX_FILE)).not.toMatch(/source::/);
  });
});

scenario('Too little read: the box turns light grey and the row waits as a mark in the Inbox tab', {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
  given('today\'s page is open', () => onTodaysPage());
  let box = 0;
  when('I scribble six strokes that read as "o" and draw a box', async () => {
    await write(0, rowStrokes(5, ['o', '', '', '', '', '']));
    [box] = await write(0, [boxStroke(5)]);
  });
  then('nothing is filed, the box is light grey, and Daily\'s Inbox tab has a mark', async () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    expect(lastColourOf(0, box)).toBe(PEN.lightGrey);
    expect(sectionLines(INBOX_FILE, 'Marks')).toHaveLength(1);
    await tapTab('Daily');
    await tap(/^Inbox/);
    expectShows(/1 mark/);
  });
});

scenario('A new box in a filed row updates its todo instead of adding a second', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('"Call Lena" on line 3 was filed', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(3, ['Call', 'Lena']));
    await write(0, [boxStroke(3)]);
  });
  when('I add "today" to the row and draw a box again', async () => {
    device().sdk.pen.recognitionOverride = 'Call Lena today';
    await write(0, [boxStroke(3)]);
  });
  then('the one todo now reads "Call Lena today"', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena today \[created:: 2026-12-15\] \[source:: Days\/Days 2026@2026-12-15\]$/)]);
  });
});

scenario('Strokes on a note that is no day page are left alone', {feature: 'Day page', design: DESIGN, help: 'day-page.md'}, () => {
  given('Kept was opened from an ordinary note, with the Day page module on', async () => {
    data();
    device().sdk.putNote('/storage/emulated/0/Note/Ideas.note');
    await openApp({settings: ON, fromNote: '/storage/emulated/0/Note/Ideas.note'});
  });
  when('I write a row and draw a box where a day page has its margin', async () => {
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
  });
  then('nothing is filed and no stroke changed', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    expect(device().sdk.modifications).toEqual([]);
  });
});

scenario('Colour feedback off: the todo is filed, no stroke is changed', {feature: 'Day page', design: DESIGN, help: 'day-page.md#settings'}, () => {
  given('today\'s page is open and Colour feedback is off', () =>
    onTodaysPage({...ON, dayPage: {folder: 'Note/Days', replaceMode: 'dot', printedTodos: 5, colourFeedback: false}}),
  );
  when('I write a row and draw its box', async () => {
    await write(0, rowStrokes(1, ['Water', 'plants']));
    await write(0, [boxStroke(1)]);
  });
  then('it is filed and Kept modified nothing', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toHaveLength(1);
    expect(device().sdk.modifications).toEqual([]);
  });
});

scenario('Day page off: no pen-up listener, nothing filed', {feature: 'Day page', design: DESIGN, help: 'features.md#experimental'}, () => {
  given('the module is off and the day note is open', async () => {
    data();
    device().sdk.putNote(DAYS_NOTE, [{keywords: ['2026-12-15 day']}]);
    await openApp({fromNote: DAYS_NOTE});
  });
  when('I write a row and draw its box', async () => {
    await write(0, rowStrokes(2, ['Call', 'Lena']));
    await write(0, [boxStroke(2)]);
  });
  then('Kept is not listening and the Inbox is unchanged', () => {
    expect(dayPageCaptureOn()).toBe(false);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
    expect(device().sdk.modifications).toEqual([]);
  });
});

scenario('A todo from the day page opens its page from its card', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('"Buy bulbs #GA" was filed to Garden from today\'s page', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(2, ['Buy', 'bulbs', '#GA']));
    await write(0, [boxStroke(2)]);
  });
  when('I open its card in Garden and tap where it comes from', async () => {
    await reopenApp();
    await tapTab('Areas');
    await tap(/^Garden/);
    await tap(/^Buy bulbs/);
    await tap(/from 15\.12\. page/);
  });
  then('the day note opens at that page', () => {
    expect(device().sdk.opened[device().sdk.opened.length - 1]).toEqual({path: DAYS_NOTE, page: 0});
  });
});

for (const repeat of ['same', 'fresh'] as const) {
  scenario(`A stroke NOTE announces twice (${repeat === 'same' ? 'same' : 'new'} id) is committed once: the box goes dark grey and black only once`, {feature: 'Day page', design: DESIGN, help: 'day-page.md#colours-of-the-box'}, () => {
    given('today\'s page is open and NOTE announces every stroke twice', async () => {
      await onTodaysPage();
      device().sdk.repeatPenUps = repeat;
    });
    let box = 0;
    when('I write "Call Lena" and draw its box', async () => {
      await write(0, rowStrokes(2, ['Call', 'Lena']));
      [box] = await write(0, [boxStroke(2)]);
    });
    then('one todo, and the box changed colour twice in all: dark grey, then black', () => {
      expect(sectionLines(INBOX_FILE, 'Tasks')).toHaveLength(1);
      expect(device().sdk.modifications.filter(m => m.num === box).map(m => m.penColor)).toEqual([PEN.darkGrey, PEN.black]);
      expect(device().sdk.pen.recognitions).toHaveLength(1);
    });
  });
}

scenario('A meeting written on the page is not printed over it again when Kept opens', {feature: 'Day page', design: DESIGN, help: 'day-page.md#back-to-the-page'}, () => {
  given('"Sync Mieke" was written in the 14:00 slot with a gutter line and filed', async () => {
    await onTodaysPage();
    await write(0, slotStrokes('14:00', ['Sync', 'Mieke']));
    await write(0, [gutterStroke('14:00', '15:30')]);
  });
  when('I open Kept from the day page', async () => {
    await reopenApp({fromNote: DAYS_NOTE});
    await drain();
  });
  then('the page has no printed text for that meeting', () => {
    expect(sectionLines(INBOX_FILE, 'Meetings')).toHaveLength(1);
    expect(device().sdk.pageElements(DAYS_NOTE, 0).filter(el => (el.userData ?? '').startsWith('kept:day:print:meeting'))).toEqual([]);
  });
});

scenario('An abbreviation added when the row is boxed again moves the todo there, without the tag', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-todo'}, () => {
  given('"Buy bulbs" was filed to the Inbox', async () => {
    await onTodaysPage();
    await write(0, rowStrokes(4, ['Buy', 'bulbs']));
    await write(0, [boxStroke(4)]);
  });
  when('I add "#GA" and draw the box again', async () => {
    device().sdk.pen.recognitionOverride = 'Buy bulbs #GA';
    await write(0, [boxStroke(4, 6)]);
  });
  then('the todo is in Garden, without "#GA", and no longer in the Inbox', () => {
    expect(sectionLines(areaFile('Garden'), 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Buy bulbs \[created:: 2026-12-15\] \[source:: Days\/Days 2026@2026-12-15\]$/)]);
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([]);
  });
});

scenario('A meeting whose abbreviation was read only on a second gutter line moves to that area, without the tag', {feature: 'Day page', design: DESIGN, help: 'day-page.md#writing-a-meeting'}, () => {
  given('"Geb. Ax" was filed to the Inbox from 14:00 to 15:30', async () => {
    await onTodaysPage();
    await write(0, slotStrokes('14:00', ['Geb.', 'Ax']));
    await write(0, [gutterStroke('14:00', '15:30')]);
  });
  when('I add "#GA" in front and draw the gutter line again', async () => {
    device().sdk.pen.recognitionOverride = '#GA Geb. Ax';
    await write(0, [{...gutterStroke('14:00', '15:30'), points: gutterStroke('14:00', '15:30').points.map(p => ({x: p.x + 6, y: p.y}))}]);
  });
  then('Garden has the meeting titled "Geb. Ax"; the Inbox has none', () => {
    expect(sectionLines(areaFile('Garden'), 'Meetings')).toEqual(['- 2026-12-15 14:00-15:30 Geb. Ax']);
    expect(sectionLines(INBOX_FILE, 'Meetings')).toEqual([]);
  });
});

scenario('A tall box over two lines takes them as one todo, typed onto the lines its text needs', {feature: 'Day page', design: DESIGN, help: 'day-page.md#a-todo-over-several-lines'}, () => {
  given('today\'s page is open', () => onTodaysPage());
  when('I write "Call Lena about" on line 6, "the bulbs" on line 7, and draw one tall box over both lines', async () => {
    await write(0, rowStrokes(6, ['Call', 'Lena', 'about']));
    await write(0, rowStrokes(7, ['the', 'bulbs']));
    await write(0, [tallBoxStroke(6, 2)]);
  });
  then('one todo with the text of both lines', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Call Lena about the bulbs \[/)]);
  });
  when('I put a dot in the margin of the second line', () => write(0, [boxDot(7)]));
  then('one text box "☐ Call Lena about the bulbs" replaces the handwriting of both lines', () => {
    const box = device().sdk.pageElements(DAYS_NOTE, 0).find(el => el.userData === 'kept:day:row:2026-12-15-l6');
    expect(box?.textBox?.textContentFull).toBe('☐ Call Lena about the bulbs');
    expect(device().sdk.pageElements(DAYS_NOTE, 0).filter(el => el.type === 0 && !el.userData)).toEqual([]);
  });
});

scenario('A box only touching the next line takes its own line alone', {feature: 'Day page', design: DESIGN, help: 'day-page.md#a-todo-over-several-lines'}, () => {
  given('today\'s page is open', () => onTodaysPage());
  when('I write on lines 8 and 9 and box line 8 with a box reaching a little into line 9', async () => {
    await write(0, rowStrokes(8, ['Water', 'plants']));
    await write(0, rowStrokes(9, ['Notes']));
    const box = boxStroke(8);
    await write(0, [{...box, points: box.points.map(p => ({x: p.x, y: p.y > lineBand(L, 8).top + 40 ? lineBand(L, 9).top + 20 : p.y}))}]);
  });
  then('the todo is line 8 only', () => {
    expect(sectionLines(INBOX_FILE, 'Tasks')).toEqual([expect.stringMatching(/^- \[ \] Water plants \[/)]);
  });
});
