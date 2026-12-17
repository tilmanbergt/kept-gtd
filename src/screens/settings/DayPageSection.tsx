/**
 * Settings → Features → Day page (docs/dev/history/technical-design-day-page.md §8, §3.3): the
 * yearly notes' folder (with its own Save), when ink is replaced, how many todos are printed,
 * colour feedback, and Redraw template. Shown only while the Day page switch is on; every choice
 * but the folder is stored at once. Messages go through the status slot.
 */
import React, {useState} from 'react';
import {Text, TextInput, View} from 'react-native';
import {
  DayPageSettings,
  normaliseDayFolder,
  REPLACE_MODE_LABELS,
  ReplaceMode,
  valuesOf,
} from '../../domain/dayPage/dayPageSettings';
import {MAX_PRINTED_TODOS} from '../../domain/dayPage/printed';
import {dayTemplateDrawnText} from '../../domain/fileChangeText';
import {displayPath} from '../../supernote/devicePaths';
import {ensureTemplate, TEMPLATE_FOLDER} from '../../storage/dayPage/template';
import {forgetDayPages} from '../../storage/dayPage/dayNote';
import PillButton from '../../ui/PillButton';
import {useStatus} from '../../ui/status/StatusProvider';
import {StatusMessage} from '../../ui/status/types';
import {errorMessage} from '../../utils/errorMessage';
import {logError} from '../../utils/log';
import CheckToggle from './CheckToggle';
import SettingSwitch from './SettingSwitch';
import {styles} from './settingsStyles';

interface Props {
  dayPage: DayPageSettings;
  onChange: (next: DayPageSettings) => Promise<void>;
  textColor: string;
  borderColor: string;
  placeholderColor: string;
}

const MODES: ReplaceMode[] = ['dot', 'immediate', 'onOpen'];

export default function DayPageSection({dayPage, onChange, textColor, borderColor, placeholderColor}: Props): React.JSX.Element {
  const [folder, setFolder] = useState(dayPage.folder);
  const [message, setMessage] = useState<StatusMessage | null>(null);
  const [drawing, setDrawing] = useState(false);
  useStatus('Settings.dayPage', message ? {...message, onDismiss: () => setMessage(null)} : null);

  const store = async (next: DayPageSettings) => {
    try {
      await onChange(next);
    } catch (e) {
      setMessage({kind: 'error', text: `Not saved: ${errorMessage(e)}`});
    }
  };

  const saveFolder = async () => {
    const clean = normaliseDayFolder(folder);
    if (!clean) {
      setMessage({kind: 'error', text: 'The folder must be inside Note, like Note/Days.'});
      return;
    }
    setFolder(clean);
    forgetDayPages();
    await store({...dayPage, folder: clean});
    setMessage({kind: 'success', text: `Day pages go to ${clean}.`});
  };

  const redraw = async () => {
    setDrawing(true);
    try {
      const {path} = await ensureTemplate(valuesOf(dayPage.layouts[0]), {redraw: true});
      setMessage({kind: 'success', text: dayTemplateDrawnText(path.slice(path.lastIndexOf('/') + 1), displayPath(TEMPLATE_FOLDER))});
    } catch (e) {
      logError('DayPageSection: redraw template failed', errorMessage(e));
      setMessage({kind: 'error', text: `The template was not drawn: ${errorMessage(e)}`});
    } finally {
      setDrawing(false);
    }
  };

  return (
    <View>
      <View style={styles.field}>
        <Text style={[styles.label, {color: textColor}]}>Folder of the yearly notes</Text>
        <TextInput
          style={[styles.input, {color: textColor, borderColor}]}
          value={folder}
          onChangeText={setFolder}
          placeholder="Note/Days"
          placeholderTextColor={placeholderColor}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.field}>
          <PillButton label="Save" primary onPress={saveFolder} textColor={textColor} borderColor={borderColor} />
        </View>
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, {color: textColor}]}>Replace handwriting with text</Text>
        {MODES.map(mode => (
          <CheckToggle
            key={mode}
            label={REPLACE_MODE_LABELS[mode]}
            checked={dayPage.replaceMode === mode}
            onPress={() => store({...dayPage, replaceMode: mode})}
            textColor={textColor}
          />
        ))}
      </View>
      <View style={styles.field}>
        <Text style={[styles.label, {color: textColor}]}>Todos printed on the page</Text>
        <View style={styles.toggleRowInline}>
          {Array.from({length: MAX_PRINTED_TODOS + 1}, (_, n) => (
            <CheckToggle
              key={n}
              inline
              label={String(n)}
              checked={dayPage.layouts[0].printedTodos === n}
              onPress={() => store({...dayPage, layouts: [{...dayPage.layouts[0], printedTodos: n}, ...dayPage.layouts.slice(1)]})}
              textColor={textColor}
            />
          ))}
        </View>
      </View>
      <SettingSwitch
        label="Colour feedback"
        on={dayPage.colourFeedback}
        onPress={() => store({...dayPage, colourFeedback: !dayPage.colourFeedback})}
        hint="The box you draw turns dark grey, then black or light grey. Off: Kept changes none of your strokes."
        textColor={textColor}
      />
      <View style={styles.field}>
        <PillButton label={drawing ? 'Drawing…' : 'Redraw template'} disabled={drawing} onPress={redraw} textColor={textColor} borderColor={borderColor} />
      </View>
    </View>
  );
}
