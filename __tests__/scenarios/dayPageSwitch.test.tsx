import {device} from '../../test-helpers/fakeDevice/device';
import {expectNotShows, expectShows, openApp, storedSettings, tap, tapTab, type} from '../../test-helpers/scenario/app';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';

// Settings → Features → Day page (docs/dev/history/technical-design-day-page.md §8, §3.3).
const DESIGN = 'technical-design-day-page.md';
const HELP = 'day-page.md#settings';

async function openFeatures(): Promise<void> {
  await tapTab('Settings');
  await tap('Features');
}

scenario('Day page off: Features shows only its switch, and nothing is drawn', {feature: 'Day page', design: DESIGN, help: HELP}, () => {
  given('Kept is open with the Day page module off (the default)', () => openApp());
  when('I open Settings → Features', openFeatures);
  then('the switch is there, its settings are not, and no template was drawn', () => {
    expectShows('Day page: OFF (tap to turn on)');
    expectNotShows('Redraw template');
    expectNotShows('Replace handwriting with text');
    expect(device().pdf.templates).toEqual([]);
  });
});

scenario('Day page on: its settings show and are stored, Redraw template draws the template', {feature: 'Day page', design: DESIGN, help: HELP}, () => {
  given('Settings → Features is open', async () => {
    await openApp();
    await openFeatures();
  });
  when('I switch Day page on', () => tap('Day page: OFF (tap to turn on)'));
  then('the module is stored on and its settings show', async () => {
    expect((await storedSettings()).modules.dayPage).toBe(true);
    expectShows('Replace handwriting with text');
    expectShows('Redraw template');
  });
  when('I choose "Immediately", 3 printed todos and switch colour feedback off', async () => {
    await tap('☐ Immediately');
    await tap('☐ 3');
    await tap('Colour feedback: ON (tap to turn off)');
  });
  then('each choice is stored', async () => {
    const {dayPage} = await storedSettings();
    expect(dayPage.replaceMode).toBe('immediate');
    expect(dayPage.layouts[0].printedTodos).toBe(3);
    expect(dayPage.colourFeedback).toBe(false);
  });
  when('I type a folder outside Note and save', async () => {
    await type('Note/Days', 'Document/Days');
    await tap('Save');
  });
  then('it is refused and the folder stays', async () => {
    expectShows('The folder must be inside Note, like Note/Days.');
    expect((await storedSettings()).dayPage.folder).toBe('Note/Days');
  });
  when('I tap Redraw template', () => tap('Redraw template'));
  then('the template is drawn into MyStyle/kept-gtd and the status line names it', () => {
    expect(device().pdf.templates.map(t => t.outPath.slice(t.outPath.indexOf('MyStyle')))).toEqual([expect.stringMatching(/^MyStyle\/kept-gtd\/day-page-a5x-[0-9a-f]{8}\.png$/)]);
    expectShows(/^Drew the day page template day-page-a5x-[0-9a-f]{8}\.png/);
  });
  and('switching it off hides the settings again', async () => {
    await tap('Day page: ON (tap to turn off)');
    expectNotShows('Redraw template');
    expect((await storedSettings()).modules.dayPage).toBe(false);
  });
});
