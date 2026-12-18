/**
 * The Page pill's state and actions for one date
 * (docs/dev/history/technical-design-day-page.md §3.3, §5.2, R14, R15, D7): whether the day's
 * page exists, whether Kept was opened from it, `open()` (today's page: Kept's printed elements
 * brought up to date first, then the page opens) and `start()` ("+ Page": the page, and its
 * yearly note when missing, are created with Kept's elements on it). Messages go to the status
 * line; the pill itself only shows the state.
 */
import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import {DayPageSettings, dayPageOf, layoutForDate, valuesOf} from '../../domain/dayPage/dayPageSettings';
import {dayNoteName, yearOf} from '../../domain/dayPage/pageRef';
import {formatFullDate} from '../../domain/dateFormat';
import {dayPageCreatedText} from '../../domain/fileChangeText';
import {todayIso} from '../../domain/meetingTime';
import {NoteCreationBlockedError} from '../../domain/noteCreation';
import {normalizeNotePath} from '../../domain/returnContext';
import {GtdParaSettings} from '../../domain/settings';
import {createDayPage, DayPageRef, findDayPage, openDayPage} from '../../storage/dayPage/dayNote';
import {queueDayPageWrite} from '../../storage/dayPage/capture';
import {writePrinted} from '../../storage/dayPage/refresh';
import {clearDayPageNotice, getDayPageNotice, subscribeDayPageNotice} from '../../storage/dayPage/writeWindow';
import {displayPath} from '../../supernote/devicePaths';
import {getCurrentPageNum, getRememberedLaunchNotePath} from '../../supernote/hostContext';
import {errorMessage} from '../../utils/errorMessage';
import {log, logError} from '../../utils/log';
import {useStatus} from '../status/StatusProvider';
import {StatusMessage} from '../status/types';
import {useLaunchTick} from '../useThisFile';

export type DayPageState = 'unknown' | 'missing' | 'exists';

export interface DayPageControl {
  state: DayPageState;
  /** Opening or creating right now. */
  busy: boolean;
  /** Kept was opened from this very page (R15: "‹ Page"). */
  cameFromPage: boolean;
  open: () => Promise<void>;
  start: () => Promise<void>;
}

/** Whether `ref` is the note Kept was opened from (page-level calls there, file-level elsewhere). */
function isLaunchNote(ref: DayPageRef): boolean {
  const launch = getRememberedLaunchNotePath()?.path;
  return !!launch && normalizeNotePath(launch) === normalizeNotePath(ref.path);
}

async function printOnto(settings: GtdParaSettings, dayPage: DayPageSettings, ref: DayPageRef): Promise<void> {
  try {
    // On the capture queue, inside the page-write gate: never between a capture job's page calls.
    await queueDayPageWrite('dayPage.print', () => writePrinted(settings, dayPage, ref, {inOpenNote: isLaunchNote(ref)}));
  } catch (e) {
    // The page still opens: the printed elements are a convenience, the next refresh writes them.
    logError('dayPage: printing failed', errorMessage(e));
  }
}

export function useDayPage(date: string, settings: GtdParaSettings | null): DayPageControl {
  const launchTick = useLaunchTick();
  const [ref, setRef] = useState<DayPageRef | null>(null);
  const [state, setState] = useState<DayPageState>('unknown');
  const [cameFromPage, setCameFromPage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);
  useStatus('DayPage', message ? {...message, onDismiss: () => setMessage(null)} : null);
  // The write window's notice (R17): an edit on the page Kept didn't take.
  const notice = useSyncExternalStore(subscribeDayPageNotice, getDayPageNotice);
  useStatus('DayPage.window', notice ? {kind: 'warning', text: notice, onDismiss: clearDayPageNotice} : null);
  const folder = settings ? dayPageOf(settings).folder : null;

  useEffect(() => {
    if (!folder) return;
    let cancelled = false;
    setState('unknown');
    (async () => {
      try {
        const found = await findDayPage({folder}, date);
        let fromPage = false;
        if (found && isLaunchNote(found)) fromPage = (await getCurrentPageNum()) === found.page;
        if (cancelled) return;
        setRef(found);
        setState(found ? 'exists' : 'missing');
        setCameFromPage(fromPage);
      } catch (e) {
        logError('dayPage: looking up the page failed', errorMessage(e));
        if (!cancelled) setState('missing');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [folder, date, launchTick]);

  const open = useCallback(async () => {
    if (!settings || !ref || busy) return;
    setBusy(true);
    try {
      const dayPage = dayPageOf(settings);
      // D7: brought up to date when opened from Kept; past and future pages stay as they are (R16).
      if (ref.date === todayIso()) await printOnto(settings, dayPage, ref);
      // The page may have moved while printing re-read the note.
      const current = (await findDayPage(dayPage, ref.date)) ?? ref;
      log('dayPage: open', `page=${current.page}`);
      await openDayPage(current);
    } catch (e) {
      logError('dayPage: open failed', errorMessage(e));
      setMessage({kind: 'error', text: `The day page did not open: ${errorMessage(e)}`});
    } finally {
      setBusy(false);
    }
  }, [settings, ref, busy]);

  const start = useCallback(async () => {
    if (!settings || busy) return;
    setBusy(true);
    try {
      const dayPage = dayPageOf(settings);
      // L1: the page gets its weekday's layout.
      const {ref: created, createdNote} = await createDayPage(dayPage, date, valuesOf(layoutForDate(dayPage, date)));
      await printOnto(settings, dayPage, created);
      setRef(created);
      setState('exists');
      const folderDisplay = displayPath(created.path.slice(0, created.path.lastIndexOf('/')));
      setMessage({kind: 'success', text: dayPageCreatedText(formatFullDate(date, false), dayNoteName(yearOf(date)), folderDisplay, createdNote)});
    } catch (e) {
      if (e instanceof NoteCreationBlockedError) {
        setMessage({kind: 'error', text: e.message});
      } else {
        logError('dayPage: start failed', errorMessage(e));
        setMessage({kind: 'error', text: `The day page was not created: ${errorMessage(e)}`});
      }
    } finally {
      setBusy(false);
    }
  }, [settings, date, busy]);

  return {state, busy, cameFromPage, open, start};
}
