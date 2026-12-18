/**
 * Settings → Note setups → Day page (docs/dev/history/technical-design-day-page-layouts.md §3.5,
 * L1-L3, L16): the page layouts (list, + New layout) with the selected layout's preview on the
 * left; on the right the selected layout's values or what holds for all day pages (folder, when
 * ink is replaced, colour feedback, the templates line with Remove unused…). Built from Note
 * setups' pieces: its header row with Save / Cancel, its list rows, its two columns. Nothing is
 * stored before Save; Remove unused… acts at once, after its question.
 */
import React, {useState} from 'react';
import {LayoutChangeEvent, Pressable, Text, TextInput, View} from 'react-native';
import {PRINT_FROM_LABELS, REPLACE_MODE_LABELS, ReplaceMode} from '../../../domain/dayPage/dayPageSettings';
import {layoutSummary, STEPPERS, stepperHint, stepperValue, TOOLBAR_LABELS, WEEKDAY_LABELS} from '../../../domain/dayPage/layoutEditing';
import {PrintFrom, ToolbarSide} from '../../../domain/dayPage/layout';
import {GtdParaSettings} from '../../../domain/settings';
import MiniTabs, {MiniTabDef} from '../../../ui/MiniTabs';
import StepperRow from '../../../ui/StepperRow';
import {COLORS} from '../../../ui/theme';
import CheckToggle from '../CheckToggle';
import ScrollColumn from '../ScrollColumn';
import SettingSwitch from '../SettingSwitch';
import {styles} from '../settingsStyles';
import {setupStyles} from '../noteSetups/noteSetupsStyles';
import DayPagePreview from './DayPagePreview';
import {dayPageStyles} from './dayPageStyles';
import {DayPageDraft} from './useDayPageDraft';

type Panel = 'layout' | 'all';
const PANEL_TABS: MiniTabDef<Panel>[] = [
  {key: 'layout', label: 'Layout'},
  {key: 'all', label: 'For all day pages'},
];
const FROM: PrintFrom[] = ['next', 'due', 'none'];
const SIDES: ToolbarSide[] = ['left', 'right', 'top', 'bottom', 'none'];
const MODES: ReplaceMode[] = ['dot', 'immediate', 'onOpen'];
/** The preview's widest size (settings px); narrower when the column is. */
const PREVIEW_MAX_WIDTH = 420;

