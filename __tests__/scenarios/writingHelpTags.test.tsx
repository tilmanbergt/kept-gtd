// docs/dev/history/technical-design-writing-help.md §6, scenarios 1-10: tags in Quick Add.
import AsyncStorage from '@react-native-async-storage/async-storage';
import {act, fireEvent, screen} from '@testing-library/react-native';
import {NoteSetup, seedNoteSetupDefaults} from '../../src/domain/noteSetups';
import {GtdParaSettings} from '../../src/domain/settings';
import {expectNotShows, expectShows, fieldValue, focus, labelled, openApp, settle, tap, tapTab, type} from '../../test-helpers/scenario/app';
import {dataFile, projectFile, putFile, sectionLines} from '../../test-helpers/scenario/files';
import {given, scenario, then, when} from '../../test-helpers/scenario/scenario';

const TITLE = 'New meeting';

function setup(id: string, name: string, tag: string, notebook: string): NoteSetup {
  return {id, name, kind: 'thread', tags: [tag], enabled: true, notebook: {name: notebook, folder: 'Meetings'}, pages: {}, tracking: {trackPrep: false, trackReview: false}};
}

/** Note setups "Daily" on `#daily` (notebook Meetings/Daily.note) and "One on one" on `#101`. */
function settings(): Partial<GtdParaSettings> {
  return {noteSetups: [setup('s1', 'Daily', 'daily', 'Daily'), setup('s2', 'One on one', '101', '{tag} {subtag}')], noteSetupDefaults: seedNoteSetupDefaults(), nextNoteSetupId: 3};
}

/** Project "Website" with `meetings`, opened on its page, the Meeting tab chosen and the cursor in the title. */
async function openMeetingTab(meetings: string[] = [], tasks: string[] = []): Promise<void> {
  putFile(projectFile('Website'), dataFile('project', {Scope: [], Tasks: tasks, Meetings: meetings}, ['abbrev: WEB']));
  await openApp({settings: settings()});
  await tapTab('Projects');
  await tap(/^Website/);
  await tap('Meeting');
  await focus(TITLE);
}


scenario('Handwriting writes #DaiIy: the strip suggests #daily', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  when('recognition writes "stand-up #DaiIy" into the meeting title', async () => {
    await openMeetingTab();
    await type(TITLE, 'stand-up #DaiIy');
  });
  then('the strip shows → #Daily, Keep and the clipboard square, and the title is unchanged', () => {
    expectShows('→ #Daily');
    expectShows('Keep');
    expect(labelled('Clipboard')).not.toBeNull();
    expect(fieldValue(TITLE)).toBe('stand-up #DaiIy');
  });
  when('I tap → #Daily', async () => {
    await tap('→ #Daily');
  });
  then('the title reads "stand-up #Daily" and the strip says where its page goes', () => {
    expect(fieldValue(TITLE)).toBe('stand-up #Daily');
    expectShows('#daily: Website/Meetings/Daily.note');
  });
});

scenario('A learned correction is applied directly, with Undo', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'tags.md#learned-corrections'}, () => {
  when('I correct #DaiIy to #daily once and then write "#DaiIy" again', async () => {
    await openMeetingTab();
    await type(TITLE, 'stand-up #DaiIy');
    await tap('→ #Daily');
    await type(TITLE, '');
    await type(TITLE, 'retro #DaiIy');
  });
  then('the title reads "retro #Daily" and the strip says "read as #Daily" with Undo', () => {
    expect(fieldValue(TITLE)).toBe('retro #Daily');
    expectShows('read as #Daily');
    expectShows('Undo');
  });
  when('I tap Undo', async () => {
    await tap('Undo');
  });
  then('#DaiIy is back and the pair is forgotten', async () => {
    expect(fieldValue(TITLE)).toBe('retro #DaiIy');
    expect(JSON.parse((await AsyncStorage.getItem('kept:tagFixes:v1')) ?? '{}').fixes).toEqual([]);
    expectNotShows('→ #Daily');
  });
});

scenario('A known tag in another case is never questioned', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  when('I write "stand-up #Daily"', async () => {
    await openMeetingTab();
    await type(TITLE, 'stand-up #Daily');
  });
  then('nothing is flagged and the strip says where its page goes', () => {
    expectNotShows(/^→ #/);
    expectShows('#daily: Website/Meetings/Daily.note');
    expect(fieldValue(TITLE)).toBe('stand-up #Daily');
  });
});

