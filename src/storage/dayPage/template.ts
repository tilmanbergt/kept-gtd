/**
 * The day page's background templates and the layout registry
 * (docs/dev/history/technical-design-day-page-layouts.md §3.3, L5):
 *
 * - one template per layout version, `MyStyle/kept-gtd/day-page-<code>.png`, drawn by the plugin
 *   from the layout when the file is missing;
 * - the registry `<private data>/day-page/layouts.json`, `code → layout values`, written before a
 *   page with that template is made. It holds the legacy `a5x-v1` from the start and never loses
 *   an entry, so a page is read with the grid it was made with - even after its template file was
 *   removed.
 *
 * A template of an older layout stays where it is: pages made with it keep their background.
 * Unused ones go only through Settings → Note setups → Day page → Remove unused… (templateCleanup.ts).
 */
import {computeLayout, DayLayoutValues, layoutCode, LEGACY_CODE, LEGACY_V1, normaliseLayoutValues, templateSpec} from '../../domain/dayPage/layout';
import {MYSTYLE_FOLDER} from '../../supernote/devicePaths';
import {renderDayTemplate} from '../../supernote/dayTemplateNative';
import {fileExists, getPrivateDataDir, readTextFile, writeTextFile} from '../../supernote/fileSystem';
import {errorMessage} from '../../utils/errorMessage';
import {log, logWarn} from '../../utils/log';

/** The templates' folder: next to Kept's downloads, where MyStyle lists it. */
export const TEMPLATE_FOLDER = `${MYSTYLE_FOLDER}/kept-gtd`;
const REGISTRY_VERSION = 1;

/** The template file of a layout code. */
export function templatePath(code: string): string {
  return `${TEMPLATE_FOLDER}/day-page-${code}.png`;
}

/** The layout code in a template's name (`…/day-page-<code>.png`, with or without folder and extension), or null. */
export function codeOfTemplateName(name: string): string | null {
  const base = name.slice(name.replace(/\\/g, '/').lastIndexOf('/') + 1).replace(/\.png$/i, '');
  const m = /^day-page-([a-z0-9-]+)$/i.exec(base);
  return m ? m[1] : null;
}

let registry: Map<string, DayLayoutValues> | null = null;

async function registryPath(): Promise<string> {
  return `${await getPrivateDataDir()}/day-page/layouts.json`;
}

async function loadRegistry(): Promise<Map<string, DayLayoutValues>> {
  if (registry) {return registry;}
  const map = new Map<string, DayLayoutValues>([[LEGACY_CODE, LEGACY_V1]]);
  try {
    const text = await readTextFile(await registryPath());
    const parsed = text ? (JSON.parse(text) as {version?: number; layouts?: Record<string, unknown>}) : null;
    for (const [code, values] of Object.entries(parsed?.layouts ?? {})) {
      if (code !== LEGACY_CODE) {map.set(code, normaliseLayoutValues(values));}
    }
  } catch (e) {
    logWarn('dayPage registry: unreadable, only the legacy layout known', errorMessage(e));
  }
  registry = map;
  return map;
}

/** The values a layout code stands for, or null when the registry doesn't know it. */
export async function valuesOfCode(code: string): Promise<DayLayoutValues | null> {
  return (await loadRegistry()).get(code) ?? null;
}

/** Every code the registry knows (the cleanup's view of Kept's layouts). */
export async function registeredCodes(): Promise<string[]> {
  return [...(await loadRegistry()).keys()];
}

/** Adds `values` under `code` and writes the registry when it is new. Throws when the write fails. */
async function register(code: string, values: DayLayoutValues): Promise<void> {
  const map = await loadRegistry();
  if (map.has(code)) {return;}
  map.set(code, values);
  const layouts = Object.fromEntries([...map.entries()].filter(([c]) => c !== LEGACY_CODE));
  try {
    await writeTextFile(await registryPath(), JSON.stringify({version: REGISTRY_VERSION, layouts}));
  } catch (e) {
    map.delete(code);
    throw e;
  }
  log('dayPage registry: layout added', code, `layouts=${map.size}`);
}

/**
 * Makes sure the template of `values` exists and the registry knows it (registered first, then
 * drawn when missing); returns its path and code.
 */
export async function ensureTemplate(values: DayLayoutValues, options: {redraw?: boolean} = {}): Promise<{path: string; code: string; drawn: boolean}> {
  const code = layoutCode(values);
  const path = templatePath(code);
  await register(code, values);
  if (!options.redraw && (await fileExists(path))) {
    return {path, code, drawn: false};
  }
  const bytes = await renderDayTemplate(templateSpec(computeLayout(values)), path);
  log('dayPage template: drawn', code, `bytes=${bytes}`);
  return {path, code, drawn: true};
}

/** Forgets the registry read (tests; a profile switch reads it again). */
export function forgetTemplateRegistry(): void {
  registry = null;
}
