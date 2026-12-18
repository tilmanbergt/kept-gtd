/**
 * The selected layout as its page will look (docs/dev/history/technical-design-day-page-layouts.md
 * §3.5): its template plus today's header, meetings and printed todos, drawn by the native renderer
 * 400 ms after the last change (an older result is dropped, so the steppers stay quick) and shown
 * with `Image` from `file://`, as ui/NoteTemplatePreview.tsx shows a background. While values can't
 * make a page, the reason stands in the box instead.
 */
import React, {useEffect, useRef, useState} from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {DayLayoutDef, valuesOf} from '../../../domain/dayPage/dayPageSettings';
import {layoutProblem, PAGE} from '../../../domain/dayPage/layout';
import {todayIso} from '../../../domain/meetingTime';
import {GtdParaSettings} from '../../../domain/settings';
import {renderDayPreview} from '../../../storage/dayPage/preview';
import {printedContent} from '../../../storage/dayPage/refresh';
import {FONT} from '../../../ui/theme';
import {errorMessage} from '../../../utils/errorMessage';
import {logWarn} from '../../../utils/log';
import {useEinkRefreshOnLoad} from '../../../utils/screenRefresh';

/** How long the preview waits after the last change before drawing. */
export const PREVIEW_DELAY_MS = 400;

export default function DayPagePreview(props: {
  def: DayLayoutDef;
  settings: GtdParaSettings;
  width: number;
  textColor: string;
  borderColor: string;
}): React.JSX.Element {
  const {def, settings, width, textColor, borderColor} = props;
  const values = valuesOf(def);
  const problem = layoutProblem(values);
  const key = JSON.stringify(values) + def.printFrom;
  const [path, setPath] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const request = useRef(0);
  useEinkRefreshOnLoad(path === null && !problem);

  useEffect(() => {
    if (problem) {return;}
    const mine = ++request.current;
    setPath(null);
    const timer = setTimeout(() => {
      const today = todayIso();
      const content = printedContent(settings, today, def.printFrom, null);
      renderDayPreview(values, {date: today, refreshedAt: new Date(), meetings: content.meetings, todos: content.todos})
        .then(p => {
          if (mine === request.current) {setPath(p);}
        })
        .catch(e => {
          logWarn('DayPagePreview: drawing failed', errorMessage(e));
          if (mine === request.current) {setFailed(key);}
        });
    }, PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
    // `key` stands for the values and From; `settings` changes don't redraw an open preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, problem]);

  const height = Math.round(width * (PAGE.height / PAGE.width));
  return (
    <View style={[styles.box, {width, height, borderColor}]}>
      {problem ? (
        <Text style={[styles.note, {color: textColor}]}>{problem}</Text>
      ) : path && failed !== key ? (
        <Image key={path} source={{uri: `file://${path}`}} style={StyleSheet.absoluteFill} resizeMode="contain" onError={() => setFailed(key)} />
      ) : (
        <Text style={[styles.note, {color: textColor}]}>{failed === key ? 'No preview.' : 'Drawing…'}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {borderWidth: 1, borderRadius: 4, overflow: 'hidden', backgroundColor: '#ffffff'},
  note: {fontSize: FONT.small, padding: 8, opacity: 0.7},
});