scenario('A space after the slash goes silently, the parent tag is suggested', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  given('the setup on #101 and an earlier meeting with #101/mieke', () => undefined);
  when('I write "#1o1/ Mieke"', async () => {
    await openMeetingTab(['- 2026-10-01 10:00 One on one #101/mieke']);
    await type(TITLE, '#1o1/ Mieke');
  });
  then('the title reads "#1o1/Mieke" and the strip offers → #101/Mieke', () => {
    expect(fieldValue(TITLE)).toBe('#1o1/Mieke');
    expectShows('→ #101/Mieke');
  });
});

scenario('Two flagged tags show in text order, a third is left out', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  when('with #retro, #lena and #garden known I write "for #retros #Iena #gardn"', async () => {
    await openMeetingTab([], ['- [ ] Plan #retro', '- [ ] Call #lena', '- [ ] Dig #garden']);
    await type(TITLE, 'for #retros #Iena #gardn');
  });
  then('the strip shows → #retro, then → #Lena, and not → #garden', () => {
    expectShows('→ #retro');
    expectShows('→ #Lena');
    expectNotShows('→ #garden');
  });
});

scenario('+ Add with a suggestion open asks once, the second + Add saves as written', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#adding-with-a-suggestion-open'}, () => {
  when('I write "stand-up #DaiIy" and tap + Add', async () => {
    await openMeetingTab();
    await type(TITLE, 'stand-up #DaiIy');
    await tap('+ Add');
  });
  then('nothing is saved and the status line asks', () => {
    expect(sectionLines(projectFile('Website'), 'Meetings')).toEqual([]);
    expectShows('Check #DaiIy, or Add again to keep it');
    expectShows('→ #Daily');
  });
  when('I tap + Add again', async () => {
    await tap('+ Add');
  });
  then('the meeting is saved with #DaiIy', () => {
    expect(sectionLines(projectFile('Website'), 'Meetings')).toEqual([expect.stringMatching(/ stand-up #DaiIy$/)]);
  });
});

scenario('A new tag with nothing close is no question; the strip names the home notebook', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  when('I write "plan #offsite27"', async () => {
    await openMeetingTab();
    await type(TITLE, 'plan #offsite27');
  });
  then('the strip names the project\'s home notebook, no "New tag"', () => {
    expectShows('Project home note: Website/Website 2026.note');
    expectNotShows(/^New tag/);
  });
  when('I tap + Add', async () => {
    await tap('+ Add');
  });
  then('the meeting is saved at once', () => {
    expect(sectionLines(projectFile('Website'), 'Meetings')).toEqual([expect.stringMatching(/ plan #offsite27$/)]);
  });
});

scenario('An unfinished tag is completed from the known ones', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('with #sparring and #sparring/lena known I write "call #spa"', async () => {
    await openMeetingTab(['- 2026-10-01 10:00 Sparring #sparring', '- 2026-10-08 10:00 Sparring #sparring/lena']);
    await type(TITLE, 'call #spa');
  });
  then('the strip offers both', () => {
    expectShows('#sparring');
    expectShows('#sparring/lena');
  });
  when('I tap #sparring/lena', async () => {
    await tap('#sparring/lena');
  });
  then('the tag is replaced and followed by a space', () => {
    expect(fieldValue(TITLE)).toBe('call #sparring/lena ');
  });
});

scenario('Completion offers an abbreviation in upper case, without its project name', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  given('project "Garden renovation" with the abbreviation GR', () => {
    putFile(projectFile('Garden renovation'), dataFile('project', {Scope: [], Tasks: [], Meetings: []}, ['abbrev: GR']));
  });
  when('I write "#g"', async () => {
    await openMeetingTab();
    await type(TITLE, 'call #g');
  });
  then('the strip offers #GR in upper case, without "Garden renovation"', () => {
    expectShows('#GR');
    expectNotShows('Garden renovation');
  });
  when('I tap #GR', () => tap('#GR'));
  then('the title reads "call #GR "', () => expect(fieldValue(TITLE)).toBe('call #GR '));
});

scenario('One tap fixes every place the tag is written so', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#tag-suggestions'}, () => {
  when('recognition writes "#DaiIy notes for #DaiIy" and I tap → #Daily', async () => {
    await openMeetingTab();
    await type(TITLE, '#DaiIy notes for #DaiIy');
    await tap('→ #Daily');
  });
  then('both read #Daily', () => {
    expect(fieldValue(TITLE)).toBe('#Daily notes for #Daily');
  });
});

scenario('A learned correction ended by a typed space keeps the cursor after the space', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'tags.md#learned-corrections'}, () => {
  when('daiiy → daily is learned and I type "#DaiIy" and then a space', async () => {
    await openMeetingTab();
    await type(TITLE, 'stand-up #DaiIy');
    await tap('→ #Daily');
    await type(TITLE, '');
    await type(TITLE, 'x #DaiIy');
    await type(TITLE, 'x #DaiIy ');
  });
  then('the title reads "x #Daily " with the cursor at its end', () => {
    expect(fieldValue(TITLE)).toBe('x #Daily ');
    expect(screen.getByPlaceholderText(TITLE).props.selection).toEqual({start: 9, end: 9});
  });
});

