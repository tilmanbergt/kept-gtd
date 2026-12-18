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
import type {PxRect} from '../domain/marks';
import {rectOfRecognizeResult, sameStroke} from '../domain/penCoordinates';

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
 * (`staleManagedNums`). In the open note page-level, elsewhere file-level. Returns how many
 * elements the page had and how many were deleted.
 */
export async function deleteManaged(
  path: string,
  page: number,
  isOurs: (userData: string | null | undefined) => boolean,
  inOpenNote = false,
): Promise<{total: number; deleted: number}> {
  const existing = await getElements(page, path);
  const stale = staleManagedNums(existing, isOurs);
  if (stale.length > 0) {
    if (inOpenNote) {
      await pageLevel('deletePageElements', () => PluginCommAPI.deletePageElements(stale, page, null));
    } else {
      await deleteElements(path, page, stale);
    }
  }
  return {total: existing.length, deleted: stale.length};
}

async function pageLevel(name: string, call: () => Promise<unknown>): Promise<void> {
  const {error} = await retryOnBusy(async () => {
    const res = (await call()) as SdkResponse<unknown>;
    return res?.success && res.result !== false ? null : `${name}: ${errText(res, 'failed')}`;
  });
  if (error) {throw new Error(error);}
}

/**
 * Replaces the elements under the marker `prefix` on `page` by `elements`, inserted in one call so
 * a failure can't leave half a set. The user's own elements stay. In the note open in the host
 * (`inOpenNote`) page-level calls between two saves: without the save before, NOTE sometimes
 * didn't draw inserted elements (Manuscript's device finding, supernote-host-facts.md).
 */
export async function replaceManaged(
  path: string,
  page: number,
  prefix: string,
  elements: Element[],
  inOpenNote = false,
): Promise<{deleted: number; inserted: number}> {
  if (inOpenNote) {await saveNote();}
  const {deleted} = await deleteManaged(path, page, userData => isManaged(userData, prefix), inOpenNote);
  if (elements.length > 0) {
    if (inOpenNote) {
      await pageLevel('insertPageElements', () => PluginCommAPI.insertPageElements(elements, page, null));
    } else {
      await insertElements(path, page, elements);
    }
  }
  if (inOpenNote) {await saveNote();}
  log('pageEdits: replaced', `page=${page}`, `deleted=${deleted}`, `inserted=${elements.length}`, inOpenNote ? 'open note' : 'file');
  return {deleted, inserted: elements.length};
}

/**
 * Gives stroke `num` on `page` another pen colour (the day page's box feedback, §4 step 3): the
 * user's own stroke, read from the page and modified; in the open note saved right after. Null
 * when it worked, else why not. Never throws.
 */
export async function restyleStroke(path: string, page: number, num: number, rect: PxRect | null, penColor: number, inOpenNote: boolean): Promise<string | null> {
  try {
    const elements = (await getElements(page, path)) as unknown as SdkElement[];
    // Numbers change when Kept replaced a row on the page: the stroke is found by its place.
    const byPlace = rect ? strokesAt(elements, [rect]) : [];
    const stroke = byPlace.length === 1 ? byPlace[0] : elements.find(el => el.numInPage === num);
    if (!stroke?.stroke) {return 'stroke not found';}
    if (stroke.stroke.penColor === penColor) {return null;}
    stroke.stroke.penColor = penColor;
    const {error} = await modifyElements(path, page, [stroke], inOpenNote);
    if (error) {return error;}
    if (inOpenNote && !(await saveNote())) {return 'save failed';}
    return null;
  } catch (e) {
    return errorMessage(e);
  }
}

/** The pen strokes among `elements` that stand at one of `rects` (`sameStroke`); a place two strokes match is skipped. */
export function strokesAt(elements: SdkElement[], rects: PxRect[]): SdkElement[] {
  const strokes = elements.filter(el => el.type === 0);
  return rects.flatMap(rect => {
    const hits = strokes.filter(el => {
      const at = rectOfRecognizeResult((el as {recognizeResult?: unknown}).recognizeResult);
      return at !== null && sameStroke(at, rect);
    });
    return hits.length === 1 ? hits : [];
  });
}

/**
 * Replaces the user's strokes at `rects` on `page` of the open note by `elements` (the day page's
 * typed row, §5.1): save, find the strokes by place (numbers change), delete them, insert, save.
 * Throws when a step fails; nothing is inserted when the delete failed.
 */
export async function replaceStrokes(page: number, path: string, rects: PxRect[], elements: Element[]): Promise<{deleted: number; inserted: number}> {
  await saveNote();
  const found = strokesAt((await getElements(page, path)) as unknown as SdkElement[], rects);
  const nums = found.map(el => el.numInPage);
  if (nums.length > 0) {
    await pageLevel('deletePageElements', () => PluginCommAPI.deletePageElements(nums, page, null));
  }
  if (elements.length > 0) {
    await pageLevel('insertPageElements', () => PluginCommAPI.insertPageElements(elements, page, null));
  }
  if (!(await saveNote())) {logWarn('pageEdits: save after replacing strokes failed', `page=${page}`);}
  log('pageEdits: strokes replaced', `page=${page}`, `wanted=${rects.length}`, `deleted=${nums.length}`, `inserted=${elements.length}`);
  return {deleted: nums.length, inserted: elements.length};
}
