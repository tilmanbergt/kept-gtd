/**
 * A mark's picture (docs/dev/history/technical-design-day-page.md §6.3): the PNG a lasso mark has,
 * or - for a day-page mark, which has none - its strokes drawn from the mark's data. Used in the
 * marks column and the capture panel. Black on the white picture box, as on the page.
 */
import React, {useEffect, useState} from 'react';
import {Image, ImageStyle, StyleProp} from 'react-native';
import {Path, Svg} from 'react-native-svg';
import {strokeDrawing, StrokeDrawing} from '../../domain/strokePicture';
import {dayMarkStrokes} from '../../storage/marks';
import {errorMessage} from '../../utils/errorMessage';
import {logWarn} from '../../utils/log';

/** Drawings already made, by mark id (a mark's strokes never change). */
const drawings = new Map<string, StrokeDrawing | null>();

interface Props {
  markId: string;
  /** The PNG, when the mark has one. */
  uri: string | null;
  style: StyleProp<ImageStyle>;
}

export default function StrokePicture({markId, uri, style}: Props): React.JSX.Element | null {
  const [drawing, setDrawing] = useState<StrokeDrawing | null>(drawings.get(markId) ?? null);
  useEffect(() => {
    if (drawings.has(markId)) {
      setDrawing(drawings.get(markId) ?? null);
      return;
    }
    let cancelled = false;
    dayMarkStrokes(markId)
      .then(strokes => {
        const made = strokes ? strokeDrawing(strokes) : null;
        drawings.set(markId, made);
        if (!cancelled) setDrawing(made);
      })
      .catch(e => logWarn('StrokePicture: reading the strokes failed', markId, errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [markId]);
  if (drawing) {
    return (
      <Svg width="100%" height="100%" viewBox={drawing.viewBox} testID={`strokes-${markId}`}>
        {drawing.paths.map((d, i) => (
          <Path key={i} d={d} stroke="#000000" strokeWidth={drawing.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        ))}
      </Svg>
    );
  }
  return uri ? <Image source={{uri}} style={style} resizeMode="contain" /> : null;
}
