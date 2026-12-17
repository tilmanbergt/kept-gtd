/**
 * The day page's settings (docs/dev/history/technical-design-day-page.md §8;
 * technical-design-day-page-layouts.md §3.2, L1, L2): where the yearly notes live, when ink is
 * replaced by text, whether Kept restyles the commit stroke, and the named page layouts with the
 * weekdays each one is for. Stored as `settings.dayPage`, per profile; a missing or malformed key
 * reads as its default.
 *
 * Migration: settings stored before layouts carry `printedTodos` (0-5); without stored layouts it
 * becomes the first layout's count. The key stays stored and is otherwise ignored, so an older
 * Kept reads it as before. Pure.
 */
import {DayLayoutValues, DEFAULT_LAYOUT_VALUES, normaliseLayoutValues, PrintFrom} from './layout';

/** When a committed row's ink is replaced by a text box (R9). */
export type ReplaceMode = 'dot' | 'immediate' | 'onOpen';

/** A named page layout: its values, what its printed todos come from, and its id. */
export interface DayLayoutDef extends DayLayoutValues {
  id: string;
  name: string;
  printFrom: PrintFrom;
}

/** Monday first, as the weekday chips show them. */
export type Weekdays = [string, string, string, string, string, string, string];

export interface DayPageSettings {
  /** The yearly notes' folder below the internal storage, `Note/Days`. */
  folder: string;
  replaceMode: ReplaceMode;
  /** Restyle the commit stroke dark grey, black, light grey; off changes no element. */
  colourFeedback: boolean;
  /** At least one. */
  layouts: DayLayoutDef[];
  /** Monday..Sunday → the id of the layout that day's page gets. */
  weekdays: Weekdays;
  /** The id the next new layout gets. */
  nextLayoutId: number;
  /** Retired (before layouts): read once as the first layout's count; kept stored for an older Kept. */
  printedTodos?: number;
}

const FIRST_LAYOUT: DayLayoutDef = {id: '1', name: 'Workday', printFrom: 'next', ...DEFAULT_LAYOUT_VALUES};

export const DEFAULT_DAY_PAGE: DayPageSettings = {
  folder: 'Note/Days',
  replaceMode: 'dot',
  colourFeedback: true,
  layouts: [FIRST_LAYOUT],
  weekdays: ['1', '1', '1', '1', '1', '1', '1'],
  nextLayoutId: 2,
};

const MODES: readonly ReplaceMode[] = ['dot', 'immediate', 'onOpen'];
const FROM: readonly PrintFrom[] = ['next', 'due', 'none'];
export const MAX_LAYOUT_NAME = 30;

function layoutDefOf(raw: unknown, index: number): DayLayoutDef | null {
  if (!raw || typeof raw !== 'object') {return null;}
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : null;
  if (!id) {return null;}
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, MAX_LAYOUT_NAME) : `Layout ${index + 1}`;
  return {id, name, printFrom: FROM.includes(r.printFrom as PrintFrom) ? (r.printFrom as PrintFrom) : 'next', ...normaliseLayoutValues(r)};
}

/** The settings with every missing or malformed key filled from DEFAULT_DAY_PAGE, migrated. */
export function dayPageOf(settings: {dayPage?: unknown} | null | undefined): DayPageSettings {
  const raw = settings?.dayPage && typeof settings.dayPage === 'object' ? (settings.dayPage as Record<string, unknown>) : {};
  const folder = typeof raw.folder === 'string' ? normaliseDayFolder(raw.folder) : null;
  const retired = typeof raw.printedTodos === 'number' && Number.isFinite(raw.printedTodos) ? Math.round(raw.printedTodos) : null;
  const stored: DayLayoutDef[] = [];
  (Array.isArray(raw.layouts) ? raw.layouts : []).forEach((entry, index) => {
    const def = layoutDefOf(entry, index);
    if (def && !stored.some(l => l.id === def.id)) {stored.push(def);}
  });
  // Migration: the count chosen before layouts becomes the first layout's.
  const migrated = retired !== null && retired >= 0 && retired <= 5 ? {...FIRST_LAYOUT, printedTodos: retired} : FIRST_LAYOUT;
  const layouts = stored.length > 0 ? stored : [migrated];
  const rawDays = Array.isArray(raw.weekdays) ? raw.weekdays : [];
  const weekdays = Array.from({length: 7}, (_, i) => (layouts.some(l => l.id === rawDays[i]) ? (rawDays[i] as string) : layouts[0].id)) as Weekdays;
  const numericIds = layouts.map(l => Number(l.id)).filter(n => Number.isInteger(n));
  const storedNext = typeof raw.nextLayoutId === 'number' && Number.isInteger(raw.nextLayoutId) ? raw.nextLayoutId : 0;
  return {
    folder: folder ?? DEFAULT_DAY_PAGE.folder,
    replaceMode: MODES.includes(raw.replaceMode as ReplaceMode) ? (raw.replaceMode as ReplaceMode) : DEFAULT_DAY_PAGE.replaceMode,
    colourFeedback: typeof raw.colourFeedback === 'boolean' ? raw.colourFeedback : DEFAULT_DAY_PAGE.colourFeedback,
    layouts,
    weekdays,
    nextLayoutId: Math.max(storedNext, ...numericIds.map(n => n + 1), DEFAULT_DAY_PAGE.nextLayoutId),
    ...(retired !== null ? {printedTodos: retired} : {}),
  };
}

