/**
 * Editing the day page's layouts in Settings → Note setups → Day page
 * (docs/dev/history/technical-design-day-page-layouts.md §3.5, L1-L3): the steppers' ranges, steps,
 * values and hints, a layout's summary line, the weekday chips, and a new layout. Pure.
 */
import {DayLayoutDef, DayPageSettings, MAX_LAYOUT_NAME, valuesOf, Weekdays} from './dayPageSettings';
import {computeLayout, DEFAULT_LAYOUT_VALUES, FONT_RANGE, layoutProblem, LINE_PX_RANGE, MAX_PRINTED, PX_PER_MM, ToolbarSide} from './layout';

export type StepperKey = 'firstHour' | 'lastHour' | 'linePx' | 'printedTodos' | 'todoFont' | 'meetingFont';

export interface StepperDef {
  key: StepperKey;
  label: string;
  unit: string;
}

/** The steppers, in the order the page shows them. */
export const STEPPERS: readonly StepperDef[] = [
  {key: 'firstHour', label: 'First hour', unit: ''},
  {key: 'lastHour', label: 'Last hour', unit: ''},
  {key: 'linePx', label: 'Todo line height', unit: 'mm'},
  {key: 'printedTodos', label: 'Printed todos', unit: ''},
  {key: 'todoFont', label: 'Todo font', unit: 'pt'},
  {key: 'meetingFont', label: 'Meeting font', unit: 'pt'},
];

export const TOOLBAR_LABELS: Record<ToolbarSide, string> = {left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom', none: 'None'};
export const WEEKDAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

/** A line height in mm as the stepper shows it: `8`, `8.5`. */
export function lineMm(linePx: number): string {
  const mm = Math.round((linePx / PX_PER_MM) * 2) / 2;
  return Number.isInteger(mm) ? String(mm) : mm.toFixed(1);
}

/** The value a stepper shows. */
export function stepperValue(def: DayLayoutDef, key: StepperKey): string {
  if (key === 'firstHour' || key === 'lastHour') {return `${def[key]}:00`;}
  if (key === 'linePx') {return lineMm(def.linePx);}
  return String(def[key]);
}

/**
 * One step of a stepper, kept in the field's own range: hours 0-23 by 1, line height by 0.5 mm
 * (6-10 mm), printed todos 0-10, fonts 20-40 by 2. Whether hours and lines fit the page is
 * layoutProblem's question, asked on Save.
 */
export function stepLayout(def: DayLayoutDef, key: StepperKey, direction: 1 | -1): DayLayoutDef {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
  switch (key) {
    case 'firstHour':
    case 'lastHour':
      return {...def, [key]: clamp(def[key] + direction, 0, 23)};
    case 'linePx': {
      const halfMm = Math.round((def.linePx / PX_PER_MM) * 2) + direction;
      return {...def, linePx: clamp(Math.round((halfMm / 2) * PX_PER_MM), LINE_PX_RANGE.min, LINE_PX_RANGE.max)};
    }
    case 'printedTodos':
      return {...def, printedTodos: clamp(def.printedTodos + direction, 0, MAX_PRINTED)};
    case 'todoFont':
    case 'meetingFont':
      return {...def, [key]: clamp(def[key] + 2 * direction, FONT_RANGE.min, FONT_RANGE.max)};
  }
}

/** The hint beside a stepper: "14 hours" beside the last hour, "19 lines" beside the line height. */
export function stepperHint(def: DayLayoutDef, key: StepperKey): string | null {
  if (key === 'lastHour') {
    const hours = def.lastHour - def.firstHour + 1;
    return hours > 0 ? `${hours} ${hours === 1 ? 'hour' : 'hours'}` : null;
  }
  if (key === 'linePx') {
    if (def.lastHour < def.firstHour) {return null;}
    const lines = computeLayout(def).lineCount;
    return `${lines} ${lines === 1 ? 'line' : 'lines'}`;
  }
  return null;
}

/** The days of layout `id`, as chips read: "Mo-Fr", "Sa, Su", "every day", "no day". */
export function daysText(weekdays: Weekdays, id: string): string {
  const on = weekdays.map((w, i) => (w === id ? i : -1)).filter(i => i >= 0);
  if (on.length === 0) {return 'no day';}
  if (on.length === 7) {return 'every day';}
  const runs: number[][] = [];
  for (const i of on) {
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1] === i - 1) {last.push(i);} else {runs.push([i]);}
  }
  return runs
    .map(run => (run.length >= 3 ? `${WEEKDAY_LABELS[run[0]]}-${WEEKDAY_LABELS[run[run.length - 1]]}` : run.map(i => WEEKDAY_LABELS[i]).join(', ')))
    .join(', ');
}

/** A layout's line in the list: its days, hours, line height and printed todos. */
export function layoutSummary(def: DayLayoutDef, weekdays: Weekdays): string {
  return `${daysText(weekdays, def.id)} · ${def.firstHour}-${def.lastHour + 1} h · ${lineMm(def.linePx)} mm lines · ${def.printedTodos} printed`;
}

/** Weekday `index` gets layout `id` (each day has exactly one layout). */
export function assignWeekday(dayPage: DayPageSettings, index: number, id: string): DayPageSettings {
  if (index < 0 || index > 6 || dayPage.weekdays[index] === id) {return dayPage;}
  const weekdays = dayPage.weekdays.map((w, i) => (i === index ? id : w)) as Weekdays;
  return {...dayPage, weekdays};
}

/** "+ New layout": the default values under a new id, no days yet. */
export function newLayout(dayPage: DayPageSettings): {dayPage: DayPageSettings; id: string} {
  const id = String(dayPage.nextLayoutId);
  const def: DayLayoutDef = {id, name: `Layout ${id}`.slice(0, MAX_LAYOUT_NAME), printFrom: 'next', ...DEFAULT_LAYOUT_VALUES};
  return {dayPage: {...dayPage, layouts: [...dayPage.layouts, def], nextLayoutId: dayPage.nextLayoutId + 1}, id};
}

/** The first layout whose values can't make a page, with its reason, or null (checked on Save). */
export function firstLayoutProblem(dayPage: DayPageSettings): {id: string; name: string; problem: string} | null {
  for (const def of dayPage.layouts) {
    const problem = layoutProblem(valuesOf(def));
    if (problem) {return {id: def.id, name: def.name, problem};}
  }
  return null;
}
