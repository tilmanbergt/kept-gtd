/**
 * Settings → Note setups → Day page's editing state
 * (docs/dev/history/technical-design-day-page-layouts.md §3.5): the day page settings as a draft
 * (discarded on Cancel, written on Save - nothing changes before), the selected layout, and every
 * action on them; plus the templates line and Remove unused…, which act at once after their
 * question. Held by useNoteSetupDraft, so an unsaved draft survives switching sub-tabs, as a note
 * setup's does. Messages go through the status slot.
 */
import {Dispatch, SetStateAction, useCallback, useState} from 'react';
import {copyLayout, DayLayoutDef, DayPageSettings, dayPageOf, deleteLayout, MAX_LAYOUT_NAME, normaliseDayFolder} from '../../../domain/dayPage/dayPageSettings';
import {assignWeekday, firstLayoutProblem, newLayout, StepperKey, stepLayout} from '../../../domain/dayPage/layoutEditing';
import {dayTemplatesRemovedText, dayTemplatesRemoveQuestion} from '../../../domain/fileChangeText';
import {todayIso} from '../../../domain/meetingTime';
import {GtdParaSettings} from '../../../domain/settings';
import {forgetDayPages} from '../../../storage/dayPage/dayNote';
import {TEMPLATE_FOLDER} from '../../../storage/dayPage/template';
import {removeTemplates, scanTemplates, TemplateScan} from '../../../storage/dayPage/templateCleanup';
import {patchSettings} from '../../../storage/settingsStorage';
import {displayPath} from '../../../supernote/devicePaths';
import {useStatus} from '../../../ui/status/StatusProvider';
import {StatusMessage} from '../../../ui/status/types';
import {useStatusConfirm} from '../../../ui/useStatusConfirm';
import {errorMessage} from '../../../utils/errorMessage';
import {log, logError} from '../../../utils/log';

