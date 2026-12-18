/**
 * The yearly day note and its pages (docs/dev/history/technical-design-day-page.md §3.2, R1, R2,
 * R6, D6): `<folder>/Days <year>.note`, one page per day found by its keyword `<date> day`, never
 * by number (pages move). "+ Page" creates the page with the day template, in date order
 * (`insertItemPage`), and has Kept's printed elements written onto it (`refresh.ts`). A new year
 * starts a new note; the note's own first page becomes that year's first day page.
 *
 * Which page holds which day is read from the note's keywords once per note and session, and
 * read again when a day isn't found (the user may have moved or added pages).
 */
import {dateOfDayKeyword, dayKeyword, dayNoteName, yearOf} from '../../domain/dayPage/pageRef';
import {dayFolderPath, DayPageSettings} from '../../domain/dayPage/dayPageSettings';
import {computeLayout, DayLayout, DayLayoutValues} from '../../domain/dayPage/layout';
import {INTERNAL_STORAGE} from '../../supernote/devicePaths';
import {ensureFolderExists, fileExists, openPath} from '../../supernote/fileSystem';
import {createNote, getKeyWords, getNoteTotalPageNum, insertKeyWord} from '../../supernote/noteFileApi';
import {log} from '../../utils/log';
import {insertItemPage, readAllKeywords} from '../sharedNotePages';
import {forgetPageLayouts, rememberPageLayout} from './pageLayout';
import {ensureTemplate} from './template';

/** The yearly note's absolute path. */
export function dayNotePath(dayPage: Pick<DayPageSettings, 'folder'>, year: number): string {
  return `${dayFolderPath(dayPage, INTERNAL_STORAGE)}/${dayNoteName(year)}.note`;
}

/** Per note path: date → page, as last read. */
const pagesByNote = new Map<string, Map<string, number>>();

/** Forgets what was read (tests, Settings → folder changed). */
export function forgetDayPages(): void {
  pagesByNote.clear();
  forgetPageLayouts();
}

async function readDayPages(path: string): Promise<Map<string, number>> {
  const {keywords} = await readAllKeywords(path);
  const map = new Map<string, number>();
  for (const {page, keyword} of keywords) {
    const date = dateOfDayKeyword(keyword);
    if (date && !map.has(date)) {map.set(date, page);}
  }
  pagesByNote.set(path, map);
  return map;
}

/** The date → page map of a day note (read once per session, or again with `fresh`). */
export async function dayPagesOf(path: string, fresh = false): Promise<Map<string, number>> {
  const known = pagesByNote.get(path);
  return known && !fresh ? known : readDayPages(path);
}

export interface DayPageRef {
  path: string;
  page: number;
  date: string;
}

/** The page of `date`, or null when its note or page doesn't exist. */
export async function findDayPage(dayPage: Pick<DayPageSettings, 'folder'>, date: string): Promise<DayPageRef | null> {
  const path = dayNotePath(dayPage, yearOf(date));
  if (!(await fileExists(path))) {return null;}
  const known = (await dayPagesOf(path)).get(date);
  if (known !== undefined) {
    // A page may have moved: check its keyword before trusting the number.
    const onPage = await getKeyWords(path, [known]);
    if (onPage.some(k => dateOfDayKeyword(k.keyword) === date)) {return {path, page: known, date};}
  }
  const page = (await dayPagesOf(path, true)).get(date);
  return page === undefined ? null : {path, page, date};
}

/**
 * The date a page of a day note stands for, or null (a page without a day keyword). Read from the
 * page's own keyword each time: pages move when a day is inserted or reordered, and a row must
 * never be filed under another day.
 */
export async function dateOfDayPage(path: string, page: number): Promise<string | null> {
  for (const k of await getKeyWords(path, [page])) {
    const date = dateOfDayKeyword(k.keyword);
    if (date) {return date;}
  }
  return null;
}

/**
 * Creates the page of `date` with the template of `values` - the layout of the date's weekday
 * (layouts design §3.3) - and its yearly note and template when missing; returns where it is and
 * its layout. The caller writes Kept's elements onto it (`refresh.ts`). Creating a note needs Kept
 * to have been opened from a note (supernote-host-facts.md §2).
 */
export async function createDayPage(
  dayPage: Pick<DayPageSettings, 'folder'>,
  date: string,
  values: DayLayoutValues,
): Promise<{ref: DayPageRef; createdNote: boolean; layout: DayLayout}> {
  const {path: template, code} = await ensureTemplate(values);
  const layout = computeLayout(values);
  const path = dayNotePath(dayPage, yearOf(date));
  const keyword = dayKeyword(date);
  let page: number;
  let createdNote = false;
  if (!(await fileExists(path))) {
    await ensureFolderExists(path.slice(0, path.lastIndexOf('/')));
    await createNote(path, template, true);
    createdNote = true;
    page = 0;
    await insertKeyWord(path, page, keyword);
  } else if ((await getNoteTotalPageNum(path)) === 1 && (await readAllKeywords(path)).keywords.length === 0) {
    // A note made but left without its first day (an insert that failed halfway): use that page.
    page = 0;
    await insertKeyWord(path, page, keyword);
  } else {
    page = await insertItemPage(path, keyword, template, date);
  }
  await readDayPages(path);
  const ref = {path, page, date};
  rememberPageLayout(ref, layout);
  log('dayPage: page created', `page=${page}`, `newNote=${createdNote}`, `layout=${code}`);
  return {ref, createdNote, layout};
}

/** Opens a day page in NOTE. */
export async function openDayPage(ref: DayPageRef): Promise<void> {
  await openPath(ref.path, ref.page);
}

/**
 * Opens the day page a todo came from (`[source:: Days/Days 2026@2026-12-15]`, §3.4): the page with
 * that day's keyword, else the note itself. Returns whether the day's page was found.
 */
export async function openDaySource(notePath: string, date: string): Promise<boolean> {
  if (!(await fileExists(notePath))) {throw new Error(`${notePath.slice(notePath.lastIndexOf('/') + 1)} is not there any more.`);}
  const page = (await dayPagesOf(notePath, true)).get(date);
  await openPath(notePath, page ?? -1);
  log('dayPage: source opened', `found=${page !== undefined}`);
  return page !== undefined;
}
