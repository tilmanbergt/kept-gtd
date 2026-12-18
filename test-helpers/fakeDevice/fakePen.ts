/**
 * The pen on the fake Supernote (docs/dev/history/technical-design-day-page.md §2.4): a scenario
 * writes strokes with `penUp(page, strokes)`; each stroke lands on the open note's page as an
 * element and is announced to the plugin's `event_pen_up` listener, one call per stroke, as NOTE
 * does. Its points answer `ElementDataAccessor` reads by uuid, and `recognizeElements` reads the
 * strokes back as the text the scenario gave them. The plugin's life events (view shown, no view)
 * come from `lifeEvent(state)`.
 *
 * Points are page pixels; `emr: true` on a stroke sends them as pen (EMR) coordinates instead, as
 * the A5 X does, so the conversion is exercised too.
 */

/** A point as the SDK's accessors give it. */
export interface FakePoint {
  x: number;
  y: number;
}

/** One stroke a scenario writes. */
export interface PenStroke {
  points: FakePoint[];
  /** What recognition reads for this stroke ('' or absent: nothing). */
  text?: string;
  thickness?: number;
  penColor?: number;
  /** 0 a pen stroke; 700 a stroke NOTE turned into a shape. */
  type?: number;
  emr?: boolean;
}

/** A5 X pen digitiser range (supernote-host-facts.md). */
export const EMR_MAX_X = 20967;
export const EMR_MAX_Y = 15725;

/** Page pixels to pen coordinates on an A5 X portrait page (the inverse of `emrToPage`). */
export function pageToEmr(point: FakePoint, size = {width: 1404, height: 1872}): FakePoint {
  return {x: (point.y * EMR_MAX_X) / size.height, y: EMR_MAX_Y - (point.x * EMR_MAX_Y) / size.width};
}

export interface StrokeData {
  points: FakePoint[];
  pressures: number[];
}

/** The rect around points, as the SDK's `recognizeResult` gives it. */
export function boundsOf(points: FakePoint[]): {left: number; top: number; right: number; bottom: number} {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  return {left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys)};
}

type Listener = {onMsg: (msg: unknown) => void};

/**
 * Point data by uuid, the pen-up and life listeners, and the recognition labels. FakeSdk owns one
 * and puts the strokes onto its notes.
 */
export class FakePen {
  readonly data = new Map<string, StrokeData>();
  /** Recognition labels by the rounded rect of the stroke's page points. */
  private readonly labels: Array<{rect: ReturnType<typeof boundsOf>; text: string}> = [];
  private penUpListeners: Listener[] = [];
  private lifeListeners: Listener[] = [];
  private lastLife: number | null = null;
  /** Every recognition the plugin asked for: the stroke count and the text answered. */
  readonly recognitions: Array<{strokes: number; text: string}> = [];
  /** When set, every recognition answers this text. */
  recognitionOverride: string | null = null;
  /** When set, recognition fails with this error. */
  recognitionError: string | null = null;

  registerEventListener(event: string, _order: number, listener: Listener): {remove: () => void} {
    if (event !== 'event_pen_up') {
      return {remove: () => undefined};
    }
    this.penUpListeners.push(listener);
    return {remove: () => (this.penUpListeners = this.penUpListeners.filter(item => item !== listener))};
  }

  registerPluginLifeListener(listener: Listener): {remove: () => void} {
    this.lifeListeners.push(listener);
    if (this.lastLife !== null) {
      listener.onMsg(this.lastLife);
    }
    return {remove: () => (this.lifeListeners = this.lifeListeners.filter(item => item !== listener))};
  }

  get listening(): boolean {
    return this.penUpListeners.length > 0;
  }

  /** The plugin's life event: 2 view shown, 3 no view. */
  lifeEvent(state: number): void {
    this.lastLife = state;
    this.lifeListeners.forEach(listener => listener.onMsg(state));
  }

  /** Remembers a stroke's points and label; returns what the pen-up payload says about it. */
  note(uuid: string, stroke: PenStroke): {sent: FakePoint[]} {
    const sent = stroke.emr ? stroke.points.map(point => pageToEmr(point)) : stroke.points;
    this.data.set(uuid, {points: sent, pressures: stroke.points.map(() => 1000)});
    if (stroke.text) {
      this.labels.push({rect: roundRect(boundsOf(stroke.points)), text: stroke.text});
    }
    return {sent};
  }

  emitPenUp(payload: unknown): void {
    this.penUpListeners.forEach(listener => listener.onMsg(payload));
  }

  /** What recognition reads for built strokes: the labels of the strokes with the same place, in order. */
  recognize(built: StrokeData[]): {success: boolean; result?: string; error?: {code: number; message: string}} {
    if (this.recognitionError) {
      return {success: false, error: {code: 117, message: this.recognitionError}};
    }
    const words = built.flatMap(stroke => {
      if (stroke.points.length === 0) {
        return [];
      }
      const rect = roundRect(boundsOf(stroke.points));
      const hit = this.labels.find(label => near(label.rect, rect));
      return hit ? [hit.text] : [];
    });
    const text = this.recognitionOverride ?? words.join(' ');
    this.recognitions.push({strokes: built.length, text});
    return {success: true, result: text};
  }
}

function roundRect(rect: ReturnType<typeof boundsOf>): ReturnType<typeof boundsOf> {
  return {left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom)};
}

function near(a: ReturnType<typeof boundsOf>, b: ReturnType<typeof boundsOf>): boolean {
  return Math.abs(a.left - b.left) <= 2 && Math.abs(a.top - b.top) <= 2 && Math.abs(a.right - b.right) <= 2 && Math.abs(a.bottom - b.bottom) <= 2;
}

/** An `ElementDataAccessor` over a uuid's point (or pressure) list. */
export function fakeAccessor<T>(store: Map<string, StrokeData>, uuid: string, field: 'points' | 'pressures') {
  const list = (): T[] => {
    if (!store.has(uuid)) {
      store.set(uuid, {points: [], pressures: []});
    }
    return store.get(uuid)![field] as unknown as T[];
  };
  return {
    size: async () => list().length,
    getRange: async (start: number, count: number) => list().slice(start, start + count),
    add: async (index: number, value: T) => {
      list().splice(index, 0, value);
      return true;
    },
    setRange: async (index: number, endIndex: number, values: T[]) => {
      list().splice(index, endIndex - index + 1, ...values);
      return true;
    },
  };
}
