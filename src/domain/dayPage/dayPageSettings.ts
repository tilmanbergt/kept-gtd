/**
 * The day page's settings (docs/dev/history/technical-design-day-page.md §8): where the yearly
 * notes live, when ink is replaced by text, how many todos are printed, and whether Kept restyles
 * the commit stroke. Stored as `settings.dayPage`, per profile; a missing or malformed key reads
 * as its default, so stored settings without the map need no migration. Pure.
 */

/** When a committed row's ink is replaced by a text box (R9). */
export type ReplaceMode = 'dot' | 'immediate' | 'onOpen';

export interface DayPageSettings {
  /** The yearly notes' folder below the internal storage, `Note/Days`. */
  folder: string;
  replaceMode: ReplaceMode;
  /** How many of Daily's todos a page prints (0-5). */
  printedTodos: number;
  /** Restyle the commit stroke dark grey, black, light grey; off changes no element. */
  colourFeedback: boolean;
}

export const DEFAULT_DAY_PAGE: DayPageSettings = {folder: 'Note/Days', replaceMode: 'dot', printedTodos: 5, colourFeedback: true};

const MODES: readonly ReplaceMode[] = ['dot', 'immediate', 'onOpen'];

/** The settings with every missing or malformed key filled from DEFAULT_DAY_PAGE. */
export function dayPageOf(settings: {dayPage?: unknown} | null | undefined): DayPageSettings {
  const raw = settings?.dayPage && typeof settings.dayPage === 'object' ? (settings.dayPage as Record<string, unknown>) : {};
  const folder = typeof raw.folder === 'string' ? normaliseDayFolder(raw.folder) : null;
  const printed = typeof raw.printedTodos === 'number' && Number.isFinite(raw.printedTodos) ? Math.round(raw.printedTodos) : NaN;
  return {
    folder: folder ?? DEFAULT_DAY_PAGE.folder,
    replaceMode: MODES.includes(raw.replaceMode as ReplaceMode) ? (raw.replaceMode as ReplaceMode) : DEFAULT_DAY_PAGE.replaceMode,
    printedTodos: printed >= 0 && printed <= 5 ? printed : DEFAULT_DAY_PAGE.printedTodos,
    colourFeedback: typeof raw.colourFeedback === 'boolean' ? raw.colourFeedback : DEFAULT_DAY_PAGE.colourFeedback,
  };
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
