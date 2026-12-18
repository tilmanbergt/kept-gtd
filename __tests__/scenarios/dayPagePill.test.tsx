import {device} from '../../test-helpers/fakeDevice/device';
import {expectNotShows, expectShows, openApp, reopenApp, tap} from '../../test-helpers/scenario/app';
import {fixedClock} from '../../test-helpers/scenario/clock';
import {areaFile, dataFile, loggedErrors, pageKeywords, pageTexts, putFile} from '../../test-helpers/scenario/files';
import {and, given, scenario, then, when} from '../../test-helpers/scenario/scenario';
import {meetingOnPage, NEW_PAGE_LAYOUT as L} from '../../test-helpers/scenario/dayPagePen';
import {yOfTime} from '../../src/domain/dayPage/layout';

// The Page pill on Daily (docs/dev/history/technical-design-day-page.md §3.2, §3.3, §5.2, §7.1;
// requirements R1, R2, R6, R14-R16).
const DESIGN = 'technical-design-day-page.md';
const ON = {modules: {closeOut: true, dayPage: true}};
const DAYS = '/storage/emulated/0/Note/Days';
const NOTE_2026 = `${DAYS}/Days 2026.note`;

function garden(meeting = '- 2026-12-15 10:00-11:00 Planting plan'): void {
  putFile(areaFile('Garden'), dataFile('area', {Scope: [], Tasks: ['- [ ] Buy bulbs #next'], Meetings: [meeting]}, ['dailyFocus: true', 'abbrev: GA']));
}

function tuesday(): void {
  fixedClock(new Date(2026, 11, 15, 9, 0));
  garden();
}

scenario('Day page off: Daily shows no Page pill and writes nothing', {feature: 'Day page', design: DESIGN, help: 'features.md#experimental'}, () => {
  given('the Day page module is off (the default) and today has a meeting', tuesday);
  when('I open Kept on Daily', () => openApp());
  then('the day panel has no Page pill and no day note exists', () => {
    expectShows('Planting plan');
    expectNotShows('+ Page');
    expectNotShows('Page');
    expect(device().fs.exists(NOTE_2026)).toBe(false);
    expect(device().pdf.templates).toEqual([]);
  });
});

scenario('"+ Page" starts today\'s page in a new yearly note, with Kept\'s elements on it', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page-pill'}, () => {
  given('the Day page module is on and today has a meeting and a Next todo', tuesday);
  when('I open Daily and tap "+ Page"', async () => {
    await openApp({settings: ON});
    await tap('+ Page');
  });
  then('Days 2026 is created in Note/Days with today\'s page and its keyword', () => {
    expect(device().fs.exists(NOTE_2026)).toBe(true);
    expect(pageKeywords(NOTE_2026, 0)).toEqual(['2026-12-15 day']);
    expectShows(/^Created Days 2026 in .*Note\/Days with the page for Tue 15 Dec\./);
  });
  and('the page holds the header, the meeting in its hour and the printed todo', () => {
    const texts = pageTexts(NOTE_2026, 0);
    expect(texts).toEqual(expect.arrayContaining(['Tue 15 Dec 2026', 'Week 51', 'Refreshed 9:00']));
    expect(meetingOnPage(NOTE_2026, 0, 'Planting plan')).toEqual({top: yOfTime(L, '10:00') + 2, bar: true});
    expect(texts).toContain('☐ Buy bulbs');
    expect(loggedErrors()).toEqual([]);
  });
  when('I tap the pill again', () => tap('Page'));
  then('it opens today\'s page', () => {
    expect(device().sdk.opened).toEqual([{path: NOTE_2026, page: 0}]);
  });
});

scenario('Pages of later and earlier days go into the note in date order', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  given('the Day page module is on', tuesday);
  when('I start tomorrow\'s page first, then today\'s', async () => {
    await openApp({settings: ON});
    await tap('Tomorrow');
    await tap('+ Page');
    await tap('Today');
    await tap('+ Page');
  });
  then('today\'s page comes before tomorrow\'s', () => {
    expect(pageKeywords(NOTE_2026, 0)).toEqual(['2026-12-15 day']);
    expect(pageKeywords(NOTE_2026, 1)).toEqual(['2026-12-16 day']);
    expectShows(/^Added the page for Tue 15 Dec to Days 2026\./);
  });
});

scenario('A new year starts a new yearly note', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page'}, () => {
  given('it is 31 December and the Day page module is on', () => {
    fixedClock(new Date(2026, 11, 31, 9, 0));
    garden();
  });
  when('I start tomorrow\'s page', async () => {
    await openApp({settings: ON});
    await tap('Tomorrow');
    await tap('+ Page');
  });
  then('it is the first page of Days 2027', () => {
    expect(pageKeywords(`${DAYS}/Days 2027.note`, 0)).toEqual(['2027-01-01 day']);
    expect(device().fs.exists(NOTE_2026)).toBe(false);
  });
});

scenario('Opened from the day page, the pill leads back to it, and the page follows a moved meeting', {feature: 'Day page', design: DESIGN, help: 'day-page.md#back-to-the-page'}, () => {
  given('today\'s page exists', async () => {
    tuesday();
    await openApp({settings: ON});
    await tap('+ Page');
  });
  when('the meeting moves to 14:00 and I open Kept from the day page', async () => {
    garden('- 2026-12-15 14:00-15:00 Planting plan');
    await reopenApp({fromNote: NOTE_2026});
  });
  then('the pill says "‹ Page" and opens the page', async () => {
    expectShows('‹ Page');
    await tap('‹ Page');
    expect(device().sdk.opened.at(-1)).toEqual({path: NOTE_2026, page: 0});
  });
  and('the meeting stands at its new hour on the page', () => {
    expect(meetingOnPage(NOTE_2026, 0, 'Planting plan')).toEqual({top: yOfTime(L, '14:00') + 2, bar: true});
    expect(pageTexts(NOTE_2026, 0).filter(t => t.includes('Planting plan'))).toHaveLength(1);
  });
});

scenario('Opened from a PDF, "+ Page" explains why it can\'t create the note', {feature: 'Day page', design: DESIGN, help: 'day-page.md#the-page-pill'}, () => {
  given('the Day page module is on and Kept is opened from a PDF', async () => {
    tuesday();
    await openApp({settings: ON, fromNote: '/storage/emulated/0/Document/Reading.pdf'});
  });
  when('I tap "+ Page"', () => tap('+ Page'));
  then('the status line says so and no note is created', () => {
    expectShows(/Supernote doesn't let plugins create notes when opened from a PDF or EPUB/);
    expect(device().fs.exists(NOTE_2026)).toBe(false);
  });
});