export default function DayPageSettingsPage(props: {
  draft: DayPageDraft;
  values: GtdParaSettings;
  textColor: string;
  borderColor: string;
  placeholderColor: string;
}): React.JSX.Element | null {
  const {draft, values, textColor, borderColor, placeholderColor} = props;
  const [panel, setPanel] = useState<Panel>('layout');
  const [columnWidth, setColumnWidth] = useState(0);
  const dayPage = draft.draft;
  const selected = draft.selected;
  if (!dayPage || !selected) {return null;}
  const onColumn = (e: LayoutChangeEvent) => setColumnWidth(e.nativeEvent.layout.width);
  const templates = draft.templates;

  return (
    <View style={setupStyles.page}>
      <View style={setupStyles.headerRow}>
        <Pressable onPress={draft.handleCancel} hitSlop={8}>
          <Text style={[setupStyles.headerBack, {color: textColor}]}>‹ Note setups</Text>
        </Pressable>
        <Text style={[setupStyles.headerTitle, {color: textColor}]} numberOfLines={1}>
          Day page
        </Text>
        <View style={setupStyles.headerButtons}>
          <Pressable style={[styles.saveButton, styles.saveButtonWide, setupStyles.headerSave]} onPress={draft.handleSave}>
            <Text style={styles.saveButtonText}>Save</Text>
          </Pressable>
          <Pressable style={styles.cancelButton} onPress={draft.handleCancel} hitSlop={8}>
            <Text style={[styles.cancelButtonText, {color: textColor}]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
      <View style={setupStyles.layoutColumns}>
        <ScrollColumn left>
          <View onLayout={onColumn}>
            <Text style={[styles.label, {color: textColor}]}>Page layouts</Text>
            <Pressable onPress={draft.handleNew} hitSlop={8} style={styles.addDefRow}>
              <Text style={[styles.addDefRowText, {color: textColor}]}>+ New layout</Text>
            </Pressable>
            {dayPage.layouts.map(def => (
              <Pressable
                key={def.id}
                onPress={() => draft.setSelectedId(def.id)}
                hitSlop={4}
                style={[setupStyles.setupRow, def.id === selected.id && setupStyles.defaultRow, {borderColor}]}>
                <View style={setupStyles.setupRowMain}>
                  <Text style={[setupStyles.setupRowName, {color: textColor}]} numberOfLines={1}>
                    {def.name}
                  </Text>
                  <Text style={[setupStyles.setupRowMeta, {color: textColor}]} numberOfLines={1}>
                    {layoutSummary(def, dayPage.weekdays)}
                  </Text>
                </View>
              </Pressable>
            ))}
            {columnWidth > 0 && (
              <DayPagePreview def={selected} settings={values} width={Math.min(columnWidth, PREVIEW_MAX_WIDTH)} textColor={textColor} borderColor={borderColor} />
            )}
          </View>
        </ScrollColumn>
        <ScrollColumn>
          <MiniTabs tabs={PANEL_TABS} activeKey={panel} onChange={setPanel} textColor={textColor} borderColor={borderColor} />
          {panel === 'layout' ? (
            <View>
              <View style={setupStyles.fieldRow}>
                <Text style={[setupStyles.fieldLabel, {color: textColor}]}>Name</Text>
                <TextInput
                  style={[styles.input, setupStyles.fieldControl, {color: textColor, borderColor}]}
                  value={selected.name}
                  onChangeText={draft.handleRename}
                  placeholder="Workday"
                  placeholderTextColor={placeholderColor}
                />
              </View>
              <View style={dayPageStyles.chipRow}>
                {WEEKDAY_LABELS.map((label, index) => {
                  const on = dayPage.weekdays[index] === selected.id;
                  return (
                    <Pressable
                      key={label}
                      onPress={() => draft.handleWeekday(index)}
                      hitSlop={4}
                      accessibilityState={{selected: on}}
                      style={[dayPageStyles.chip, {borderColor: on ? COLORS.accent : borderColor}, on && dayPageStyles.chipOn]}>
                      <Text style={[dayPageStyles.chipText, {color: on ? COLORS.accentText : textColor}]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {STEPPERS.map(s => (
                <StepperRow
                  key={s.key}
                  label={s.label}
                  value={stepperValue(selected, s.key)}
                  unit={s.unit}
                  hint={stepperHint(selected, s.key)}
                  onStep={direction => draft.handleStep(s.key, direction)}
                  textColor={textColor}
                  borderColor={borderColor}
                />
              ))}
              <Text style={[styles.label, {color: textColor}]}>From</Text>
              <View style={styles.toggleRowInline}>
                {FROM.map(from => (
                  <CheckToggle key={from} inline label={PRINT_FROM_LABELS[from]} checked={selected.printFrom === from} onPress={() => draft.handleSetLayout({printFrom: from})} textColor={textColor} />
                ))}
              </View>
              <Text style={[styles.label, {color: textColor}]}>Toolbar, kept free</Text>
              <View style={styles.toggleRowInline}>
                {SIDES.map(side => (
                  <CheckToggle key={side} inline label={TOOLBAR_LABELS[side]} checked={selected.toolbar === side} onPress={() => draft.handleSetLayout({toolbar: side})} textColor={textColor} />
                ))}
              </View>
              <View style={dayPageStyles.actions}>
                <Pressable onPress={draft.handleCopy} hitSlop={8}>
                  <Text style={[setupStyles.rowDeleteText, dayPageStyles.action, {color: textColor}]}>Copy</Text>
                </Pressable>
                <Pressable onPress={draft.handleDelete} hitSlop={8}>
                  <Text style={[setupStyles.rowDeleteText, dayPageStyles.action, {color: textColor}]}>Delete layout…</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View>
              <View style={styles.field}>
                <Text style={[styles.label, {color: textColor}]}>Folder of the yearly notes</Text>
                <TextInput
                  style={[styles.input, {color: textColor, borderColor}]}
                  value={draft.folderText}
                  onChangeText={draft.setFolderText}
                  placeholder="Note/Days"
                  placeholderTextColor={placeholderColor}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, {color: textColor}]}>Replace handwriting with text</Text>
                {MODES.map(mode => (
                  <CheckToggle key={mode} label={REPLACE_MODE_LABELS[mode]} checked={dayPage.replaceMode === mode} onPress={() => draft.patch({replaceMode: mode})} textColor={textColor} />
                ))}
              </View>
              <SettingSwitch
                label="Colour feedback"
                on={dayPage.colourFeedback}
                onPress={() => draft.patch({colourFeedback: !dayPage.colourFeedback})}
                hint="The box you draw turns dark grey, then black or light grey. Off: Kept changes none of your strokes."
                textColor={textColor}
              />
              <View style={styles.field}>
                <Text style={[styles.label, {color: textColor}]}>
                  {templates ? `Templates: ${templates.inUse.length} in use · ${templates.unused.length} unused` : 'Templates: …'}
                </Text>
                {templates && templates.unused.length > 0 && (
                  <Pressable onPress={draft.handleRemoveUnused} disabled={draft.busy} hitSlop={8}>
                    <Text style={[setupStyles.linkText, {color: textColor}]}>{draft.busy ? 'Removing…' : 'Remove unused…'}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </ScrollColumn>
      </View>
    </View>
  );
}