/** The weekday index of an ISO date, Monday 0 … Sunday 6. */
export function weekdayIndex(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return (new Date(y, m - 1, d).getDay() + 6) % 7;
}

/** L1: the layout a page of `date` gets - its weekday's. */
export function layoutForDate(dayPage: Pick<DayPageSettings, 'layouts' | 'weekdays'>, date: string): DayLayoutDef {
  const id = dayPage.weekdays[weekdayIndex(date)];
  return dayPage.layouts.find(l => l.id === id) ?? dayPage.layouts[0];
}

/** The values of a layout definition: what makes its template. */
export function valuesOf(def: DayLayoutDef): DayLayoutValues {
  const {firstHour, lastHour, linePx, printedTodos, todoFont, meetingFont, toolbar} = def;
  return {firstHour, lastHour, linePx, printedTodos, todoFont, meetingFont, toolbar};
}

/** A copy of layout `id` named "Copy of …", with a new id, added after the others; no weekdays. */
export function copyLayout(dayPage: DayPageSettings, id: string): {dayPage: DayPageSettings; id: string} {
  const from = dayPage.layouts.find(l => l.id === id) ?? dayPage.layouts[0];
  const newId = String(dayPage.nextLayoutId);
  const copy: DayLayoutDef = {...from, id: newId, name: `Copy of ${from.name}`.slice(0, MAX_LAYOUT_NAME)};
  return {dayPage: {...dayPage, layouts: [...dayPage.layouts, copy], nextLayoutId: dayPage.nextLayoutId + 1}, id: newId};
}

/** Removes layout `id`; its weekdays go to the first remaining layout. Null for the last one. */
export function deleteLayout(dayPage: DayPageSettings, id: string): DayPageSettings | null {
  const layouts = dayPage.layouts.filter(l => l.id !== id);
  if (layouts.length === 0 || layouts.length === dayPage.layouts.length) {return null;}
  const weekdays = dayPage.weekdays.map(w => (w === id ? layouts[0].id : w)) as Weekdays;
  return {...dayPage, layouts, weekdays};
}

/**
 * A folder as typed, made a clean relative path inside `Note/` (notes live there): slashes
 * trimmed and collapsed. Null when it leaves `Note/` or climbs (`..`).
 */
export function normaliseDayFolder(input: string): string | null {
  const parts = input.trim().replace(/\\/g, '/').split('/').map(p => p.trim()).filter(p => p.length > 0);
  if (parts.length < 2 || parts[0] !== 'Note' || parts.some(p => p === '.' || p === '..')) {return null;}
  return parts.join('/');
}

/** The folder's absolute path under the internal storage root. */
export function dayFolderPath(dayPage: Pick<DayPageSettings, 'folder'>, internalRoot: string): string {
  return `${internalRoot.replace(/\/+$/, '')}/${dayPage.folder}`;
}

/** The replace modes as Settings shows them. */
export const REPLACE_MODE_LABELS: Record<ReplaceMode, string> = {dot: 'On a dot', immediate: 'Immediately', onOpen: 'When Kept opens'};

/** Where printed todos come from, as Settings shows it. */
export const PRINT_FROM_LABELS: Record<PrintFrom, string> = {next: 'Next', due: 'Due only', none: 'Nothing'};
