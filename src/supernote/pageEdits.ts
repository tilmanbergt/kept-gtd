/**
 * Changing what is on a note page: modify elements, save the open note, and replace the elements
 * Kept wrote (found by their `userData` marker) with a fresh set
 * (docs/dev/history/technical-design-day-page.md §2.3). Used by the mark icons, the Note setups'
 * page content and the day page.
 *
 * Rules from the lasso spike (docs/dev/history/technical-design-lasso-0.8.md §3.8): a busy note
 * answers error 105, so a change is tried once more after a short wait; in the note open in the
 * host page-level calls and a save, any other file file-level calls. `saveCurrentNote` can answer
 * `success: true` with `result: false`, which is a failed save.
 */
import {PluginCommAPI, PluginFileAPI, PluginNoteAPI} from 'sn-plugin-lib';
import {isManaged} from '../domain/managedElements';
import {staleManagedNums} from '../domain/noteFindability';
import {errorMessage} from '../utils/errorMessage';
import {log, logWarn} from '../utils/log';
import {deleteElements, Element, getElements, insertElements} from './noteFileApi';
import {errText, SdkElement, SdkResponse, sleep} from './sdkElements';

/** How long to wait before the one retry after error 105 (note busy). */
const BUSY_RETRY_MS = 500;

/** Runs `attempt` (null = done, else the error text) and once more after error 105. */
export async function retryOnBusy(attempt: () => Promise<string | null>): Promise<{error: string | null; retried: boolean}> {
  let error: string | null;
  try {
    error = await attempt();
  } catch (e) {
    error = errorMessage(e);
  }
  if (!error || !error.includes('105')) {return {error, retried: false};}
  await sleep(BUSY_RETRY_MS);
  try {
    return {error: await attempt(), retried: true};
  } catch (e) {
    return {error: errorMessage(e), retried: true};
  }
}

/**
 * Modifies `elements` (read from the page, changed in place) on `page`: page-level in the open
 * note, file-level in any other file. Never throws; `error` is null when it worked.
 */
export async function modifyElements(
  path: string,
  page: number,
  elements: SdkElement[],
  inOpenNote: boolean,
): Promise<{error: string | null; retried: boolean}> {
  return retryOnBusy(async () => {
    const res = inOpenNote
      ? ((await PluginCommAPI.modifyPageElements(elements, page, null)) as SdkResponse<unknown>)
      : ((await PluginFileAPI.modifyElements(path, page, elements)) as SdkResponse<unknown>);
    return res?.success && res.result !== false ? null : 'modify: ' + errText(res, 'failed');
  });
}

/** Saves the note open in the host. False when the host says it didn't save. Never throws. */
export async function saveNote(): Promise<boolean> {
  try {
    const r = (await PluginNoteAPI.saveCurrentNote()) as SdkResponse<boolean>;
    return !!r?.success && r.result !== false;
  } catch (e) {
    logWarn('pageEdits: saveCurrentNote threw', errorMessage(e));
    return false;
  }
}

/**
 * Deletes every element on `page` that `isOurs` claims, and titles that cover only those
 * (`staleManagedNums`). Returns how many elements the page had and how many were deleted.
 */
export async function deleteManaged(
  path: string,
  page: number,
  isOurs: (userData: string | null | undefined) => boolean,
): Promise<{total: number; deleted: number}> {
  const existing = await getElements(page, path);
  const stale = staleManagedNums(existing, isOurs);
  if (stale.length > 0) {
    await deleteElements(path, page, stale);
  }
  return {total: existing.length, deleted: stale.length};
}

/**
 * Replaces the elements under the marker `prefix` on `page` by `elements`, inserted in one call so
 * a failure can't leave half a set. The user's own elements stay.
 */
export async function replaceManaged(path: string, page: number, prefix: string, elements: Element[]): Promise<{deleted: number; inserted: number}> {
  const {deleted} = await deleteManaged(path, page, userData => isManaged(userData, prefix));
  if (elements.length > 0) {
    await insertElements(path, page, elements);
  }
  log('pageEdits: replaced', `page=${page}`, `deleted=${deleted}`, `inserted=${elements.length}`);
  return {deleted, inserted: elements.length};
}
