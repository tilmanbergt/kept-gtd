/**
 * The Meeting tab of Quick Add: the persistent create draft, the edit
 * fields while a meeting is edited, title/date/time/M changes and tags on
 * whichever of the two is showing - plus Add and Save. Same draft and
 * cursor rules as the Todo tab (ui/quickAdd/useTaskDraft.ts).
 */
import {useEffect, useRef, useState} from 'react';
import {Keyboard, TextInput} from 'react-native';
import {AbbrevFileMatch, resolveAbbrevFileTarget} from '../../domain/abbrev';
import {Selection} from '../../domain/clipboardText';
import {describeAddedDate} from '../../domain/dateLabel';
import {Destination, destinationLabel} from '../../domain/destination';
import {extractContextTags, insertTagAtPosition, removeTagFromText} from '../../domain/markdown';
import {meetingDisplayTitle} from '../../domain/meetingTracking';
import {todayIso, validateMeetingFields} from '../../domain/meetingTime';
import {setFocusBlock} from '../../domain/focusBlock';
import {setHighlight} from '../../domain/monthHighlight';
import {errorMessage} from '../../utils/errorMessage';
import {log} from '../../utils/log';
import {clipboardActions} from '../ClipboardStrip';
import {draftNotePlace, draftScope} from '../writing/notePlace';
import {draftMeetingHints, NO_MEETING_HINTS} from '../writing/draftMeetingHints';
import {useWritingHelp} from '../writing/useWritingHelp';
import {oneLine} from '../../domain/writing/insertion';
import {SuggestOption} from '../../domain/writing/stripContent';
import {nextUsualDate, UsualSlot} from '../../domain/writing/meetingHints';
import {MeetingEditFields} from './editFields';
import {abbrevDestination, makeMeetingDraft, MeetingDraft, MeetingQuickAddFields, truncateItemName} from './types';
import {QuickAddCore} from './useQuickAddCore';

interface Input {
  fixedDestination: Destination;
  initialDate?: string;
  initialMonthly?: boolean;
  /** See QuickAddWidget's `isMeetingDateVisible` prop. */
  isMeetingDateVisible?: (date: string) => boolean;
  onAddMeeting: (fields: MeetingQuickAddFields, destination: Destination, linkedFile?: string) => Promise<void>;
  /** The linked file a new meeting gets (Quick Add's This-file line), read at + Add. */
  linkedFileForAdd?: () => string | undefined;
  onSaveEditMeeting?: (fields: MeetingQuickAddFields, nextLinkedFile: string) => Promise<void | boolean>;
  /** Called on every user change of the title (the capture panel's "typed since the seed"). */
  onUserEdit?: () => void;  /**
   * Quick Add's form (docs/dev/history/technical-design-quickadd-redesign.md §3.1, §3.2): the
   * title stays one line (a newline becomes a space), and the text strip's Suggest view.
   * Absent in the capture panel.
   */
  form?: {suggest: (text: string) => SuggestOption[]; onThisFile?: () => void};
}

const ignoreSelection = () => {};

/** A validated meeting ready to hand to the screen, or null after showing the error. */
type Composed = {fields: MeetingQuickAddFields} | null;

