import {
  computeLayout,
  DayLayout,
  DayLayoutValues,
  DEFAULT_LAYOUT_VALUES,
  HALF_HOUR_DASH,
  layoutCode,
  layoutProblem,
  LEGACY_V1,
  lineBand,
  lineIndexAt,
  normaliseLayoutValues,
  PAGE,
  RENDER_VERSION,
  RESERVED,
  slotBand,
  slotTimeAt,
  TEMPLATE_GREY,
  templateSpec,
  ToolbarSide,
  yOfTime,
  zoneOf,
} from '../../../src/domain/dayPage/layout';

// The layout as a value (docs/dev/history/technical-design-day-page-layouts.md §3.1, §5).
const at = (x: number, y: number, w = 10, h = 10) => ({left: x - w / 2, top: y - h / 2, right: x + w / 2, bottom: y + h / 2});
const SIDES: ToolbarSide[] = ['left', 'right', 'top', 'bottom', 'none'];

/** Every place the template draws or Kept prints: the header, the schedule, the right column. */
function drawnBoxes(l: DayLayout) {
  return [
    l.header,
    {left: l.hourLabel.left, right: l.slots.right, top: l.scheduleTop, bottom: l.scheduleBottom},
    {left: l.right.left, right: l.right.right, top: l.printed.top, bottom: l.linesBottom},
  ];
}
const overlaps = (a: {left: number; top: number; right: number; bottom: number}, b: typeof a) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe('the legacy v1 layout', () => {
  const l = computeLayout(LEGACY_V1);

  it('is the e69c311 geometry: 7-20 at 112 px, 14 lines of 88 px, the same columns', () => {
    expect(l).toMatchObject({
      hourPx: 112,
      lineCount: 14,
      scheduleTop: 152,
      scheduleBottom: 1720,
      linesTop: 488,
      header: {left: 24, top: 24, right: 1380, bottom: 136},
      hourLabel: {left: 24, right: 84},
      gutter: {left: 84, right: 140},
      slots: {left: 140, right: 620},
      right: {left: 660, right: 1380},
      boxMargin: {left: 660, right: 740},
      printed: {left: 660, top: 152, right: 1380, bottom: 472},
    });
  });

  it('places a rect by its centre', () => {
    expect(zoneOf(l, at(400, 60))).toBe('header');
    expect(zoneOf(l, at(110, 400))).toBe('gutter');
    expect(zoneOf(l, at(300, 400))).toBe('slot');
    expect(zoneOf(l, at(900, 300))).toBe('printed');
    expect(zoneOf(l, at(700, l.linesTop + 40))).toBe('box');
    expect(zoneOf(l, at(900, l.linesTop + 40))).toBe('line');
    expect(zoneOf(l, at(640, 900))).toBe('outside');
    expect(zoneOf(l, at(900, 1800))).toBe('outside');
    // A descender reaching into the next line still has its centre in its own line.
    expect(zoneOf(l, {left: 800, top: l.linesTop + 20, right: 840, bottom: l.linesTop + 110})).toBe('line');
  });

  it('snaps a height in the schedule to a quarter hour, within the hours shown', () => {
    expect(slotTimeAt(l, l.scheduleTop)).toBe('07:00');
    expect(slotTimeAt(l, l.scheduleTop + l.hourPx * 2 + 30)).toBe('09:15');
    expect(slotTimeAt(l, l.scheduleTop + l.hourPx * 2 + 13)).toBe('09:00');
    expect(slotTimeAt(l, 0)).toBe('07:00');
    expect(slotTimeAt(l, 5000)).toBe('21:00');
    expect(yOfTime(l, '09:30')).toBe(l.scheduleTop + 2.5 * l.hourPx);
    expect(yOfTime(l, '05:00')).toBe(l.scheduleTop);
  });

  it('gives a meeting band, an hour when there is no end', () => {
    expect(slotBand(l, '09:00', '10:30')).toEqual({top: l.scheduleTop + 2 * l.hourPx, bottom: l.scheduleTop + 3.5 * l.hourPx});
    expect(slotBand(l, '20:30', '')).toEqual({top: l.scheduleTop + 13.5 * l.hourPx, bottom: l.scheduleBottom});
    expect(slotBand(l, '09:00', '09:00').bottom).toBe(l.scheduleTop + 3 * l.hourPx);
  });

  it('numbers the writing lines', () => {
    expect(lineIndexAt(l, l.linesTop)).toBe(0);
    expect(lineIndexAt(l, l.linesTop + l.linePx * 3 + 1)).toBe(3);
    expect(lineIndexAt(l, l.linesTop - 1)).toBeNull();
    expect(lineIndexAt(l, l.linesBottom)).toBeNull();
    expect(lineBand(l, 2)).toEqual({top: l.linesTop + 2 * l.linePx, bottom: l.linesTop + 3 * l.linePx});
  });
});