/** The field reports its cursor, as Android does after a change or a tap. */
async function cursorAt(position: number): Promise<void> {
  await act(async () => {
    fireEvent(screen.getByPlaceholderText(TITLE), 'selectionChange', {nativeEvent: {selection: {start: position, end: position}}});
  });
}

scenario('A space after # is removed and the tag is still completed', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('recognition writes "# Dai"', async () => {
    await openMeetingTab();
    await type(TITLE, '# Dai');
  });
  then('the title reads "#Dai" and the cursor is put after it', () => {
    expect(fieldValue(TITLE)).toBe('#Dai');
    expect(screen.getByPlaceholderText(TITLE).props.selection).toEqual({start: 4, end: 4});
  });
  when('the field still reports its cursor where it was before the space went, then where it is now', async () => {
    await cursorAt(5);
    await cursorAt(4);
  });
  then('the strip offers #Daily', () => {
    expectShows('#Daily');
  });
  when('I tap #Daily', async () => {
    await tap('#Daily');
  });
  then('the title reads "#Daily "', () => {
    expect(fieldValue(TITLE)).toBe('#Daily ');
  });
});

scenario('A tag typed letter by letter is completed, not after a space', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('I type "#", "D", "a"', async () => {
    await openMeetingTab();
    await type(TITLE, '#');
    await type(TITLE, '#D');
    await type(TITLE, '#Da');
  });
  then('the strip offers #Daily', () => {
    expectShows('#Daily');
  });
  when('I type a space', async () => {
    await type(TITLE, '#Da ');
  });
  then('the completion is gone', () => {
    expectNotShows('#Daily');
  });
});

scenario('Putting the cursor after an unfinished tag offers its completions', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  given('project "Atruvia" with the abbreviation ATR', () => {
    putFile(projectFile('Atruvia'), dataFile('project', {Scope: [], Tasks: [], Meetings: []}, ['abbrev: ATR']));
  });
  when('the title reads "call #AT about it" and I put the cursor right after "#AT"', async () => {
    await openMeetingTab();
    await type(TITLE, 'call #AT about it');
    await cursorAt(8);
  });
  then('the strip offers #ATR', () => {
    expectShows('#ATR');
  });
  when('I put the cursor at the start', async () => {
    await cursorAt(0);
  });
  then('the completion is gone', () => {
    expectNotShows('#ATR');
  });
});

scenario('After type/ the strip offers that type\'s counterparts', {feature: 'Writing help', design: 'technical-design-writing-help.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('with #101/mieke and #101/jordan known I write "#101/"', async () => {
    await openMeetingTab(['- 2026-10-01 10:00 1:1 #101/mieke', '- 2026-10-08 10:00 1:1 #101/jordan']);
    await type(TITLE, '1:1 #101/');
  });
  then('the strip offers both counterparts', () => {
    expectShows('/Jordan');
    expectShows('/Mieke');
  });
});

scenario('A tag typed letter by letter is completed while the cursor rests after it', {feature: 'Writing help', design: 'technical-design-quickadd-redesign.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('with #daily known I type "Call #dai" one letter at a time', async () => {
    await openMeetingTab(['- 2026-10-01 10:00 Standup #daily']);
    const text = 'Call #dai';
    for (let i = 1; i <= text.length; i++) await type(TITLE, text.slice(0, i));
  });
  then('the strip offers #daily', () => {
    expectShows('#daily');
  });
  when('I tap #daily', () => tap('#daily'));
  then('the tag is finished and followed by a space', () => {
    expect(fieldValue(TITLE)).toBe('Call #daily ');
  });
});

scenario('Putting the cursor right after an unfinished tag offers its completion', {feature: 'Writing help', design: 'technical-design-quickadd-redesign.md', help: 'quick-add.md#completing-a-tag'}, () => {
  when('with #daily known the title reads "Call #dai about notes" and I touch right after "#dai"', async () => {
    await openMeetingTab(['- 2026-10-01 10:00 Standup #daily']);
    await type(TITLE, 'Call #dai about notes');
    const field = screen.getByPlaceholderText(TITLE);
    fireEvent(field, 'selectionChange', {nativeEvent: {selection: {start: 9, end: 9}}});
    await settle(2);
  });
  then('the strip offers #daily', () => expectShows('#daily'));
  when('I tap #daily', () => tap('#daily'));
  then('only that tag is finished', () => {
    expect(fieldValue(TITLE)).toBe('Call #daily about notes');
  });
});
