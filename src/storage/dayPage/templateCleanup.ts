/**
 * Unused day templates (docs/dev/history/technical-design-day-page-layouts.md §3.6, L16, L17).
 *
 * `scanTemplates` reads only: the files `MyStyle/kept-gtd/day-page-*.png`, and which of them are in
 * use - the template of every day page from 14 days ago on (found by keyword in this year's note,
 * and last year's while that window reaches into it) plus the templates of the current layouts.
 * `removeTemplates` deletes the given unused ones after the caller asked; the native side refuses
 * anything but a day template. The Days notes themselves are never listed and never deleted.
 *
 * The log gets counts and codes only.
 */
import {DayPageSettings, valuesOf} from '../../domain/dayPage/dayPageSettings';
import {layoutCode} from '../../domain/dayPage/layout';
import {yearOf} from '../../domain/dayPage/pageRef';
import {addDaysIso} from '../../domain/period';
import {deleteDayTemplate, fileExists, listFolderEntries} from '../../supernote/fileSystem';
import {getNotePageTemplate} from '../../supernote/noteFileApi';
import {ensureFileDeletePermission} from '../../supernote/pluginPermissions';
import {errorMessage} from '../../utils/errorMessage';
import {log, logWarn} from '../../utils/log';
import {dayNotePath, dayPagesOf} from './dayNote';
import {codeOfTemplateName, TEMPLATE_FOLDER} from './template';

/** How far back a day page keeps its template "in use". */
export const IN_USE_DAYS = 14;

export interface TemplateScan {
  /** Template paths used by a recent page or a current layout. */
  inUse: string[];
  /** Template paths nothing recent uses: what Remove unused… offers. */
  unused: string[];
}

/** Every `day-page-*.png` in the templates' folder (none when it is missing or unreadable). */
async function templateFiles(): Promise<{path: string; code: string}[]> {
  try {
    const entries = await listFolderEntries(TEMPLATE_FOLDER);
    return entries
      .filter(e => !e.isFolder && /^day-page-.+\.png$/i.test(e.name))
      .map(e => ({path: e.path, code: codeOfTemplateName(e.name) ?? ''}))
      .filter(f => f.code !== '');
  } catch (e) {
    logWarn('dayPage cleanup: listing the templates failed', errorMessage(e));
    return [];
  }
}

/** The codes of the templates of `path`'s day pages dated `from` or later. */
async function recentPageCodes(path: string, from: string): Promise<string[]> {
  if (!(await fileExists(path))) {return [];}
  const codes: string[] = [];
  for (const [date, page] of await dayPagesOf(path, true)) {
    if (date < from) {continue;}
    const name = await getNotePageTemplate(path, page);
    const code = name ? codeOfTemplateName(name) : null;
    if (code) {codes.push(code);}
  }
  return codes;
}

/** Which day templates are in use and which are not (§3.6). Reads only. */
export async function scanTemplates(dayPage: DayPageSettings, today: string): Promise<TemplateScan> {
  const from = addDaysIso(today, -IN_USE_DAYS);
  const years = yearOf(from) < yearOf(today) ? [yearOf(from), yearOf(today)] : [yearOf(today)];
  const used = new Set(dayPage.layouts.map(l => layoutCode(valuesOf(l))));
  for (const year of years) {
    try {
      (await recentPageCodes(dayNotePath(dayPage, year), from)).forEach(code => used.add(code));
    } catch (e) {
      // Unknown use: nothing of this note's templates may be offered for removal.
      logWarn('dayPage cleanup: reading a day note failed, nothing offered', errorMessage(e));
      return {inUse: (await templateFiles()).map(f => f.path), unused: []};
    }
  }
  const files = await templateFiles();
  const scan = {inUse: files.filter(f => used.has(f.code)).map(f => f.path), unused: files.filter(f => !used.has(f.code)).map(f => f.path)};
  log('dayPage cleanup: scanned', `inUse=${scan.inUse.length}`, `unused=${scan.unused.length}`);
  return scan;
}

/**
 * Deletes `paths` (the unused templates the user confirmed), after one FILE:DELETE request with
 * `reason`. Returns how many went; throws when the permission is refused or nothing could go.
 */
export async function removeTemplates(paths: string[], reason: string): Promise<number> {
  if (paths.length === 0) {return 0;}
  if (!(await ensureFileDeletePermission(reason))) {
    log('dayPage cleanup: delete permission not granted, nothing removed');
    throw new Error('the Supernote did not allow deleting files');
  }
  let done = 0;
  let firstError: string | null = null;
  for (const path of paths) {
    try {
      await deleteDayTemplate(path);
      done++;
    } catch (e) {
      firstError = firstError ?? errorMessage(e).replace(/\/storage\/\S+/g, '…');
    }
  }
  log('dayPage cleanup: removed', `${done}/${paths.length}`);
  if (done === 0 && firstError) {throw new Error(firstError);}
  return done;
}
