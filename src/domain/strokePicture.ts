/**
 * A picture of handwriting from its stored strokes (docs/dev/history/technical-design-day-page.md
 * §6.3): a day-page mark has no PNG - Kept already had its strokes - so the marks screen draws them.
 * Each stroke becomes one SVG path in page pixels; the view box is their bounds with a margin, so
 * the picture fits any box. Pure.
 */
import {StoredStroke, strokeBounds} from './marks';

export interface StrokeDrawing {
  viewBox: string;
  paths: string[];
  /** Line width in page pixels. */
  width: number;
}

const MARGIN = 12;
const LINE = 4;

/** The strokes as paths and the view box around them; null when they have no points. */
export function strokeDrawing(strokes: StoredStroke[]): StrokeDrawing | null {
  const {rect} = strokeBounds(strokes);
  if (!rect) return null;
  const paths: string[] = [];
  for (const s of strokes) {
    if (s.points.length < 2) continue;
    let d = `M${s.points[0]} ${s.points[1]}`;
    for (let i = 2; i + 1 < s.points.length; i += 2) d += ` L${s.points[i]} ${s.points[i + 1]}`;
    if (s.points.length === 2) d += ` L${s.points[0] + 1} ${s.points[1]}`;
    paths.push(d);
  }
  const w = rect.right - rect.left + 2 * MARGIN;
  const h = rect.bottom - rect.top + 2 * MARGIN;
  return {viewBox: `${rect.left - MARGIN} ${rect.top - MARGIN} ${w} ${h}`, paths, width: LINE};
}
