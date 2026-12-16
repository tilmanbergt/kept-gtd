/**
 * Files a recognised day-page row (docs/dev/history/technical-design-day-page.md §3.2, §3.4;
 * requirements R10, R10b, R13; D2, D3): a todo to the Project or Area its abbreviation tag names,
 * else the Inbox, with `[source:: <note>@<day>]`; a meeting from the schedule at its snapped times,
 * with no source (Q2). A re-commit updates the row's item instead of adding a second - where it
 * is, or moved to the Project or Area a newly written abbreviation names (`entryMove`).
 *
 * Headless-safe: it runs while Kept's view may be closed. The cache is built when missing, and the
 * target file is read fresh first, so the write builds on what is on disk; a clash with an outside
 * edit is never asked about here (no UI answers, `askWriteConflict` keeps the file) - the row
 * fails and the write window retries it with the normal dialog. Every write goes through
 * storage/itemMutations.ts.
 */
import {resolveAbbrevFileTarget} from '../../domain/abbrev';
import {daySourceKey} from '../../domain/dayPage/pageRef';
import type {ItemRef, Row} from '../../domain/dayPage/rows';
import {Destination} from '../../domain/destination';
import {removeTagFromText} from '../../domain/markdown';
import {applySource, sourceKey} from '../../domain/provenance';
import {GtdParaSettings, resolvePaths} from '../../domain/settings';
import {Meeting, Task} from '../../domain/types';
import {readTextFile} from '../../supernote/fileSystem';
import {log} from '../../utils/log';
import {
  applyInboxRawContent,
  applyItemRawContent,
  findCachedItem,
  getCachedData,
  getCachedInbox,
  refreshCache,
  reloadCachedInbox,
  setCachedInbox,
} from '../dataCache';
import {
  addMeetingToDestination,
  addTaskToDestination,
  applyTaskEdit,
  buildMeeting,
  buildTask,
  InboxContext,
  MutationResult,
  mutateEntryMeetings,
  mutateEntryTasks,
} from '../itemMutations';
import {dataFilePath} from '../projectFile';
import {EntryMoveUi, itemTarget, moveMeeting, moveTask} from '../entryMove';
import {normalizeLineEndings} from '../../domain/markdown';

/**
 * Moves run without a screen: an item with a note of its own would need the user to confirm moving
 * the note, so such a move is declined (the item is updated where it is); nothing is reported.
 */
const HEADLESS_MOVE: EntryMoveUi = {confirm: async () => false, done: () => undefined};

async function context(settings: GtdParaSettings): Promise<{ctx: InboxContext; base: string}> {
  const cache = getCachedData() ?? (await refreshCache(settings));
  if (!getCachedInbox()) await reloadCachedInbox(cache.paths.inboxFolder);
  return {ctx: {inbox: getCachedInbox(), inboxPath: cache.paths.inboxFolder}, base: cache.paths.base};
}

/** Reads the owner's file and takes it into the cache when it changed outside Kept (the "fresh read"). */
async function freshen(owner: ItemRef['owner'], path: string): Promise<void> {
  const disk = normalizeLineEndings((await readTextFile(dataFilePath(owner, path))) ?? '');
  if (!disk) return;
  if (owner === 'inbox') {
    if (getCachedInbox()?.rawContent !== disk) applyInboxRawContent(disk);
  } else if (findCachedItem(path)?.rawContent !== disk) {
    applyItemRawContent(path, disk);
  }
}

function destinationOf(ref: Pick<ItemRef, 'owner' | 'path'>, name: string): Destination {
  return ref.owner === 'inbox' ? {type: 'inbox'} : {type: 'item', kind: ref.owner, name, path: ref.path};
}

function take(result: MutationResult): void {
  if (result.nextInbox) setCachedInbox(result.nextInbox);
}

function tasksOf(ref: ItemRef): Task[] {
  return (ref.owner === 'inbox' ? getCachedInbox()?.tasks : findCachedItem(ref.path)?.tasks) ?? [];
}

function meetingsOf(ref: ItemRef): Meeting[] {
  return (ref.owner === 'inbox' ? getCachedInbox()?.meetings : findCachedItem(ref.path)?.meetings) ?? [];
}

/** The one todo of the owner with the row's day source that no other row of that day holds (`others`), or -1. */
function bySourceIndex(item: ItemRef, daySource: string, others: string[]): number {
  const found = tasksOf(item).map((t, i) => ({t, i})).filter(({t}) => t.fields.source === daySource && !others.includes(t.text));
  return found.length === 1 ? found[0].i : -1;
}

/** Where the row's todo is: by its text as Kept wrote it, else (renamed in Kept since) by its day source. -1: gone. */
function taskIndexOf(item: ItemRef, daySource: string | null, others: string[]): number {
  const byText = tasksOf(item).findIndex(t => t.text === item.text);
  return byText >= 0 || !daySource ? byText : bySourceIndex(item, daySource, others);
}

/**
 * Writes the row's todo or meeting and returns where it is now. `others`: the texts of the items
 * of the day's other rows, so a renamed todo is found again without taking another row's.
 */
