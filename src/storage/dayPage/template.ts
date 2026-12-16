/**
 * The day page's background template (docs/dev/history/technical-design-day-page.md §3.2, R3):
 * `MyStyle/kept-gtd/day-page-a5x-v<version>.png`, drawn by the plugin from the zone map. Drawn
 * when the file of the current version is missing, or when the user asks (Settings → Day page →
 * Redraw template). A template of an older version stays where it is: pages made with it keep
 * their background, and Kept deletes nothing on its own.
 */
import {templateSpec, TEMPLATE_VERSION} from '../../domain/dayPage/layout';
import {MYSTYLE_FOLDER} from '../../supernote/devicePaths';
import {renderDayTemplate} from '../../supernote/dayTemplateNative';
import {fileExists} from '../../supernote/fileSystem';
import {log} from '../../utils/log';

/** The template's folder: next to Kept's downloads, where MyStyle lists it. */
export const TEMPLATE_FOLDER = `${MYSTYLE_FOLDER}/kept-gtd`;

/** The template file of the current version. */
export function templatePath(): string {
  return `${TEMPLATE_FOLDER}/day-page-a5x-v${TEMPLATE_VERSION}.png`;
}

/** Makes sure the current template exists (drawn when missing, or always with `redraw`); returns its path. */
export async function ensureTemplate(options: {redraw?: boolean} = {}): Promise<{path: string; drawn: boolean}> {
  const path = templatePath();
  if (!options.redraw && (await fileExists(path))) {
    return {path, drawn: false};
  }
  const bytes = await renderDayTemplate(templateSpec(), path);
  log('dayPage template: drawn', `version=${TEMPLATE_VERSION}`, `bytes=${bytes}`, `redraw=${!!options.redraw}`);
  return {path, drawn: true};
}
