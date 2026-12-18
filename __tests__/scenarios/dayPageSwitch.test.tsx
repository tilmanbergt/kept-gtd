import {device} from '../../test-helpers/fakeDevice/device';
import {expectNotShows, expectShows, openApp, storedSettings, tap, tapTab} from '../../test-helpers/scenario/app';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';

// Settings → Features → Day page (docs/dev/history/technical-design-day-page.md §8;
// technical-design-day-page-layouts.md §3.5: its settings moved to Note setups › Day page).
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
    expectNotShows('Layouts and settings: Note setups › Day page');
    expectNotShows('Replace handwriting with text');
    expect(device().pdf.templates).toEqual([]);
  });
});

scenario('Day page on: Features points to its settings in Note setups', {feature: 'Day page', design: DESIGN, help: HELP}, () => {
  given('Settings → Features is open', async () => {
    await openApp();
    await openFeatures();
  });
  when('I switch Day page on', () => tap('Day page: OFF (tap to turn on)'));
  then('the module is stored on and the pointer to its settings shows, nothing else', async () => {
    expect((await storedSettings()).modules.dayPage).toBe(true);
    expectShows('Layouts and settings: Note setups › Day page');
    expectNotShows('Replace handwriting with text');
    expectNotShows('Redraw template');
    expect(device().pdf.templates).toEqual([]);
  });
  and('switching it off hides the pointer again', async () => {
    await tap('Day page: ON (tap to turn off)');
    expectNotShows('Layouts and settings: Note setups › Day page');
    expect((await storedSettings()).modules.dayPage).toBe(false);
  });
});
