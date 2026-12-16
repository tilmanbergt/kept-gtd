import {
  BOX_MARGIN,
  GUTTER,
  HOURS,
  HOUR_PX,
  LINE_COUNT,
  LINE_PX,
  LINES_BOTTOM,
  LINES_TOP,
  lineBand,
  lineIndexAt,
  PAGE,
  PRINTED,
  RIGHT,
  SCHEDULE_BOTTOM,
  SCHEDULE_TOP,
  slotBand,
  slotTimeAt,
  SLOTS,
  templateSpec,
  TEMPLATE_VERSION,
  yOfTime,
  zoneOf,
} from '../../../src/domain/dayPage/layout';

const at = (x: number, y: number, w = 10, h = 10) => ({left: x - w / 2, top: y - h / 2, right: x + w / 2, bottom: y + h / 2});

describe('day page zones', () => {
  it('fits on an A5 X page above the host page bar', () => {
    expect(PAGE).toEqual({width: 1404, height: 1872});
    expect(SCHEDULE_BOTTOM).toBe(SCHEDULE_TOP + 14 * 112);
    expect(SCHEDULE_BOTTOM).toBeLessThanOrEqual(PAGE.height - 100);
    expect(LINES_BOTTOM - LINES_TOP).toBe(LINE_COUNT * LINE_PX);
    expect(PRINTED.bottom).toBeLessThan(LINES_TOP);
  });

  it('places a rect by its centre', () => {
    expect(zoneOf(at(400, 60))).toBe('header');
    expect(zoneOf(at(110, 400))).toBe('gutter');
    expect(zoneOf(at(300, 400))).toBe('slot');
    expect(zoneOf(at(900, 300))).toBe('printed');
    expect(zoneOf(at(700, LINES_TOP + 40))).toBe('box');
    expect(zoneOf(at(900, LINES_TOP + 40))).toBe('line');
    expect(zoneOf(at(640, 900))).toBe('outside');
    expect(zoneOf(at(900, 1800))).toBe('outside');
    // A descender reaching into the next line still has its centre in its own line.
    expect(zoneOf({left: 800, top: LINES_TOP + 20, right: 840, bottom: LINES_TOP + 110})).toBe('line');
  });

  it('snaps a height in the schedule to a quarter hour', () => {
    expect(slotTimeAt(SCHEDULE_TOP)).toBe('07:00');
    expect(slotTimeAt(SCHEDULE_TOP + HOUR_PX * 2 + 30)).toBe('09:15');
    expect(slotTimeAt(SCHEDULE_TOP + HOUR_PX * 2 + 13)).toBe('09:00');
    expect(slotTimeAt(0)).toBe('07:00');
    expect(slotTimeAt(5000)).toBe('21:00');
    expect(yOfTime('09:30')).toBe(SCHEDULE_TOP + 2.5 * HOUR_PX);
    expect(yOfTime('05:00')).toBe(SCHEDULE_TOP);
  });

  it('gives a meeting band, an hour when there is no end', () => {
    expect(slotBand('09:00', '10:30')).toEqual({top: SCHEDULE_TOP + 2 * HOUR_PX, bottom: SCHEDULE_TOP + 3.5 * HOUR_PX});
    expect(slotBand('20:30', '')).toEqual({top: SCHEDULE_TOP + 13.5 * HOUR_PX, bottom: SCHEDULE_BOTTOM});
    expect(slotBand('09:00', '09:00').bottom).toBe(SCHEDULE_TOP + 3 * HOUR_PX);
  });

  it('numbers the writing lines', () => {
    expect(lineIndexAt(LINES_TOP)).toBe(0);
    expect(lineIndexAt(LINES_TOP + LINE_PX * 3 + 1)).toBe(3);
    expect(lineIndexAt(LINES_TOP - 1)).toBeNull();
    expect(lineIndexAt(LINES_BOTTOM)).toBeNull();
    expect(lineBand(2)).toEqual({top: LINES_TOP + 2 * LINE_PX, bottom: LINES_TOP + 3 * LINE_PX});
  });
});

describe('the template spec', () => {
  const spec = templateSpec();
  const horizontal = (y: number, left: number, right: number) => spec.lines.some(l => l.y1 === y && l.y2 === y && l.x1 <= left && l.x2 >= right);
  const vertical = (x: number, top: number, bottom: number) => spec.lines.some(l => l.x1 === x && l.x2 === x && l.y1 <= top && l.y2 >= bottom);

  it('is the A5 X page with the current version', () => {
    expect(spec).toMatchObject({version: TEMPLATE_VERSION, width: 1404, height: 1872});
  });

  it('rules every hour of the schedule and labels hours 7 to 20', () => {
    for (let h = 0; h <= HOURS; h++) {expect(horizontal(SCHEDULE_TOP + h * HOUR_PX, GUTTER.left, SLOTS.right)).toBe(true);}
    expect(spec.texts.map(t => t.text)).toEqual(Array.from({length: 14}, (_, i) => String(7 + i)));
    expect(vertical(GUTTER.right, SCHEDULE_TOP, SCHEDULE_BOTTOM)).toBe(true);
  });

  it('rules every writing line, with its box margin', () => {
    for (let i = 0; i < LINE_COUNT; i++) {
      expect(horizontal(lineBand(i).bottom, RIGHT.left, RIGHT.right)).toBe(true);
      const box = spec.rects[i];
      expect(zoneOf(box)).toBe('box');
      expect(lineIndexAt((box.top + box.bottom) / 2)).toBe(i);
    }
    expect(vertical(BOX_MARGIN.right, LINES_TOP, LINES_BOTTOM)).toBe(true);
  });

  it('draws in greys light enough not to read as ink, at least 2 px wide', () => {
    for (const l of [...spec.lines, ...spec.rects]) {
      expect(l.grey).toBeGreaterThanOrEqual(190);
      expect(l.width).toBeGreaterThanOrEqual(2);
    }
  });
});
