import {classifyStroke, gatherRow, gatherSlot, gutterTimes, isTooLittle, lineOfBox, linesOfBox, PEN, PlacedStroke} from '../../../src/domain/dayPage/ink';
import {BOX_MARGIN, GUTTER, lineBand, SLOTS, yOfTime} from '../../../src/domain/dayPage/layout';

const rect = (left: number, top: number, w: number, h: number) => ({left, top, right: left + w, bottom: top + h});
const LINE3 = lineBand(3);
const boxIn = (band: {top: number}) => rect(BOX_MARGIN.left + 20, band.top + 26, 36, 36);

describe('classifyStroke', () => {
  it('a small square in the box margin is a box, whatever pen drew it', () => {
    expect(classifyStroke({rect: boxIn(LINE3)})).toBe('box');
    // The user's own grey pen: colour isn't an input at all.
    expect(PEN.lightGrey).toBe(0xc9);
  });

  it('a tiny stroke in the box margin or the gutter is a dot; in the text it is ink (an i-dot)', () => {
    expect(classifyStroke({rect: rect(BOX_MARGIN.left + 30, LINE3.top + 40, 6, 6)})).toBe('dot');
    expect(classifyStroke({rect: rect(GUTTER.left + 20, yOfTime('10:00'), 5, 5)})).toBe('dot');
    expect(classifyStroke({rect: rect(900, LINE3.top + 20, 5, 5)})).toBe('ink');
  });

  it('a tall narrow stroke in the gutter is a gutter line; a short one is ink', () => {
    const top = yOfTime('10:00');
    expect(classifyStroke({rect: rect(GUTTER.left + 22, top, 6, 112)})).toBe('gutterLine');
    expect(classifyStroke({rect: rect(GUTTER.left + 22, top, 30, 20)})).toBe('ink');
  });

  it('a long flat stroke in the box margin (an underline reaching left) is ink, a lasso trail is a trail', () => {
    expect(classifyStroke({rect: rect(BOX_MARGIN.left + 2, LINE3.top + 60, 76, 8)})).toBe('ink');
    expect(classifyStroke({rect: boxIn(LINE3), trail: true})).toBe('trail');
  });
});

describe('gatherRow and gatherSlot', () => {
  const strokes: PlacedStroke[] = [
    {num: 1, rect: rect(760, LINE3.top + 20, 40, 50)},
    // A descender ("g") reaching into the next line: its centre is still in line 3.
    {num: 2, rect: rect(810, LINE3.top + 30, 30, 90)},
    {num: 3, rect: rect(760, lineBand(4).top + 20, 40, 50)},
    {num: 4, rect: boxIn(LINE3)},
    {num: 5, rect: rect(700, LINE3.top - 300, 600, 700), trail: true},
    {num: 6, rect: rect(860, LINE3.top + 20, 40, 50)},
  ];

  it('takes the line\'s strokes by centre, without the box, trails and owned strokes', () => {
    expect(gatherRow(3, strokes, new Set([4])).map(s => s.num)).toEqual([1, 2, 6]);
    expect(gatherRow(4, strokes).map(s => s.num)).toEqual([3]);
  });

  it('a box drawn before the text gathers the text written after it (by place, not time)', () => {
    const later = [{num: 1, rect: boxIn(LINE3)}, {num: 2, rect: rect(760, LINE3.top + 20, 40, 50)}];
    expect(gatherRow(3, later, new Set([1])).map(s => s.num)).toEqual([2]);
    expect(lineOfBox(later[0].rect)).toBe(3);
  });

  it('a meeting gathers the slot strokes between its times', () => {
    const top = yOfTime('10:00');
    const slot = [
      {num: 1, rect: rect(SLOTS.left + 20, top + 20, 80, 40)},
      {num: 2, rect: rect(SLOTS.left + 20, yOfTime('12:00') + 20, 80, 40)},
      {num: 3, rect: rect(GUTTER.left + 22, top, 6, 112)},
    ];
    expect(gatherSlot(top, yOfTime('11:00'), slot).map(s => s.num)).toEqual([1]);
  });
});

describe('gutterTimes', () => {
  it('snaps both ends to quarter hours; a very short line is a quarter hour', () => {
    expect(gutterTimes(rect(GUTTER.left, yOfTime('10:00') + 5, 6, 165))).toEqual({start: '10:00', end: '11:30'});
    expect(gutterTimes(rect(GUTTER.left, yOfTime('14:00'), 6, 10))).toEqual({start: '14:00', end: '14:15'});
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
  const margin = (top: number, bottom: number) => ({left: BOX_MARGIN.left + 20, top, right: BOX_MARGIN.left + 56, bottom});

  it('a box clearly covering two lines is a box for both', () => {
    const tall = margin(lineBand(2).top + 10, lineBand(3).bottom - 10);
    expect(classifyStroke({rect: tall})).toBe('box');
    expect(linesOfBox(tall)).toEqual([2, 3]);
  });

  it('a box only touching the next line commits its own line', () => {
    const touching = margin(lineBand(2).top + 20, lineBand(3).top + 20);
    expect(linesOfBox(touching)).toEqual([2]);
  });

  it('covers at most three lines; taller than that is no box', () => {
    expect(linesOfBox(margin(lineBand(1).top + 4, lineBand(3).bottom - 4))).toEqual([1, 2, 3]);
    expect(classifyStroke({rect: margin(lineBand(1).top, lineBand(4).bottom)})).toBe('ink');
  });

  it('a thin stroke down the margin is no box', () => {
    expect(classifyStroke({rect: {left: BOX_MARGIN.left + 30, top: lineBand(2).top, right: BOX_MARGIN.left + 36, bottom: lineBand(3).bottom}})).toBe('ink');
  });

  it('gathers both lines in reading order: line by line, then by number', () => {
    const word = (num: number, line: number, x: number): PlacedStroke => ({num, rect: {left: x, top: lineBand(line).top + 30, right: x + 80, bottom: lineBand(line).top + 60}});
    const strokes = [word(5, 3, 800), word(1, 2, 800), word(2, 2, 900), word(9, 4, 800)];
    expect(gatherRow(2, strokes, new Set(), 2).map(s => s.num)).toEqual([1, 2, 5]);
    expect(gatherRow(2, strokes).map(s => s.num)).toEqual([1, 2]);
  });
});
