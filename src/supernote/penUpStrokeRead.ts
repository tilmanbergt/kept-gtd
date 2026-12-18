// Origin: Manuscript (tilmanbergt/manuscript) src/supernote/penUpStrokeRead.ts.
import {ElementDataAccessor, ElementPointDataType} from 'sn-plugin-lib';
import type {XY} from '../domain/penCoordinates';
import {errorMessage} from '../utils/errorMessage';

/**
 * Reads behind the pen-up record (docs/dev/history/technical-design-day-page.md §2.2): a stroke's
 * points and pressures by its pen-up uuid, in pen coordinates (24-49 ms on the A5 X,
 * supernote-host-facts.md).
 */

/** A stroke's points and pressures read at its pen-up, or why not. Never throws. */
export type PenUpStroke = {points: XY[]; pressures: number[]; ms: number; error: string | null};

export async function readPenUpStroke(uuid: string): Promise<PenUpStroke> {
  const start = Date.now();
  try {
    const points = new ElementDataAccessor<XY>(uuid, ElementPointDataType.STROKE_SAMPLE_POINT, 'point');
    const count = await points.size();
    const read = count > 0 ? await points.getRange(0, count) : [];
    const pressureAccessor = new ElementDataAccessor<number>(uuid, ElementPointDataType.STROKE_PRESSURE_POINT, 'number');
    const pressureCount = await pressureAccessor.size();
    const pressures = pressureCount > 0 ? await pressureAccessor.getRange(0, pressureCount) : [];
    return {
      points: read.filter(point => typeof point?.x === 'number' && typeof point?.y === 'number').map(point => ({x: point.x, y: point.y})),
      pressures: pressures.filter(value => typeof value === 'number'),
      ms: Date.now() - start,
      error: count < 0 ? `size ${count}` : null,
    };
  } catch (caught) {
    return {points: [], pressures: [], ms: Date.now() - start, error: errorMessage(caught)};
  }
}