export async function fileRow(settings: GtdParaSettings, row: Row, text: string, others: string[] = []): Promise<ItemRef> {
  const {ctx, base} = await context(settings);
  const items = getCachedData()?.items ?? [];
  const inboxRef = {owner: 'inbox' as const, path: resolvePaths(settings).inboxFolder};
  // The abbreviation names where the item belongs - also on a re-commit or a page edit, which then
  // moves it there; it is left out of the text, as in Quick Add.
  const target = resolveAbbrevFileTarget(text, items, null);
  const written = target ? removeTagFromText(text, target.tag).trim() : text;
  const elsewhere = (update: ItemRef) => (target && target.path !== update.path ? itemTarget(target) : null);

  if (row.kind === 'todo') {
    const noteKey = sourceKey(row.notePath, base) ?? '';
    const line = noteKey ? applySource(written, daySourceKey(noteKey, row.date)) : written;
    const update = row.item?.kind === 'task' ? row.item : null;
    if (update) {
      await freshen(update.owner, update.path);
      const index = taskIndexOf(update, noteKey ? daySourceKey(noteKey, row.date) : null, others);
      if (index >= 0) {
        const stored = tasksOf(update)[index];
        const next = applyTaskEdit(stored, line, stored.linkedFile);
        const to = elsewhere(update);
        if (to && target) {
          const moved = await moveTask({kind: update.owner, path: update.path}, index, next, to, HEADLESS_MOVE);
          if (moved) {
            log('dayPage filing: todo moved', update.owner, '->', target.kind);
            return {owner: target.kind, path: target.path, kind: 'task', text: moved.text};
          }
        }
        take(await mutateEntryTasks({item: {kind: update.owner, path: update.path}, taskIndex: index, task: stored}, tasks => tasks.map((t, i) => (i === index ? next : t)), {...ctx, inbox: getCachedInbox()}));
        log('dayPage filing: todo updated', update.owner);
        return {...update, text: next.text};
      }
    }
    const ref = target ? {owner: target.kind, path: target.path} : inboxRef;
    await freshen(ref.owner, ref.path);
    const task = buildTask(line);
    take(await addTaskToDestination(task, destinationOf(ref, target?.name ?? ''), {...ctx, inbox: getCachedInbox()}));
    log('dayPage filing: todo filed', ref.owner);
    return {...ref, kind: 'task', text: task.text};
  }

  const fields = {title: written, date: row.date, time: row.start ?? '', endTime: row.end ?? ''};
  const update = row.item?.kind === 'meeting' ? row.item : null;
  if (update) {
    await freshen(update.owner, update.path);
    const index = meetingsOf(update).findIndex(m => m.title === update.text && m.date === row.date);
    if (index >= 0) {
      const stored = meetingsOf(update)[index];
      const next: Meeting = {...stored, ...buildMeeting(fields), notePath: stored.notePath, linkedFile: stored.linkedFile};
      const to = elsewhere(update);
      if (to && target) {
        const moved = await moveMeeting({kind: update.owner, path: update.path}, index, next, to, HEADLESS_MOVE);
        if (moved) {
          log('dayPage filing: meeting moved', update.owner, '->', target.kind);
          return {owner: target.kind, path: target.path, kind: 'meeting', text: moved.title};
        }
      }
      take(await mutateEntryMeetings({item: {kind: update.owner, path: update.path}, meetingIndex: index, meeting: stored}, ms => ms.map((m, i) => (i === index ? next : m)), {...ctx, inbox: getCachedInbox()}));
      log('dayPage filing: meeting updated', update.owner);
      return {...update, text: next.title};
    }
  }
  const ref = target ? {owner: target.kind, path: target.path} : inboxRef;
  await freshen(ref.owner, ref.path);
  const meeting = buildMeeting(fields);
  take(await addMeetingToDestination(meeting, destinationOf(ref, target?.name ?? ''), {...ctx, inbox: getCachedInbox()}));
  log('dayPage filing: meeting filed', ref.owner);
  return {...ref, kind: 'meeting', text: meeting.title};
}

/** Whether the row's item still reads as Kept wrote it (R17: an edit on the page is taken only then). */
export async function itemAsWritten(settings: GtdParaSettings, item: ItemRef, date: string): Promise<boolean> {
  await context(settings);
  await freshen(item.owner, item.path);
  return item.kind === 'task' ? tasksOf(item).some(t => t.text === item.text) : meetingsOf(item).some(m => m.title === item.text && m.date === date);
}

/**
 * Kept's own version of a row's item after it was changed in Kept (R17: Kept wins, its text goes
 * back into the row's text box): a todo by its day source among the todos no other row of that day
 * holds, a meeting by its day and start. Null unless exactly one matches.
 */
export async function keptVersion(settings: GtdParaSettings, row: Row, otherTexts: string[]): Promise<ItemRef | null> {
  if (!row.item) return null;
  const {base} = await context(settings);
  const item = row.item;
  await freshen(item.owner, item.path);
  if (item.kind === 'meeting') {
    const found = meetingsOf(item).filter(m => m.date === row.date && m.time === (row.start ?? ''));
    return found.length === 1 ? {...item, text: found[0].title} : null;
  }
  const noteKey = sourceKey(row.notePath, base);
  if (!noteKey) return null;
  const index = bySourceIndex(item, daySourceKey(noteKey, row.date), otherTexts);
  return index >= 0 ? {...item, text: tasksOf(item)[index].text} : null;
}
