/**
 * The day page's write window (docs/dev/history/technical-design-day-page.md §5.2, R16, R17): when
 * Kept's view opens over a day note, that note's rows are brought up to date (capture.ts
 * runWriteWindow: cut-off and failed rows run again, pending colours and replacements, text-box
 * edits read back) and today's page gets Kept's printed elements again (header, meetings in their
 * hours, printed todos). Page writes need the day note to be the open note; opened from any other
 * note, nothing is written. A text-box edit not taken leaves a notice for the status line.
 */
import {modulesOf} from '../../domain/features';
import {dayPageOf} from '../../domain/dayPage/dayPageSettings';
import {isDayNotePath} from '../../domain/dayPage/pageRef';
import {todayIso} from '../../domain/meetingTime';
import {normalizeNotePath} from '../../domain/returnContext';
import {GtdParaSettings} from '../../domain/settings';
import {INTERNAL_STORAGE} from '../../supernote/devicePaths';
import {errorMessage} from '../../utils/errorMessage';
import {log, logError} from '../../utils/log';
import {runWriteWindow, WindowResult} from './capture';
import {findDayPage} from './dayNote';
import {writePrinted} from './refresh';

let notice: string | null = null;
const listeners = new Set<() => void>();

/** The write window's message for the status line, or null. */
export function getDayPageNotice(): string | null {
  return notice;
}

export function subscribeDayPageNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearDayPageNotice(): void {
  setNotice(null);
}

function setNotice(next: string | null): void {
  notice = next;
  listeners.forEach(l => l());
}

/** R17's line: "1 edit on the page not taken: changed in Kept". */
export function noticeOf(result: WindowResult): string | null {
  const n = result.editsNotTaken;
  return n > 0 ? `${n} ${n === 1 ? 'edit' : 'edits'} on the page not taken: changed in Kept` : null;
}

/** After the cache is fresh: the write window, when a day note is open. True when it ran. */
export async function refreshDayPageOnOpen(settings: GtdParaSettings, currentPath: string | null, now: Date = new Date()): Promise<boolean> {
  if (!modulesOf(settings).dayPage || !currentPath) return false;
  const dayPage = dayPageOf(settings);
  const path = normalizeNotePath(currentPath);
  if (!isDayNotePath(path, `${INTERNAL_STORAGE}/${dayPage.folder}`)) return false;
  const today = todayIso(now);
  try {
    const printToday = async () => {
      const ref = await findDayPage(dayPage, today);
      if (!ref || normalizeNotePath(ref.path) !== path) return;
      await writePrinted(settings, dayPage, ref, {now, inOpenNote: true});
      log('dayPage: refreshed on open', `page=${ref.page}`);
    };
    const result = await runWriteWindow(settings, path, today, printToday);
    const text = noticeOf(result);
    if (text) setNotice(text);
    return true;
  } catch (e) {
    logError('dayPage: write window failed', errorMessage(e));
    return false;
  }
}
