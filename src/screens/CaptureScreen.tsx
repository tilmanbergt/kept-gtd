/**
 * Capture and marks processing - one screen (docs/dev/history/technical-design-lasso-0.8.md
 * §3.7, screen designs A-C).
 *
 * Opened two ways (App.tsx, `mode === 'capture'`):
 * - from the lasso toolbar's "Capture Todo/Meeting" (`source: 'lasso'`): the
 *   lasso is read once, its picture shown, its strokes recognized from the
 *   saved stroke data (supernote/strokeRecognition.ts);
 *   open marks are listed in the left column too;
 * - from a "marks to process" card (`source: 'marks'`, a scope and where to
 *   go back to): the marks only.
 *
 * Left: ui/capture/MarksColumn.tsx (hidden when there is nothing to list
 * besides the lasso), with the mark's own controls under it - Link to source page, Open page,
 * Discard…, Close (in the panel when there is no column). Right: the picture, then the capture
 * panel ui/quickAdd/CaptureQuickAdd.tsx (flow, due, Split lines, tags, File to, Save buttons).
 * On a short screen the picture is lower, the tags start short (More…), and the panel scrolls
 * where it is still too tall (docs/dev/history/technical-design-launch-ready.md L6b).
 *
 * With an owner on the page, the panel also captures an agreement
 * (docs/dev/history/technical-design-meetings-0.21.md §7): for the page
 * meeting's thread or loop, or the note's Project or Area
 * (ui/capture/agreementFor.ts), recording the page's meeting.
 *
 * Saving a mark removes its `## Marks` line, turns the bookmark into the
 * check icon and deletes its private data (storage/marks.ts finishMark).
 * Save & next: the next open mark in the column; only when there is none, a
 * cleared form for a typed extra item. The source page is linked as the
 * item's linked file (the clip), not as its working note. Typed but unsaved text of a mark is dropped when
 * another row is selected (its recognized text comes back).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, Image, Keyboard, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import {prepareCaptureText} from '../domain/captureText';
import {Destination, destinationLabel} from '../domain/destination';
import {collectOpenMarks, fileNameOf, groupMarks, markDate, MarkScope, OpenMark} from '../domain/marks';
import {findEnclosingItem, ResolvedParaPaths} from '../domain/settings';
import {getCachedData, rebuildCache, setCachedInbox} from '../storage/dataCache';
import {addMeetingToDestination, addTaskToDestination, buildMeeting, buildTask} from '../storage/itemMutations';
import {settleDayMark} from '../storage/dayPage/capture';
import {dayPageOf} from '../domain/dayPage/dayPageSettings';
import {isDayNotePath} from '../domain/dayPage/pageRef';
import {INTERNAL_STORAGE} from '../supernote/devicePaths';
import StrokePicture from '../ui/capture/StrokePicture';
import {
  cleanMarkDataOrphans,
  createMarkFromLasso,
  finishMark,
  outcomeNeedsScreen,
  runPendingIconChanges,
  setMarkOutcome,
} from '../storage/marks';
import {addAgreement} from '../storage/agreements';
import {engageInboxOf, engageSourceOf} from '../storage/engageAggregate';
import {buildAgreement} from '../domain/agreements';
import {withOwnerTag} from '../domain/loopEdit';
import {todayIso} from '../domain/meetingTime';
import {NoteSetup} from '../domain/noteSetups';
import {agreementForChoices} from '../ui/capture/agreementFor';
import {useSourceSection} from '../ui/capture/useSourceSection';
import {AgreementForChoice} from '../ui/quickAdd/agreementForChips';
import {threadSourcesOf} from '../storage/threadAggregate';
import {loadProjectFile} from '../storage/projectFile';
import {loadSettings} from '../storage/settingsStorage';
import {FolderEntry, getPrivateDataDir, getPrivateTempDir, openPath} from '../supernote/fileSystem';
import {getCurrentNotePath} from '../supernote/hostContext';
import {setLassoBoxState} from '../supernote/lasso';
import {LassoSnapshot, readLasso} from '../supernote/lassoRead';
import {RecognitionResult, recognizeStrokes} from '../supernote/strokeRecognition';
import MarksColumn, {LASSO_KEY} from '../ui/capture/MarksColumn';
import {MarksReturnTo} from '../ui/marksNav';
import {useRecognitionQueue} from '../ui/capture/useRecognitionQueue';
import {useProvenance, useSource} from '../ui/quickAdd/useProvenance';
import {sourceKey} from '../domain/provenance';
import CaptureQuickAdd from '../ui/quickAdd/CaptureQuickAdd';
import {CaptureSaveMode, CaptureSeed, MeetingQuickAddFields} from '../ui/QuickAddWidget';
import {useErrorStatus, useStatus} from '../ui/status/StatusProvider';
import {COLORS, FONT, useThemeColors} from '../ui/theme';
import {useCachedInbox} from '../ui/useCachedInbox';
import {useCachedItems} from '../ui/useCachedItems';
import {useShortScreen} from '../ui/ScreenSize';
import {log, logError} from '../utils/log';
import {requestEinkRefresh, useEinkRefreshOnLoad} from '../utils/screenRefresh';
import {errorMessage} from '../utils/errorMessage';

export type CaptureReturnTo = MarksReturnTo;

export type CaptureRequest =
  | {source: 'lasso'}
  | {source: 'marks'; scope: MarkScope; returnTo: CaptureReturnTo};

interface Props {
  request: CaptureRequest;
  onOpenItem: (kind: 'project' | 'area', entry: FolderEntry) => void;
  onOpenDaily: () => void;
  /** Back to the tabs (marks source: the screen the marks were opened from). */
  onExit: () => void;
}

