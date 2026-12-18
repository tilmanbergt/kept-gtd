// Origin: Manuscript (tilmanbergt/manuscript) src/domain/penUpRecord.ts, trimmed to what the day page needs.
/**
 * The pen-up record (docs/dev/history/technical-design-day-page.md §2.2, §4): the strokes the user
 * wrote, as NOTE reported them at the pen-up, with their points once read. A stroke is known by
 * note, page, number and place - never by uuid, which names a read, not a stroke. Pure.
 */
import type {PageSize, PxRect, StoredStroke} from './marks';
import {emrToPage, looksLikePenCoordinates, sameStroke, type XY} from './penCoordinates';

/** The lasso's own trail is drawn this thin (device finding, supernote-host-facts.md). */
export const LASSO_TRAIL_THICKNESS = 200;
/** Entries kept: about 25 lines of handwriting. */
export const RECORD_CAP = 500;

/** A pen stroke, the lasso's trail, or a stroke NOTE turned into a shape (type 700). */
export type EntryKind = 'stroke' | 'trail' | 'other';

export type RecordEntry = {
  at: number;
  notePath: string;
  page: number;
  num: number;
  rect: PxRect | null;
  kind: EntryKind;
  thickness: number | null;
  penColor: number | null;
  penType: number | null;
  layerNum: number | null;
  maxX: number | null;
  maxY: number | null;
  /** Pen coordinates as read; null until read. */
  points: XY[] | null;
  pressures: number[] | null;
  error: string | null;
};

/** A pen stroke, the lasso's trail, or anything else (a shape, a geometry). */
export function kindOf(type: number | null, thickness: number | null): EntryKind {
  if (type !== null && type !== 0) {
    return 'other';
  }
  return thickness === LASSO_TRAIL_THICKNESS ? 'trail' : 'stroke';
}

export type RecordCounts = {
  added: number;
  reads: number;
  readFailures: number;
  readMsTotal: number;
  readMsMax: number;
};

export class PenUpRecord {
  private entries: RecordEntry[] = [];
  readonly counts: RecordCounts = {added: 0, reads: 0, readFailures: 0, readMsTotal: 0, readMsMax: 0};

  constructor(private readonly cap = RECORD_CAP) {}

  get size(): number {
    return this.entries.length;
  }

  add(entry: RecordEntry): void {
    this.entries.push(entry);
    this.counts.added += 1;
    if (this.entries.length > this.cap) {
      this.entries.splice(0, this.entries.length - this.cap);
    }
  }

  /** Stores the points read for the entry noted at `at` with number `num`. */
  setPoints(at: number, num: number, read: {points: XY[]; pressures: number[]; ms: number; error: string | null}): void {
    // The newest such entry: a number is reused after an erase, and two pen-ups can share a millisecond.
    const entry = [...this.entries].reverse().find(item => item.at === at && item.num === num);
    this.counts.reads += 1;
    this.counts.readMsTotal += read.ms;
    this.counts.readMsMax = Math.max(this.counts.readMsMax, read.ms);
    const failed = read.error !== null || read.points.length === 0;
    if (failed) {
      this.counts.readFailures += 1;
    }
    if (entry) {
      entry.points = failed ? null : read.points;
      entry.pressures = failed ? null : read.pressures;
      entry.error = read.error;
    }
  }

  /** The newest entry of this note and page with this number and place. */
  find(notePath: string, page: number, num: number, rect: PxRect): RecordEntry | null {
    for (let index = this.entries.length - 1; index >= 0; index--) {
      const entry = this.entries[index];
      if (entry.notePath === notePath && entry.page === page && entry.num === num && entry.rect && sameStroke(entry.rect, rect)) {
        return entry;
      }
    }
    return null;
  }

  /** Forgets every entry (a new session of the module; tests). */
  clear(): void {
    this.entries = [];
  }

  /** Pen strokes noted on this note and page from `from` (ms) on, oldest first. */
  strokesSince(notePath: string, page: number, from: number): RecordEntry[] {
    return this.entries.filter(entry => entry.kind !== 'trail' && entry.notePath === notePath && entry.page === page && entry.at >= from);
  }
}

/** An entry's points in page pixels: converted from pen coordinates when they lie outside the page. */
export function pagePointsOf(entry: RecordEntry, size: PageSize): XY[] | null {
  if (!entry.points) {
    return null;
  }
  if (entry.maxX && entry.maxY && looksLikePenCoordinates(entry.points, size)) {
    return emrToPage(entry.points, entry.maxX, entry.maxY, size);
  }
  return entry.points;
}

/** The entry as the lasso read would store it (mark data v2); null without points. */
export function storedStrokeOf(entry: RecordEntry, size: PageSize): StoredStroke | null {
  const points = pagePointsOf(entry, size);
  if (!points || points.length === 0) {
    return null;
  }
  return {
    thickness: entry.thickness,
    penColor: entry.penColor,
    penType: entry.penType,
    layerNum: entry.layerNum,
    points: points.flatMap(point => [Math.round(point.x), Math.round(point.y)]),
    pressures: entry.pressures ?? [],
  };
}