export function useMeetingDraft(core: QuickAddCore, input: Input) {
  const {editFields, setEditFields, setError, setPending} = core;
  const {initialDate, initialMonthly} = input;
  const [draft, setDraft] = useState<MeetingDraft>(() => makeMeetingDraft(initialDate, initialMonthly));
  // Follow a changed `initialDate`/`initialMonthly` (the Month view's day
  // panel: tapping another day retargets the draft) - but only while the
  // draft is still untouched, so a half-typed meeting never jumps dates. A
  // title of tags only (the prefilled abbreviation tag) counts as untouched.
  // The same draft when nothing changes, so mounting renders nothing twice.
  useEffect(() => {
    setDraft(d => {
      if (d.title.replace(/#\S+/g, '').trim() || d.time.trim()) return d;
      const date = initialDate ?? d.date;
      const monthly = initialMonthly ?? d.monthly;
      return date === d.date && monthly === d.monthly ? d : {...d, date, monthly};
    });
  }, [initialDate, initialMonthly]);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  // Set together with justAdded when the added meeting's date is not in the
  // screen's visible list (isMeetingDateVisible); null otherwise.
  const [addedWhen, setAddedWhen] = useState<string | null>(null);
  // The centre note after "New from this" (a complete string, unlike
  // justAdded's bare title). Mutually exclusive with justAdded: showDraft
  // clears the latter, and any edit or Add clears this one.
  const [copyNote, setCopyNote] = useState<string | null>(null);
  const [tagPage, setTagPage] = useState(0);
  const [selectionOverride, setSelectionOverride] = useState<Selection>(null);
  const [inputFocused, setInputFocused] = useState(false);
  // Whether the date field has focus - shows its -1/Today/+1/+7 strip, drawn by the row.
  const [dateFocused, setDateFocused] = useState(false);
  // Whether the time field has focus - shows its strip (time and length, or the usual slot).
  const [timeFocused, setTimeFocused] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const lastSelectionRef = useRef<Selection>(null);

  const editing = editFields?.kind === 'meeting';
  const fields: MeetingDraft | MeetingEditFields = editFields?.kind === 'meeting' ? editFields.fields : draft;
  /** The edited item's linked file ('' = none); null while creating. */
  const linkedFile = editFields?.kind === 'meeting' ? editFields.fields.linkedFile : null;
  const abbrevTarget = resolveAbbrevFileTarget(fields.title, core.abbrevItems, core.abbrevExcludePath);

  const clearJustAdded = () => {
    if (justAdded !== null) setJustAdded(null);
    if (addedWhen !== null) setAddedWhen(null);
    if (copyNote !== null) setCopyNote(null);
    core.clearTransientMessages();
  };
  const updateEditField = (patch: Partial<MeetingEditFields>) => {
    setEditFields(current => (current?.kind === 'meeting' ? {kind: 'meeting', fields: {...current.fields, ...patch}} : current));
  };
  const update = (patch: Partial<MeetingDraft>) => {
    if (editing) updateEditField(patch);
    else setDraft(d => ({...d, ...patch}));
  };

  /** Puts the title into the draft as it is - the writing help has run, or a chip changed it. */
  const writeTitle = (t: string) => {
    input.onUserEdit?.();
    update({title: t});
    clearJustAdded();
  };
  // The writing help (docs/dev/history/technical-design-writing-help.md §3.5): every typed or recognized change.
  const titleHelp = useWritingHelp({
    field: 'text',
    starterSetups: editing ? null : core.starterSetups,
    value: fields.title,
    write: writeTitle,
    selectionRef: lastSelectionRef,
    setSelectionOverride,
    inputRef,
    recentTags: core.recentTags,
    scopeOf: text => draftScope({text, abbrevItems: core.abbrevItems, excludePath: core.abbrevExcludePath, fixedDestination: input.fixedDestination}),
    suggest: input.form?.suggest,
    onThisFile: input.form?.onThisFile,
    place: text =>
      draftNotePlace({
        text,
        abbrevItems: core.abbrevItems,
        excludePath: core.abbrevExcludePath,
        fixedDestination: input.fixedDestination,
        pageKind: 'meeting',
        date: fields.date,
      }),
  });
  const setTitle = (raw: string) => titleHelp.onChangeText(input.form ? oneLine(raw) : raw);
  /** Puts a date into the draft as it is (the nudge buttons, the writing help). */
  const writeDate = (d: string) => {
    update({date: d});
    clearJustAdded();
  };
  const writeTime = (t: string) => {
    update({time: t});
    clearJustAdded();
  };
  // The date and time strips' hints, worked out only while one of them shows (§3.6).
  // In the form row 3 shows the warning sign while the meeting is open, so they are worked out then too.
  const formOpen = !!input.form && core.displayType === 'meeting' && (core.open === 'meeting' || editing);
  const hints = dateFocused || timeFocused || formOpen ? draftMeetingHints(fields, editing) : NO_MEETING_HINTS;
  const applyUsual = (slot: UsualSlot) => {
    update({date: slot.date, time: slot.endTime ? `${slot.time}-${slot.endTime}` : slot.time});
    clearJustAdded();
  };
  /** The date strip's usual weekday: that date, and the usual time while the time field is empty (§3.2). */
  const applyUsualDate = (slot: UsualSlot) => {
    const date = nextUsualDate(slot, todayIso());
    update(fields.time.trim() ? {date} : {date, time: slot.endTime ? `${slot.time}-${slot.endTime}` : slot.time});
    clearJustAdded();
  };
  // The date and time fields keep no selection of their own; the help only reads what recognition wrote.
  const whenSelectionRef = useRef<Selection>(null);
  const dateHelp = useWritingHelp({
    field: 'date',
    value: fields.date,
    write: writeDate,
    selectionRef: whenSelectionRef,
    setSelectionOverride: ignoreSelection,
    warning: hints.dateWarning,
    usual: hints.usual,
    onUsual: applyUsual,
  });
  const timeHelp = useWritingHelp({
    field: 'time',
    value: fields.time,
    write: writeTime,
    selectionRef: whenSelectionRef,
    setSelectionOverride: ignoreSelection,
    warning: hints.timeWarning,
    usual: hints.usual,
    onUsual: applyUsual,
  });
  const setDate = dateHelp.onChangeText;
  const setTime = timeHelp.onChangeText;
  const clearLinkedFile = () => updateEditField({linkedFile: ''});
  const toggleMonthly = () => {
    if (editFields?.kind === 'meeting') updateEditField({monthly: !editFields.fields.monthly});
    else setDraft(d => ({...d, monthly: !d.monthly}));
  };
  const toggleFocusBlock = () => {
    if (editFields?.kind === 'meeting') updateEditField({focusBlock: !editFields.fields.focusBlock});
    else setDraft(d => ({...d, focusBlock: !d.focusBlock}));
  };
  const insertTag = (tag: string) => {
    const {text, cursor} = insertTagAtPosition(fields.title, tag, lastSelectionRef.current?.start ?? null);
    writeTitle(text);
    const selection = {start: cursor, end: cursor};
    lastSelectionRef.current = selection;
    setSelectionOverride(selection);
  };
  const removeTag = (tag: string) => writeTitle(removeTagFromText(fields.title, tag));
  // No setState here on purpose - see useTaskDraft's module comment.
  const onSelectionChange = (selection: Selection) => {
    lastSelectionRef.current = selection;
    if (selectionOverride) setSelectionOverride(null);
    titleHelp.onSelectionChange(selection);
  };
  const clipboard = clipboardActions(fields.title, lastSelectionRef, setTitle, setSelectionOverride);

  /** Puts `next` into the create draft and shows the Meeting tab ("New from this", "+ Next", a prefill). */
  const showDraft = (next: MeetingDraft, note: string | null) => {
    // Lengths only, never the title (ui/quickAdd/layoutLog.ts).
    log('QuickAdd: meeting draft shown', {titleLength: next.title.length, rowWasHidden: core.displayType !== 'meeting', editing: core.isEditing});
    setDraft(next);
    lastSelectionRef.current = null;
    titleHelp.reset();
    setTagPage(0);
    setJustAdded(null);
    setAddedWhen(null);
    setCopyNote(note);
    setError(null);
    core.setActiveType('meeting');
  };

  /**
   * Validates `source` and composes what the screen saves: the M and F
   * toggles folded in as `#monthly` and `#focusblock`, and `stripTag` (a matched abbreviation, which
   * did its job picking the destination) removed. Shows the error and
   * returns null when the fields are not valid.
   */
  const compose = (source: MeetingDraft, stripTag: string | null): Composed => {
    const result = validateMeetingFields(source.title, source.date, source.time);
    if (!result.ok) {
      setError(result.error, result.field);
      return null;
    }
    const title = setFocusBlock(setHighlight(stripTag ? removeTagFromText(source.title.trim(), stripTag) : source.title.trim(), source.monthly), source.focusBlock);
    return {fields: {title, date: source.date, time: result.time, endTime: result.endTime, days: result.days}};
  };
  /** The status text after a meeting was added at `destination`. */
  const addedText = (title: string, destination: Destination) =>
    `Added meeting "${truncateItemName(meetingDisplayTitle({title}), 40)}" to ${destinationLabel(destination)}`;

  const submitCreate = () => {
    Keyboard.dismiss();
    // The Add-twice rule: an unanswered flagged tag is shown once more first.
    if (!titleHelp.confirmAdd()) return;
    // The matched abbreviation tag did its job picking the destination; a
    // title that is only that tag counts as empty.
    const source = abbrevTarget ? {...draft, title: removeTagFromText(draft.title.trim(), abbrevTarget.tag)} : draft;
    const composed = compose(source, null);
    if (!composed) return;
    const destination = abbrevTarget ? abbrevDestination(abbrevTarget) : input.fixedDestination;
    const prefill = core.abbrevPrefill(abbrevTarget);
    const addedDate = draft.date;
    setError(null);
    setPending(true);
    input
      .onAddMeeting(composed.fields, destination, input.linkedFileForAdd?.())
      .then(() => {
        setDraft({...makeMeetingDraft(initialDate, initialMonthly), title: prefill});
        titleHelp.reset();
        const end = {start: prefill.length, end: prefill.length};
        lastSelectionRef.current = prefill ? end : null;
        if (prefill) setSelectionOverride(end);
        setCopyNote(null);
        setJustAdded(addedText(composed.fields.title, destination));
        const visible = input.isMeetingDateVisible;
        setAddedWhen(visible && !visible(addedDate) ? describeAddedDate(addedDate) : null);
        setTagPage(0);
        core.recordTags(extractContextTags(composed.fields.title));
      })
      .catch(e => setError(errorMessage(e)))
      .finally(() => setPending(false));
  };

  const submitEdit = (): Promise<boolean> => {
    if (!editFields || editFields.kind !== 'meeting') return Promise.resolve(true);
    Keyboard.dismiss();
    const composed = compose(editFields.fields, null);
    if (!composed) return Promise.resolve(false);
    const title = composed.fields.title;
    setError(null);
    setPending(true);
    return (input.onSaveEditMeeting ?? (() => Promise.resolve()))(composed.fields, editFields.fields.linkedFile)
      .then(saved => {
        if (saved === false) return false;
        core.setSavedNote(`Saved meeting "${truncateItemName(meetingDisplayTitle({title}), 40)}"`);
        core.recordTags(extractContextTags(title));
        return true;
      })
      .catch(e => {
        setError(errorMessage(e));
        return false;
      })
      .finally(() => setPending(false));
  };

  /** Edit-mode quick-file: Save's composition plus the matched tag stripped. */
  const quickFilePayload = (target: AbbrevFileMatch) => {
    if (editFields?.kind !== 'meeting') return null;
    const composed = compose(editFields.fields, target.tag);
    if (!composed) return null;
    return {
      payload: {kind: 'meeting' as const, fields: composed.fields, linkedFile: editFields.fields.linkedFile},
      tags: extractContextTags(composed.fields.title),
    };
  };

  /** ✕ on the form: the draft goes, the screen's date stays (quickadd-redesign §11 G5). */
  const resetDraft = () => {
    setDraft(makeMeetingDraft(initialDate, initialMonthly));
    titleHelp.reset();
    lastSelectionRef.current = null;
    setCopyNote(null);
  };

  return {
    draft,
    resetDraft,
    setDraft,
    fields,
    editing,
    linkedFile,
    abbrevTarget,
    justAdded,
    setJustAdded,
    addedWhen,
    setAddedWhen,
    copyNote,
    setCopyNote,
    tagPage,
    setTagPage,
    selectionOverride,
    inputFocused,
    setInputFocused,
    dateFocused,
    setDateFocused,
    inputRef,
    lastSelectionRef,
    clearJustAdded,
    setTitle,
    titleHelp,
    setDate,
    writeDate,
    dateHelp,
    setTime,
    timeHelp,
    timeFocused,
    setTimeFocused,
    clearLinkedFile,
    toggleMonthly,
    toggleFocusBlock,
    insertTag,
    removeTag,
    onSelectionChange,
    clipboard,
    showDraft,
    compose,
    hints,
    writeTime,
    applyUsual,
    applyUsualDate,
    addedText,
    submitCreate,
    submitEdit,
    quickFilePayload,
  };
}

export type MeetingDraftState = ReturnType<typeof useMeetingDraft>;
