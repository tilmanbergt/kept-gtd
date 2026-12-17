import {classifyStroke, gatherRow, gatherSlot, gutterMinPx, gutterTimes, isTooLittle, lineOfBox, linesOfBox, PEN, PlacedStroke} from '../../../src/domain/dayPage/ink';
import {computeLayout, DEFAULT_LAYOUT_VALUES, lineBand, LEGACY_V1, yOfTime} from '../../../src/domain/dayPage/layout';

// Every rule on the legacy page and on the default layout (layouts design §3.1).
describe.each([
  ['legacy v1', LEGACY_V1],
  ['default', DEFAULT_LAYOUT_VALUES],
])('on the %s layout', (_name, values) => {
  const L = computeLayout(values);

  const rect = (left: number, top: number, w: number, h: number) => ({left, top, right: left + w, bottom: top + h});
  const LINE3 = lineBand(L, 3);
  const boxIn = (band: {top: number}) => rect(L.boxMargin.left + 20, band.top + 26, 36, 36);

  describe('classifyStroke', () => {
    it('a small square in the box margin is a box, whatever pen drew it', () => {
      expect(classifyStroke(L, {rect: boxIn(LINE3)})).toBe('box');
      // The user's own grey pen: colour isn't an input at all.
      expect(PEN.lightGrey).toBe(0xc9);
    });

    it('a tiny stroke in the box margin or the gutter is a dot; in the text it is ink (an i-dot)', () => {
      expect(classifyStroke(L, {rect: rect(L.boxMargin.left + 30, LINE3.top + 40, 6, 6)})).toBe('dot');
      expect(classifyStroke(L, {rect: rect(L.gutter.left + 20, yOfTime(L, '10:00'), 5, 5)})).toBe('dot');
      expect(classifyStroke(L, {rect: rect(L.boxMargin.right + 160, LINE3.top + 20, 5, 5)})).toBe('ink');
    });

    it('a tall narrow stroke in the gutter is a gutter line; a short one is ink', () => {
      const top = yOfTime(L, '10:00');
      expect(classifyStroke(L, {rect: rect(L.gutter.left + 22, top, 6, 112)})).toBe('gutterLine');
      expect(classifyStroke(L, {rect: rect(L.gutter.left + 22, top, 30, 20)})).toBe('ink');
    });

    it('a long flat stroke in the box margin (an underline reaching left) is ink, a lasso trail is a trail', () => {
      expect(classifyStroke(L, {rect: rect(L.boxMargin.left + 2, LINE3.top + 60, 76, 8)})).toBe('ink');
      expect(classifyStroke(L, {rect: boxIn(LINE3), trail: true})).toBe('trail');
    });
  });

  describe('gatherRow and gatherSlot', () => {
    const strokes: PlacedStroke[] = [
      {num: 1, rect: rect(L.boxMargin.right + 20, LINE3.top + 20, 40, 50)},
      // A descender ("g") reaching into the next line: its centre is still in line 3.
      {num: 2, rect: rect(L.boxMargin.right + 70, LINE3.top + 20, 30, 80)},
      {num: 3, rect: rect(L.boxMargin.right + 20, lineBand(L, 4).top + 20, 40, 50)},
      {num: 4, rect: boxIn(LINE3)},
      {num: 5, rect: rect(700, LINE3.top - 300, 600, 700), trail: true},
      {num: 6, rect: rect(L.boxMargin.right + 120, LINE3.top + 20, 40, 50)},
    ];

    it('takes the line\'s strokes by centre, without the box, trails and owned strokes', () => {
      expect(gatherRow(L, 3, strokes, new Set([4])).map(s => s.num)).toEqual([1, 2, 6]);
      expect(gatherRow(L, 4, strokes).map(s => s.num)).toEqual([3]);
    });

    it('a box drawn before the text gathers the text written after it (by place, not time)', () => {
      const later = [{num: 1, rect: boxIn(LINE3)}, {num: 2, rect: rect(L.boxMargin.right + 20, LINE3.top + 20, 40, 50)}];
      expect(gatherRow(L, 3, later, new Set([1])).map(s => s.num)).toEqual([2]);
      expect(lineOfBox(L, later[0].rect)).toBe(3);
    });

    it('a meeting gathers the slot strokes between its times', () => {
      const top = yOfTime(L, '10:00');
      const slot = [
        {num: 1, rect: rect(L.slots.left + 20, top + 20, 80, 40)},
        {num: 2, rect: rect(L.slots.left + 20, yOfTime(L, '12:00') + 20, 80, 40)},
        {num: 3, rect: rect(L.gutter.left + 22, top, 6, 112)},
      ];
      expect(gatherSlot(L, top, yOfTime(L, '11:00'), slot).map(s => s.num)).toEqual([1]);
    });
  });

  describe('gutterTimes', () => {
    it('snaps both ends to quarter hours; a very short line is a quarter hour', () => {
      expect(gutterTimes(L, rect(L.gutter.left, yOfTime(L, '10:00') + 5, 6, 165))).toEqual({start: '10:00', end: '11:30'});
      expect(gutterTimes(L, rect(L.gutter.left, yOfTime(L, '14:00'), 6, 10))).toEqual({start: '14:00', end: '14:15'});
    });
  });

  describe('isTooLittle', () => {
    it('empty, or under 3 characters with more than 5 strokes', () => {
      expect(isTooLittle('', 3)).toBe(true);
      expect(isTooLittle('  ', 0)).toBe(true);
      expect(isTooLittle('ok', 9)).toBe(true);
      expect(isTooLittle('ok', 4)).toBe(false);
      expect(isTooLittle('Call Lena', 20)).toBe(false);
    });
  });

  describe('tall boxes: one todo over several lines', () => {
    const margin = (top: number, bottom: number) => ({left: L.boxMargin.left + 20, top, right: L.boxMargin.left + 56, bottom});

    it('a box clearly covering two lines is a box for both', () => {
      const tall = margin(lineBand(L, 2).top + 10, lineBand(L, 3).bottom - 10);
      expect(classifyStroke(L, {rect: tall})).toBe('box');
      expect(linesOfBox(L, tall)).toEqual([2, 3]);
    });

    it('a box only touching the next line commits its own line', () => {
      const touching = margin(lineBand(L, 2).top + 20, lineBand(L, 3).top + 20);
      expect(linesOfBox(L, touching)).toEqual([2]);
    });

    it('covers at most three lines; taller than that is no box', () => {
      expect(linesOfBox(L, margin(lineBand(L, 1).top + 4, lineBand(L, 3).bottom - 4))).toEqual([1, 2, 3]);
      expect(classifyStroke(L, {rect: margin(lineBand(L, 1).top, lineBand(L, 4).bottom)})).toBe('ink');
    });

    it('a thin stroke down the margin is no box', () => {
      expect(classifyStroke(L, {rect: {left: L.boxMargin.left + 30, top: lineBand(L, 2).top, right: L.boxMargin.left + 36, bottom: lineBand(L, 3).bottom}})).toBe('ink');
    });

    it('gathers both lines in reading order: line by line, then by number', () => {
      const word = (num: number, line: number, x: number): PlacedStroke => ({num, rect: {left: x, top: lineBand(L, line).top + 30, right: x + 80, bottom: lineBand(L, line).top + 60}});
      const strokes = [word(5, 3, L.boxMargin.right + 60), word(1, 2, L.boxMargin.right + 60), word(2, 2, L.boxMargin.right + 160), word(9, 4, L.boxMargin.right + 60)];
      expect(gatherRow(L, 2, strokes, new Set(), 2).map(s => s.num)).toEqual([1, 2, 5]);
      expect(gatherRow(L, 2, strokes).map(s => s.num)).toEqual([1, 2]);
    });
  });
});

describe('gutterMinPx', () => {
  it('is a quarter hour less a little, above a dot, at most 22 px', () => {
    expect(gutterMinPx(computeLayout(LEGACY_V1))).toBe(22);
    expect(gutterMinPx(computeLayout({...DEFAULT_LAYOUT_VALUES, firstHour: 4, lastHour: 23}))).toBe(17);
  });
});