describe('computeLayout', () => {
  it.each(SIDES)('keeps the reserved areas white with the toolbar %s (L4)', side => {
    const l = computeLayout({...DEFAULT_LAYOUT_VALUES, toolbar: side});
    for (const reserved of l.reserved) {
      for (const drawn of drawnBoxes(l)) {expect(overlaps(reserved, drawn)).toBe(false);}
      const spec = templateSpec(l);
      for (const line of spec.lines) {
        const box = {left: Math.min(line.x1, line.x2), right: Math.max(line.x1, line.x2) + 1, top: Math.min(line.y1, line.y2), bottom: Math.max(line.y1, line.y2) + 1};
        expect(overlaps(reserved, box)).toBe(false);
      }
    }
  });

  it('reserves the page bar below, the toolbar at its side', () => {
    const band = (side: ToolbarSide) => computeLayout({...DEFAULT_LAYOUT_VALUES, toolbar: side}).reserved;
    expect(band('left')).toEqual([
      {left: 0, top: PAGE.height - RESERVED.pageBar, right: PAGE.width, bottom: PAGE.height},
      {left: 0, top: 0, right: RESERVED.side, bottom: PAGE.height},
    ]);
    expect(band('right')[1]).toEqual({left: PAGE.width - RESERVED.side, top: 0, right: PAGE.width, bottom: PAGE.height});
    expect(band('none')).toHaveLength(1);
    // Bottom toolbar: the page bar moves to the top.
    expect(band('bottom')).toEqual([
      {left: 0, top: 0, right: PAGE.width, bottom: RESERVED.pageBarTop},
      {left: 0, top: PAGE.height - RESERVED.toolbarBand, right: PAGE.width, bottom: PAGE.height},
    ]);
    expect(band('top')[0]).toEqual({left: 0, top: 0, right: PAGE.width, bottom: RESERVED.toolbarBand});
  });

  it.each([
    [7, 20, 112, 17],
    [6, 21, 98, 17],
    [4, 23, 78, 17],
  ])('hours %i-%i with the default values: %i px per hour, %i lines', (firstHour, lastHour, hourPx, lineCount) => {
    const l = computeLayout({...DEFAULT_LAYOUT_VALUES, firstHour, lastHour});
    expect(l.hours).toBe(lastHour - firstHour + 1);
    expect(l.hourPx).toBe(hourPx);
    expect(l.lineCount).toBe(lineCount);
    expect(l.scheduleBottom).toBe(l.scheduleTop + l.hours * hourPx);
    expect(l.linesBottom).toBe(l.scheduleBottom);
    expect(l.printed.bottom).toBeLessThan(l.linesTop);
  });

  it('sizes the printed area for its todos; the lines fill the rest (L3)', () => {
    const none = computeLayout({...DEFAULT_LAYOUT_VALUES, printedTodos: 0});
    const ten = computeLayout({...DEFAULT_LAYOUT_VALUES, printedTodos: 10});
    expect(none.lineCount).toBeGreaterThan(computeLayout(DEFAULT_LAYOUT_VALUES).lineCount);
    expect(ten.lineCount).toBeLessThan(computeLayout(DEFAULT_LAYOUT_VALUES).lineCount);
    expect(ten.printed.bottom - ten.printed.top).toBeGreaterThanOrEqual(10 * 30);
    expect(computeLayout({...DEFAULT_LAYOUT_VALUES, linePx: 54}).lineCount).toBeGreaterThan(computeLayout({...DEFAULT_LAYOUT_VALUES, linePx: 90}).lineCount);
  });
});

describe('layoutProblem', () => {
  it('takes every default and 20 hours with the toolbar at the side', () => {
    expect(layoutProblem(DEFAULT_LAYOUT_VALUES)).toBeNull();
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 4, lastHour: 23})).toBeNull();
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 0, lastHour: 23})).toMatch(/At most 20 hours/);
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 9, lastHour: 8})).toMatch(/before the first/);
  });

  it('refuses too little room per quarter hour, with a short reason', () => {
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 4, lastHour: 23, toolbar: 'top'})).toBe('Less than 2 mm per quarter hour: show fewer hours.');
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 4, lastHour: 23, toolbar: 'bottom'})).toMatch(/quarter hour/);
    expect(layoutProblem({...DEFAULT_LAYOUT_VALUES, firstHour: 5, lastHour: 23, toolbar: 'top'})).toBeNull();
  });
});