function copyOf<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function useDayPageDraft(values: GtdParaSettings, setValues: Dispatch<SetStateAction<GtdParaSettings>>, onClose: () => void) {
  const [draft, setDraft] = useState<DayPageSettings | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [folderText, setFolderText] = useState('');
  const [templates, setTemplates] = useState<TemplateScan | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<StatusMessage | null>(null);
  useStatus('Settings.dayPageLayouts', message ? {...message, onDismiss: () => setMessage(null)} : null);
  const confirm = useStatusConfirm('Settings.dayPageConfirm');

  const selected: DayLayoutDef | null = draft?.layouts.find(l => l.id === selectedId) ?? draft?.layouts[0] ?? null;

  const rescan = useCallback(async (dayPage: DayPageSettings) => {
    try {
      setTemplates(await scanTemplates(dayPage, todayIso()));
    } catch (e) {
      logError('DayPageSettings: scanning the templates failed', errorMessage(e));
      setTemplates(null);
    }
  }, []);

  /** Opens the page with a fresh draft of what is stored. */
  const open = () => {
    const stored = copyOf(dayPageOf(values));
    setDraft(stored);
    setSelectedId(stored.layouts[0].id);
    setFolderText(stored.folder);
    setMessage(null);
    setTemplates(null);
    rescan(stored);
  };

  const close = () => {
    setDraft(null);
    setMessage(null);
    onClose();
  };

  const updateSelected = (fn: (def: DayLayoutDef) => DayLayoutDef) =>
    setDraft(prev => (prev ? {...prev, layouts: prev.layouts.map(l => (l.id === (selected?.id ?? '') ? fn(l) : l))} : prev));

  const patch = (p: Partial<DayPageSettings>) => setDraft(prev => (prev ? {...prev, ...p} : prev));

  const handleStep = (key: StepperKey, direction: 1 | -1) => updateSelected(def => stepLayout(def, key, direction));
  const handleSetLayout = (p: Partial<DayLayoutDef>) => updateSelected(def => ({...def, ...p}));
  const handleRename = (name: string) => updateSelected(def => ({...def, name: name.slice(0, MAX_LAYOUT_NAME)}));

  const handleNew = () => {
    if (!draft) {return;}
    const next = newLayout(draft);
    setDraft(next.dayPage);
    setSelectedId(next.id);
  };

  const handleCopy = () => {
    if (!draft || !selected) {return;}
    const next = copyLayout(draft, selected.id);
    setDraft(next.dayPage);
    setSelectedId(next.id);
  };

  const handleWeekday = (index: number) => {
    if (draft && selected) {setDraft(assignWeekday(draft, index, selected.id));}
  };

  /** Delete layout…: refused for the last one; otherwise asked, then gone from the draft (Save writes it). */
  const handleDelete = async () => {
    if (!draft || !selected) {return;}
    const next = deleteLayout(draft, selected.id);
    if (!next) {
      setMessage({kind: 'error', text: 'The last layout can\'t be deleted: every day page needs one.'});
      return;
    }
    const ok = await confirm({
      text: `Delete the layout ${selected.name}?`,
      detail: `Its days get ${next.layouts[0].name}. Pages already made with it keep their look. Nothing is stored before Save.`,
      actionLabel: 'Delete',
    });
    if (!ok) {return;}
    setDraft(next);
    setSelectedId(next.layouts[0].id);
  };

  /** Checks the folder and every layout, then writes the day page settings at once. */
  const handleSave = async () => {
    if (!draft) {return;}
    const folder = normaliseDayFolder(folderText);
    if (!folder) {
      setMessage({kind: 'error', text: 'The folder must be inside Note, like Note/Days.'});
      return;
    }
    const problem = firstLayoutProblem(draft);
    if (problem) {
      setSelectedId(problem.id);
      setMessage({kind: 'error', text: `${problem.name}: ${problem.problem} Not saved.`});
      return;
    }
    const dayPage: DayPageSettings = {...draft, folder, layouts: draft.layouts.map(l => ({...l, name: l.name.trim() || `Layout ${l.id}`}))};
    const folderChanged = folder !== dayPageOf(values).folder;
    setValues(prev => ({...prev, dayPage}));
    try {
      await patchSettings({dayPage});
      if (folderChanged) {forgetDayPages();}
      log('DayPageSettings: saved', `layouts=${dayPage.layouts.length}`, folderChanged ? 'folder changed' : 'same folder');
      close();
    } catch (e) {
      logError('DayPageSettings: saving failed', errorMessage(e));
      setMessage({kind: 'error', text: `Not saved: ${errorMessage(e)}`});
    }
  };

  /** Remove unused…: asks with the count and the folder, then deletes only those templates. */
  const handleRemoveUnused = async () => {
    if (!templates || templates.unused.length === 0 || busy) {return;}
    const paths = templates.unused;
    const question = dayTemplatesRemoveQuestion(paths.length, displayPath(TEMPLATE_FOLDER));
    if (!(await confirm(question))) {return;}
    setBusy(true);
    try {
      const done = await removeTemplates(paths, question.text);
      setMessage({kind: 'success', text: dayTemplatesRemovedText(done, paths.length)});
    } catch (e) {
      setMessage({kind: 'error', text: `Nothing deleted: ${errorMessage(e)}`});
    } finally {
      setBusy(false);
      const stored = dayPageOf(values);
      await rescan({...stored, layouts: [...stored.layouts, ...(draft?.layouts ?? [])]});
    }
  };

  return {
    draft,
    selected,
    folderText,
    setFolderText,
    templates,
    busy,
    open,
    patch,
    setSelectedId,
    handleStep,
    handleSetLayout,
    handleRename,
    handleNew,
    handleCopy,
    handleWeekday,
    handleDelete,
    handleSave,
    handleCancel: close,
    handleRemoveUnused,
  };
}

export type DayPageDraft = ReturnType<typeof useDayPageDraft>;