interface Loaded {
  paths: ResolvedParaPaths;
  currentNotePath: string | null;
  /** Lasso source only. */
  lasso: LassoSnapshot | null;
  lassoPicture: string | null;
  lassoDestination: Destination;
  dataDir: string | null;
  /** The Note setups (thread types, loop kinds) for who an agreement is for. */
  noteSetups: NoteSetup[];
  /** The day notes' folder: their marks have no bookmark. */
  dayFolder: string;
}

type LassoRecognition = {state: 'recognizing' | 'done'; text: string; error: string | null};

function fileUri(path: string): string {
  return path.startsWith('file://') ? path : `file://${path}`;
}

export default function CaptureScreen({request, onOpenItem, onOpenDaily, onExit}: Props): React.JSX.Element {
  const {isDarkMode, textColor, borderColor, placeholderColor} = useThemeColors();
  const short = useShortScreen();
  const fromLasso = request.source === 'lasso';
  const scope: MarkScope = request.source === 'marks' ? request.scope : {type: 'all'};

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEinkRefreshOnLoad(loaded === null && loadError === null);
  const [lassoRec, setLassoRec] = useState<LassoRecognition>({state: 'recognizing', text: '', error: null});
  const [lassoSaved, setLassoSaved] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string>(fromLasso ? LASSO_KEY : '');
  const [destination, setDestination] = useState<Destination>({type: 'inbox'});
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [discardAsk, setDiscardAsk] = useState<OpenMark | null>(null);
  const [busy, setBusy] = useState(false);
  // True while a saved/discarded mark is being finished: its line leaves the
  // list before the next one is selected, and the "select the first" effect
  // below must not jump in between.
  const advancingRef = useRef(false);
  useErrorStatus('CaptureScreen.error', error, () => setError(null));
  useStatus('CaptureScreen.info', info ? {kind: 'info', text: info, onDismiss: () => setInfo(null)} : null);

  // ---- load ----
  // Lasso first (checkpoint C, "route A"): read the lasso - its picture
  // first of all, before the host can drop the lasso on a cold start
  // (docs/dev/history/technical-design-new-firmware.md, step F3b) - and start
  // its recognition at once; settings, the project list (a cold rebuild
  // takes 2-3 s) and the screen follow while the recognizer works.
  const load = useCallback(async () => {
    setLoadError(null);
    const t0 = Date.now();
    try {
      let lasso: LassoSnapshot | null = null;
      let recognition: Promise<RecognitionResult> | null = null;
      let recognitionStartMs = 0;
      let lassoPicture: string | null = null;
      if (fromLasso) {
        let previewPath: string | undefined;
        try {
          previewPath = `${await getPrivateTempDir()}/lasso-${Date.now()}.png`;
        } catch (e) {
          log('CaptureScreen: no lasso picture', errorMessage(e));
        }
        lasso = await readLasso({previewPath});
        lassoPicture = lasso.picture;
        recognitionStartMs = Date.now() - t0;
        recognition = recognizeStrokes(lasso.strokes, lasso.textBoxText, lasso.pageSize, lasso.page ?? 0);
      }
      const settings = await loadSettings();
      const cache = getCachedData() ?? (await rebuildCache(settings));
      const currentNotePath = lasso?.path ?? (await getCurrentNotePath());
      const enclosing = currentNotePath ? findEnclosingItem(cache.paths, currentNotePath) : null;
      const lassoDestination: Destination = enclosing
        ? {type: 'item', kind: enclosing.kind, name: enclosing.name, path: enclosing.path}
        : {type: 'inbox'};
      let dataDir: string | null = null;
      try {
        dataDir = await getPrivateDataDir();
      } catch (e) {
        log('CaptureScreen: no private data folder', errorMessage(e));
      }
      setLoaded({paths: cache.paths, currentNotePath, lasso, lassoPicture, lassoDestination, dataDir, noteSetups: settings.noteSetups, dayFolder: `${INTERNAL_STORAGE}/${dayPageOf(settings).folder}`});
      const shownMs = Date.now() - t0;
      if (fromLasso) {setDestination(lassoDestination);}
      // Housekeeping, not awaited by the user.
      runPendingIconChanges(currentNotePath);
      if (!fromLasso) {cleanMarkDataOrphans();}
      if (lasso && recognition) {
        const r = await recognition;
        setLassoRec({state: 'done', text: r.text, error: r.error});
        if (lasso.elementCount > 0 && !r.text.trim()) {
          setInfo('No text was recognized from the lasso - type it.');
        }
        log(
          'CaptureScreen: lasso recognized',
          `chars=${r.text.length}`,
          `ms=${r.ms}`,
          `start=${recognitionStartMs}`,
          `shown=${shownMs}`,
          `text=${Date.now() - t0}`,
          r.error ?? '',
        );
      }
    } catch (e) {
      const message = errorMessage(e);
      logError('CaptureScreen: load failed', message);
      setLoadError(message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // ---- marks ----
  const items = useCachedItems();
  const inbox = useCachedInbox();
  const marks = useMemo(
    () => (loaded ? collectOpenMarks(items, inbox, loaded.paths.inboxFolder, scope) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, items, inbox],
  );
  const ordered = useMemo(
    () => groupMarks(marks, loaded?.currentNotePath ?? null).flatMap(g => g.marks),
    [marks, loaded?.currentNotePath],
  );
  const selectedMark = ordered.find(m => m.mark.id === selectedKey) ?? null;
  const recognition = useRecognitionQueue(ordered, selectedMark ? selectedMark.mark.id : null);
  // The list as last rendered: Save & next picks the next mark from it after the reload (F8).
  const orderedRef = useRef(ordered);
  orderedRef.current = ordered;

  // Marks source: start with the first mark; when the selected one is gone, the next. The selected
  // key is a dependency too: a key that names no mark (any more) falls back to the first one
  // instead of leaving nothing selected
  // (docs/dev/history/technical-design-quickadd-redesign.md §3.8 F8).
  useEffect(() => {
    if (!loaded || fromLasso || advancingRef.current) {return;}
    if (!selectedMark && ordered.length > 0) {
      if (selectedKey) {log(`CaptureScreen: capture next resolved=false n=${ordered.length}`);}
      selectMark(ordered[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ordered.length, selectedMark, selectedKey]);

  // The new selection is redrawn after React committed it, not before (F8): a refresh requested
  // while selecting can flush the old frame.
  useEffect(() => {
    if (!loaded || !selectedKey) {return;}
    if (selectedKey !== LASSO_KEY) {log(`CaptureScreen: capture next shown to=${selectedKey} selected=${!!selectedMark}`);}
    requestEinkRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  const lassoPage = loaded?.lasso?.page ?? null;
  const marksOnThisPage =
    loaded && lassoPage != null ? marks.filter(m => m.absPath === loaded.currentNotePath && m.mark.page === lassoPage).length : 0;
  useEffect(() => {
    if (marksOnThisPage > 0) {setInfo(`${marksOnThisPage} open mark${marksOnThisPage === 1 ? '' : 's'} on this page`);}
  }, [marksOnThisPage]);

  function selectMark(open: OpenMark) {
    setSelectedKey(open.mark.id);
    setDestination(open.owner);
    setDiscardAsk(null);
  }
  const handleSelect = (key: string) => {
    Keyboard.dismiss();
    if (key === LASSO_KEY) {
      setSelectedKey(LASSO_KEY);
      if (loaded) {setDestination(loaded.lassoDestination);}
      requestEinkRefresh();
      return;
    }
    const open = ordered.find(m => m.mark.id === key);
    if (open) {selectMark(open);}
  };

  // ---- the seed for the panel ----
  const selectedText = selectedMark ? recognition.get(selectedMark.mark.id)?.text ?? '' : '';
  // Handwriting marked with an older gtdpara is not recognized
  // (docs/dev/history/technical-design-new-firmware.md D2): say so while it is selected.
  const seed: CaptureSeed | null = useMemo(() => {
    if (selectedKey === LASSO_KEY) {
      // Once something was saved from the lasso, coming back to its row gives an empty form.
      const raw = lassoSaved > 0 ? '' : lassoRec.text;
      const todo = prepareCaptureText(raw, 'todo');
      return {
        key: LASSO_KEY,
        items: todo.items,
        split: todo.split,
        meetingTitle: prepareCaptureText(raw, 'meeting').items[0],
      };
    }
    if (!selectedMark) {return null;}
    const todo = prepareCaptureText(selectedText, 'todo');
    return {
      key: selectedMark.mark.id,
      items: todo.items,
      split: todo.split,
      date: markDate(selectedMark.mark),
      meetingTitle: prepareCaptureText(selectedText, 'meeting').items[0],
    };
  }, [selectedKey, lassoRec.text, lassoSaved, selectedMark, selectedText]);

  // Recognition finishes long after the screen loaded: the new text in the
  // field and the column's status must be redrawn explicitly, or the e-ink
  // panel keeps the old picture until the next tap (checkpoint C; see
  // utils/screenRefresh.ts).
  const recognitionSignature = useMemo(
    () => Array.from(recognition.entries()).map(([id, r]) => `${id}:${r.state}`).join('|'),
    [recognition],
  );
  const seedText = seed ? `${seed.key}\u0000${seed.items.join('\n')}` : '';
  useEffect(() => {
    if (loaded) {requestEinkRefresh();}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lassoRec.state, seedText, recognitionSignature]);

  // ---- saving ----
  const sourcePath = selectedMark ? selectedMark.absPath : loaded?.currentNotePath ?? null;
  const sourcePage = selectedMark ? selectedMark.mark.page : lassoPage;

  // Provenance (docs/dev/history/technical-design-engage-page-owner.md §3.6): a
  // todo captured from a meeting's page, or a follow-up page of it, records that
  // meeting; the section's thread or loop comes first in the For chips.
  const engageSource = useMemo(
    () => (loaded ? engageSourceOf(items, engageInboxOf(loaded.paths.inboxFolder, inbox), loaded.noteSetups) : null),
    [loaded, items, inbox],
  );
  const {meeting: sourceMeeting, sectionOwner} = useSourceSection({
    sourcePath,
    sourcePage: sourcePage ?? null,
    threadSources: threadSourcesOf(items, inbox && loaded ? {...inbox, path: loaded.paths.inboxFolder} : null),
    engageSource,
    paths: loaded?.paths ?? null,
  });
  const origin = useProvenance(sourceMeeting?.meeting ?? null);
  // One origin per item (docs/dev/history/technical-design-quickadd-redesign.md §3.7, F4): the page's
  // meeting, else the note the selection comes from as `[source::]`. The page is not linked any more.
  const sourceNoteKey = !sourceMeeting && sourcePath && loaded && /\.note$/i.test(sourcePath) ? sourceKey(sourcePath, loaded.paths.base) : null;
  const source = useSource(sourceNoteKey);
  useEffect(() => {
    log(`CaptureScreen: origin set=${sourceMeeting ? 'meeting' : sourceNoteKey ? 'source' : 'none'}`);
  }, [sourceMeeting, sourceNoteKey]);

  const inboxContext = async (dest: Destination) => {
    if (!loaded) {throw new Error('Not loaded yet.');}
    const inboxState = dest.type === 'inbox' ? await loadProjectFile('inbox', loaded.paths.inboxFolder) : null;
    return {inbox: inboxState, inboxPath: loaded.paths.inboxFolder};
  };

  const onAddTask = async (text: string, dest: Destination) => {
    const {nextInbox} = await addTaskToDestination(buildTask(source.apply(origin.apply(text))), dest, await inboxContext(dest));
    if (nextInbox) {setCachedInbox(nextInbox);}
    log('CaptureScreen: todo saved', destinationLabel(dest), selectedMark ? 'mark' : 'lasso');
  };
  // An agreement for the page's owner (§7): the owner's tag, the page's meeting unless dropped.
  const agreementSavedRef = useRef<string | null>(null);
  const agreementChoices =
    loaded && engageSource
      ? agreementForChoices(
          engageSource,
          sourceMeeting ? {itemPath: sourceMeeting.item.path, meeting: sourceMeeting.meeting} : null,
          selectedMark ? selectedMark.owner : loaded.lassoDestination,
          sectionOwner,
        )
      : [];
  const onAddAgreement = async (text: string, valid: string | null, choice: AgreementForChoice) => {
    const words = choice.tag ? withOwnerTag(text, choice.tag) : text;
    await addAgreement(choice.targetPath, buildAgreement(words, {today: todayIso(), valid, meeting: origin.key}));
    agreementSavedRef.current = choice.targetPath;
    log('CaptureScreen: agreement saved', choice.tag ? 'owner' : 'item', selectedMark ? 'mark' : 'lasso');
  };
  const onAddMeeting = async (fields: MeetingQuickAddFields, dest: Destination) => {
    const {nextInbox} = await addMeetingToDestination(
      buildMeeting({title: fields.title, date: fields.date, time: fields.time, endTime: fields.endTime, days: fields.days}),
      dest,
      await inboxContext(dest),
    );
    if (nextInbox) {setCachedInbox(nextInbox);}
    log('CaptureScreen: meeting saved', destinationLabel(dest), selectedMark ? 'mark' : 'lasso');
  };

  const openDestination = (dest: Destination) => {
    if (dest.type === 'inbox') {onOpenDaily();}
    else {onOpenItem(dest.kind, {name: dest.name, path: dest.path, isFolder: true});}
  };
  const close = () => {
    if (fromLasso) {PluginManager.closePluginView();}
    else {onExit();}
  };

  /** Where `id` stands in the list (-1 when it isn't in it). */
  const markIndex = (id: string): number => ordered.findIndex(m => m.mark.id === id);
  /**
   * After a mark was saved or discarded: the mark that followed it, picked by position from the
   * list as it is now (after the reload), not from the list before it (F8); at the end the lasso
   * or the way back.
   */
  const afterMarkGone = (goneId: string, index: number) => {
    advancingRef.current = false;
    const rest = orderedRef.current.filter(m => m.mark.id !== goneId);
    const next = index >= 0 && index < rest.length ? rest[index] : null;
    log(`CaptureScreen: capture next from=${goneId} to=${next ? next.mark.id : 'none'} left=${rest.length}`);
    if (next) {selectMark(next);}
    else if (fromLasso) {handleSelect(LASSO_KEY);}
    else {onExit();}
  };

  const onCaptureSaved = async (mode: CaptureSaveMode, savedText: string) => {
    // An agreement went to its owner's file: "& view" opens that Project or Area.
    const agreementItem = agreementSavedRef.current ? items.find(i => i.path === agreementSavedRef.current) : undefined;
    agreementSavedRef.current = null;
    const savedTo: Destination = agreementItem ? {type: 'item', kind: agreementItem.kind, name: agreementItem.name, path: agreementItem.path} : destination;
    origin.added();
    source.added();
    if (selectedMark) {
      const open = selectedMark;
      const index = markIndex(open.mark.id);
      advancingRef.current = true;
      try {
        setBusy(true);
        const r = await finishMark(open, 'done', loaded?.currentNotePath ?? null);
        if (r.day) {await settleDayMark(r.day.notePath, r.day.source, savedText);}
        if (!r.iconOk) {
          setInfo(`Saved. The bookmark in ${fileNameOf(open.absPath)} p${open.mark.page + 1} stays as it is (${r.iconDetail}).`);
        }
      } catch (e) {
        setError(`Saved, but the mark could not be removed from its list: ${errorMessage(e)}`);
      } finally {
        setBusy(false);
      }
      advancingRef.current = false;
      if (mode === 'view') {return openDestination(savedTo);}
      if (mode === 'close') {return close();}
      return afterMarkGone(open.mark.id, index);
    }
    // The lasso: it goes once the first item is saved.
    if (lassoSaved === 0) {
      await setLassoBoxState(2).catch(e =>
        logError('CaptureScreen: removing the lasso failed', errorMessage(e)),
      );
    }
    setLassoSaved(n => n + 1);
    if (mode === 'view') {return openDestination(savedTo);}
    if (mode === 'close') {return close();}
    // 'next': with open marks, on to the first one (this note's first);
    // without, the cleared form for a typed extra item (destination and link stay).
    if (ordered.length > 0) {selectMark(ordered[0]);}
  };

  // ---- extras ----
  const handleMarkForLater = async () => {
    Keyboard.dismiss();
    setBusy(true);
    const outcome = await createMarkFromLasso();
    setBusy(false);
    if (outcomeNeedsScreen(outcome)) {setMarkOutcome(outcome);}
    else {PluginManager.closePluginView();}
  };
  const handleOpenPage = async () => {
    if (!selectedMark) {return;}
    try {
      await openPath(selectedMark.absPath, selectedMark.mark.page);
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  const runDiscard = async (open: OpenMark) => {
    setDiscardAsk(null);
    const index = markIndex(open.mark.id);
    advancingRef.current = true;
    try {
      setBusy(true);
      const r = await finishMark(open, 'remove', loaded?.currentNotePath ?? null);
      if (r.day) {await settleDayMark(r.day.notePath, r.day.source, null);}
      setInfo(
        r.iconOk
          ? `Discarded the mark in ${fileNameOf(open.absPath)} p${open.mark.page + 1}.`
          : `Discarded. The bookmark in ${fileNameOf(open.absPath)} p${open.mark.page + 1} stays (${r.iconDetail}).`,
      );
    } catch (e) {
      setError(errorMessage(e));
      advancingRef.current = false;
      return;
    } finally {
      setBusy(false);
    }
    afterMarkGone(open.mark.id, index);
  };
  const discardLabel = discardAsk
    ? (recognition.get(discardAsk.mark.id)?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || `p${discardAsk.mark.page + 1}`
    : '';
  useStatus(
    'CaptureScreen.discard',
    discardAsk
      ? {
          kind: 'confirm',
          // A day-page mark has no bookmark (technical-design-day-page.md §6.1).
          text: loaded && isDayNotePath(discardAsk.absPath, loaded.dayFolder)
            ? `Discard mark "${discardLabel}" from ${fileNameOf(discardAsk.absPath)} p${discardAsk.mark.page + 1}?`
            : `Discard mark "${discardLabel}" and remove its bookmark from ${fileNameOf(discardAsk.absPath)} p${discardAsk.mark.page + 1}?`,
          detail: 'The handwriting in the note stays as it is.',
          actions: [{label: 'Discard', primary: true, onPress: () => runDiscard(discardAsk)}],
          onCancel: () => setDiscardAsk(null),
        }
      : null,
  );

  // ---- render ----
  if (loadError) {
    return (
      <View style={styles.container}>
        <Text style={[styles.heading, {color: textColor}]}>{fromLasso ? 'New from Lasso' : 'Marks'}</Text>
        <Text style={[styles.hint, {color: textColor}]}>⚠ {loadError}</Text>
        <View style={styles.extrasRow}>
          <Pressable style={[styles.button, {borderColor}]} onPress={load} hitSlop={8}>
            <Text style={[styles.buttonText, {color: textColor}]}>↻ Retry</Text>
          </Pressable>
          <Pressable style={[styles.button, {borderColor}]} onPress={close} hitSlop={8}>
            <Text style={[styles.buttonText, {color: textColor}]}>✕ Close</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  if (!loaded) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator />
        <Text style={[styles.hint, {color: textColor}]}>{fromLasso ? 'Reading lasso selection…' : 'Loading marks…'}</Text>
      </View>
    );
  }

  const showColumn = !fromLasso || marks.length > 0;
  const markPicture = (id: string) => (loaded.dataDir ? fileUri(`${loaded.dataDir}/marks/${id}/picture.png`) : null);
  // The lasso is saved and its row selected again (after Save & next with no
  // marks left): an empty form for a typed extra item, without the old picture.
  const lassoDone = selectedKey === LASSO_KEY && lassoSaved > 0;
  let pictureUri: string | null = null;
  if (selectedKey === LASSO_KEY && !lassoDone) {pictureUri = loaded.lassoPicture ? fileUri(loaded.lassoPicture) : null;}
  else if (selectedMark) {pictureUri = markPicture(selectedMark.mark.id);}
  let headerSource = '';
  if (selectedMark) {headerSource = `${fileNameOf(selectedMark.absPath)} · p${selectedMark.mark.page + 1}`;}
  else if (loaded.currentNotePath && !lassoDone) {
    headerSource = `${fileNameOf(loaded.currentNotePath)}${lassoPage != null ? ` · p${lassoPage + 1}` : ''}`;
  }
  const selectedState = selectedMark ? recognition.get(selectedMark.mark.id)?.state : undefined;
  const recognizing =
    selectedKey === LASSO_KEY ? !lassoDone && lassoRec.state === 'recognizing' : !!selectedMark && (!selectedState || selectedState === 'recognizing' || selectedState === 'waiting');
  const nothingSelected = !fromLasso && !selectedMark;
  let title = 'Marks';
  if (fromLasso) {title = 'New from Lasso';}
  else if (request.source === 'marks' && request.scope.type === 'item') {title = 'Marks here';}

  const extras = (
    <View>
      <View style={styles.extrasRow}>
        {selectedMark ? (
          <>
            <Pressable style={[styles.button, {borderColor}]} onPress={handleOpenPage} disabled={busy} hitSlop={8}>
              <Text style={[styles.buttonText, {color: textColor}]}>Open page</Text>
            </Pressable>
            <Pressable style={[styles.button, {borderColor}]} onPress={() => setDiscardAsk(selectedMark)} disabled={busy} hitSlop={8}>
              <Text style={[styles.buttonText, {color: textColor}]}>Discard…</Text>
            </Pressable>
          </>
        ) : null}
        {!selectedMark && fromLasso && lassoSaved === 0 ? (
          <Pressable style={[styles.button, styles.dashed, {borderColor}]} onPress={handleMarkForLater} disabled={busy} hitSlop={8}>
            <Text style={[styles.buttonText, {color: textColor}]}>Mark for later</Text>
          </Pressable>
        ) : null}
        <View style={styles.spacer} />
        <Pressable style={[styles.button, {borderColor}]} onPress={close} disabled={busy} hitSlop={8}>
          <Text style={[styles.buttonText, {color: textColor}]}>{fromLasso ? (lassoSaved === 0 ? 'Cancel' : 'Done') : 'Close'}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.heading, {color: textColor}]}>{title}</Text>
        <Text style={[styles.headerSource, {color: textColor}]} numberOfLines={1}>
          {headerSource}
        </Text>
      </View>
      <View style={styles.body}>
        {showColumn ? (
          <View style={[styles.column, {borderColor}]}>
            <MarksColumn
              marks={marks}
              currentPath={loaded.currentNotePath}
              withLasso={fromLasso}
              lassoText={lassoRec.text}
              lassoSaved={lassoSaved}
              selectedKey={selectedKey}
              onSelect={handleSelect}
              recognition={recognition}
              pictureUri={markPicture}
              textColor={textColor}
              borderColor={borderColor}
            />
            <View style={styles.columnExtras}>{extras}</View>
          </View>
        ) : null}
        <ScrollView style={styles.panel} keyboardShouldPersistTaps="handled">
          {nothingSelected ? (
            <>
              <Text style={[styles.hint, {color: textColor}]}>No open marks left.</Text>
              {showColumn ? null : extras}
            </>
          ) : (
            <>
              {lassoDone ? (
                <Text style={[styles.doneHint, {color: textColor}]}>
                  {marks.length > 0 ? 'Lasso saved.' : 'Lasso saved · no marks left.'} Add another todo or press Done.
                </Text>
              ) : (
                <View style={[styles.pictureBox, short && styles.pictureBoxShort, {borderColor: isDarkMode ? COLORS.borderDark : COLORS.textLight}]}>
                  {selectedMark && selectedKey !== LASSO_KEY ? (
                    <StrokePicture markId={selectedMark.mark.id} uri={pictureUri} style={styles.picture} />
                  ) : pictureUri ? (
                    <Image source={{uri: pictureUri}} style={styles.picture} resizeMode="contain" />
                  ) : null}
                  {recognizing ? <Text style={styles.pictureNote}>recognizing…</Text> : null}
                </View>
              )}
              <CaptureQuickAdd
                captureSeed={seed}
                fixedDestination={destination}
                onCaptureDestinationChange={setDestination}
                captureOwnDestination={selectedMark ? selectedMark.owner : loaded.lassoDestination}
                onCaptureSaved={onCaptureSaved}
                onAddTask={onAddTask}
                onAddMeeting={onAddMeeting}
                initialDate={selectedMark ? markDate(selectedMark.mark) : undefined}
                captureExtras={showColumn ? undefined : extras}
                shortTags={short}
                provenance={source.part ? [...(origin.provenance ?? []), source.part] : origin.provenance}
                agreementFor={agreementChoices.length > 0 ? {choices: agreementChoices, onAdd: onAddAgreement} : null}
                placeholder="Todo text"
                textColor={textColor}
                borderColor={borderColor}
                placeholderColor={placeholderColor}
              />
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, paddingHorizontal: 16, paddingTop: 8},
  centered: {justifyContent: 'center', alignItems: 'center'},
  headerRow: {flexDirection: 'row', alignItems: 'baseline', marginBottom: 8},
  heading: {fontSize: FONT.large, fontWeight: '700', marginRight: 16},
  headerSource: {flex: 1, fontSize: FONT.small, textAlign: 'right'},
  hint: {fontSize: FONT.medium, marginTop: 12},
  doneHint: {fontSize: FONT.medium, marginBottom: 10},
  body: {flex: 1, flexDirection: 'row'},
  column: {flex: 1, borderRightWidth: 1, paddingRight: 8, marginRight: 12},
  panel: {flex: 2},
  pictureBox: {height: 180, borderWidth: 1, marginBottom: 10, backgroundColor: '#ffffff', justifyContent: 'center'},
  pictureBoxShort: {height: 120},
  columnExtras: {paddingTop: 8},
  picture: {width: '100%', height: '100%'},
  pictureNote: {position: 'absolute', right: 8, bottom: 4, fontSize: FONT.small, color: '#555555'},
  extrasRow: {flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 8, marginTop: 4},
  button: {borderWidth: 1, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 8, marginRight: 8},
  dashed: {borderStyle: 'dashed'},
  buttonText: {fontSize: FONT.small, fontWeight: '600'},
  spacer: {flex: 1},
});
