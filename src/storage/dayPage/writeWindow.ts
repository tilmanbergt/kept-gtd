/**
 * The day page's write window (docs/dev/history/technical-design-day-page.md §5.2, R16): when
 * Kept's view opens over a day note, today's page gets Kept's printed elements again (header,
 * meetings in their hours, printed todos). Page writes need the day note to be the open note;
 * opened from any other note, nothing is written. Past and future pages stay as they were.
 */
import {modulesOf} from '../../domain/features';
import {dayPageOf} from '../../domain/dayPage/dayPageSettings';
import {yearOf} from '../../domain/dayPage/pageRef';
import {todayIso} from '../../domain/meetingTime';
import {normalizeNotePath} from '../../domain/returnContext';
import {GtdParaSettings} from '../../domain/settings';
import {errorMessage} from '../../utils/errorMessage';
import {log, logError} from '../../utils/log';
import {dayNotePath, findDayPage} from './dayNote';
import {writePrinted} from './refresh';

/** After the cache is fresh: rewrites today's printed elements when today's day note is open. */
export async function refreshDayPageOnOpen(settings: GtdParaSettings, currentPath: string | null, now: Date = new Date()): Promise<boolean> {
  if (!modulesOf(settings).dayPage || !currentPath) return false;
  const dayPage = dayPageOf(settings);
  const today = todayIso(now);
  if (normalizeNotePath(currentPath) !== normalizeNotePath(dayNotePath(dayPage, yearOf(today)))) return false;
  try {
    const ref = await findDayPage(dayPage, today);
    if (!ref) return false;
    await writePrinted(settings, dayPage, ref, {now, inOpenNote: true});
    log('dayPage: refreshed on open', `page=${ref.page}`);
    return true;
  } catch (e) {
    logError('dayPage: refresh on open failed', errorMessage(e));
    return false;
  }
}
