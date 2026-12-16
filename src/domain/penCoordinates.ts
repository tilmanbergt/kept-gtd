// Origin: Manuscript (tilmanbergt/manuscript) src/domain/penCoordinates.ts; `rectOfRecognizeResult` from its markerStrokes.ts.
/**
 * What a pen-up carries, and how its strokes are recognised again: the payload's elements, the pen
 * (EMR) coordinates turned into page pixels, and "the same stroke" by its place
 * (supernote-host-facts.md: a uuid names one read, not a stroke;
 * docs/dev/history/technical-design-day-page.md §2.2). Pure.
 */
import type {PxRect} from './marks';

/** A point as the SDK's accessors give it. */
export type XY = {x: number; y: number};

/** How far apart two rects of the same stroke may be (page pixels per edge). */
export const SAME_STROKE_PX = 3;

/** A pen-up payload's elements (an array, or one object). */
export function payloadItems(payload: unknown): Array<Record<string, unknown>> {
  const items = Array.isArray(payload) ? payload : payload && typeof payload === 'object' ? [payload] : [];
  return items.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item));
}

/** A pen-up element's `recognizeResult` (the stroke's rect) as a rect; null when it isn't one. */
export function rectOfRecognizeResult(raw: unknown): PxRect | null {
  const r = raw as {up_left_point_x?: unknown; up_left_point_y?: unknown; down_right_point_x?: unknown; down_right_point_y?: unknown} | null | undefined;
  if (
    !r ||
    typeof r.up_left_point_x !== 'number' ||
    typeof r.up_left_point_y !== 'number' ||
    typeof r.down_right_point_x !== 'number' ||
    typeof r.down_right_point_y !== 'number'
  ) {
    return null;
  }
  return {left: r.up_left_point_x, top: r.up_left_point_y, right: r.down_right_point_x, bottom: r.down_right_point_y};
}

/**
 * Pen (EMR) coordinates of a pen-up's points to page pixels: x runs along the page's height,
 * y back across its width (device finding, supernote-host-facts.md).
 */
export function emrToPage(points: XY[], maxX: number, maxY: number, size: {width: number; height: number}): XY[] {
  return points.map(point => ({x: ((maxY - point.y) * size.width) / maxY, y: (point.x * size.height) / maxX}));
}

/** Whether points can't be page pixels: some lie outside the page. */
export function looksLikePenCoordinates(points: XY[], size: {width: number; height: number}): boolean {
  return points.some(point => point.x > size.width + 1 || point.y > size.height + 1);
}

/** Two rects of the same stroke: every edge within `SAME_STROKE_PX`. */
export function sameStroke(a: PxRect, b: PxRect): boolean {
  return (
    Math.abs(a.left - b.left) <= SAME_STROKE_PX &&
    Math.abs(a.top - b.top) <= SAME_STROKE_PX &&
    Math.abs(a.right - b.right) <= SAME_STROKE_PX &&
    Math.abs(a.bottom - b.bottom) <= SAME_STROKE_PX
  );
}