describe('layoutCode', () => {
  it('is stable and short', () => {
    expect(layoutCode(DEFAULT_LAYOUT_VALUES)).toBe(layoutCode({...DEFAULT_LAYOUT_VALUES}));
    expect(layoutCode(DEFAULT_LAYOUT_VALUES)).toMatch(/^a5x-[0-9a-f]{8}$/);
    // The legacy code names the e69c311 template only; its values drawn anew get a code of their own.
    expect(layoutCode(LEGACY_V1)).not.toBe('a5x-v1');
  });

  it('changes with each value', () => {
    const changed: Array<Partial<DayLayoutValues>> = [{firstHour: 6}, {lastHour: 21}, {linePx: 63}, {printedTodos: 3}, {todoFont: 26}, {meetingFont: 34}, {toolbar: 'right'}];
    const codes = changed.map(c => layoutCode({...DEFAULT_LAYOUT_VALUES, ...c}));
    expect(new Set([...codes, layoutCode(DEFAULT_LAYOUT_VALUES)]).size).toBe(changed.length + 1);
  });
});

describe('normaliseLayoutValues', () => {
  it('fills what is missing and keeps every value in range', () => {
    expect(normaliseLayoutValues(undefined)).toEqual(DEFAULT_LAYOUT_VALUES);
    expect(normaliseLayoutValues({firstHour: 3, lastHour: 23, linePx: 200, printedTodos: 40, todoFont: 5, toolbar: 'up'})).toEqual({
      ...DEFAULT_LAYOUT_VALUES,
      firstHour: 3,
      lastHour: 22,
      linePx: 90,
      printedTodos: 10,
      todoFont: 20,
    });
    expect(normaliseLayoutValues(LEGACY_V1)).toEqual(LEGACY_V1);
  });
});

describe('the template spec (L7)', () => {
  const l = computeLayout(DEFAULT_LAYOUT_VALUES);
  const spec = templateSpec(l);
  const horizontal = (y: number, left: number, right: number) => spec.lines.some(line => line.y1 === y && line.y2 === y && line.x1 <= left && line.x2 >= right);

  it('is the A5 X page with the render version', () => {
    expect(spec).toMatchObject({version: RENDER_VERSION, width: 1404, height: 1872});
  });

  it('rules every hour and labels the hours shown', () => {
    for (let h = 0; h <= l.hours; h++) {expect(horizontal(l.scheduleTop + h * l.hourPx, l.gutter.left, l.slots.right)).toBe(true);}
    expect(spec.texts.map(t => t.text)).toEqual(Array.from({length: 14}, (_, i) => String(7 + i)));
    expect(templateSpec(computeLayout({...DEFAULT_LAYOUT_VALUES, firstHour: 6, lastHour: 21})).texts.map(t => t.text)[0]).toBe('6');
  });

  it('rules every writing line, with a box guide in its margin', () => {
    for (let i = 0; i < l.lineCount; i++) {
      expect(horizontal(lineBand(l, i).bottom, l.right.left, l.right.right)).toBe(true);
      const box = spec.rects[i];
      expect(zoneOf(l, box)).toBe('box');
      expect(lineIndexAt(l, (box.top + box.bottom) / 2)).toBe(i);
    }
  });

  it('draws rules 200, guides 170, labels 110, and a dashed half hour in the slots', () => {
    expect(TEMPLATE_GREY).toEqual({rule: 200, guide: 170, label: 110});
    const greys = new Set([...spec.lines, ...spec.rects].map(x => x.grey));
    expect([...greys].sort()).toEqual([170, 200]);
    expect(new Set(spec.texts.map(t => t.grey))).toEqual(new Set([110]));
    const dashes = spec.lines.filter(line => line.dash);
    expect(dashes).toHaveLength(l.hours);
    expect(dashes[0]).toMatchObject({y1: l.scheduleTop + l.hourPx / 2, x2: l.slots.right, grey: 170, dash: HALF_HOUR_DASH});
    for (const x of [...spec.lines, ...spec.rects]) {expect(x.width).toBeGreaterThanOrEqual(2);}
  });
});
