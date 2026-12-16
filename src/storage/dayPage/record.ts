/**
 * The day page's capture record (docs/dev/history/technical-design-day-page.md §3.2, §4 step 5):
 * every committed row - its state, commit stroke, ink, item and mark - in memory, and in
 * `<private>/day-page/record-<year>.json` after each finished job and on life events, so a job
 * cut off when the process ended is found again by the write window. Rows of a year are kept
 * with that year's file. Private data in the plugin's own folder (PRIVACY.md "Day page"): a row
 * holds the text it filed - the same as its item in the user's files - or read and couldn't file
 * yet. Never logged.
 */
import type {Row} from '../../domain/dayPage/rows';
import {getPrivateDataDir, readTextFile, writeTextFile} from '../../supernote/fileSystem';
import {errorMessage} from '../../utils/errorMessage';
import {log, logWarn} from '../../utils/log';

const VERSION = 1;

/** Year → (note path | row id → row). */
const years = new Map<number, Map<string, Row>>();
const dirty = new Set<number>();

const keyOf = (notePath: string, id: string) => `${notePath}|${id}`;
const yearOfRow = (row: Pick<Row, 'date'>) => Number(row.date.slice(0, 4));

async function recordPath(year: number): Promise<string> {
  return `${await getPrivateDataDir()}/day-page/record-${year}.json`;
}

async function load(year: number): Promise<Map<string, Row>> {
  const known = years.get(year);
  if (known) return known;
  const rows = new Map<string, Row>();
  try {
    const text = await readTextFile(await recordPath(year));
    const parsed = text ? (JSON.parse(text) as {version?: number; rows?: Row[]}) : null;
    if (parsed?.version === VERSION && Array.isArray(parsed.rows)) {
      for (const row of parsed.rows) rows.set(keyOf(row.notePath, row.id), row);
    }
  } catch (e) {
    logWarn('dayPage record: unreadable, starting empty', String(year), errorMessage(e));
  }
  years.set(year, rows);
  return rows;
}

/** The row `id` of the day note `notePath`, or null. */
export async function getRow(notePath: string, id: string, date: string): Promise<Row | null> {
  return (await load(Number(date.slice(0, 4)))).get(keyOf(notePath, id)) ?? null;
}

/** Stores `row` (written to the file at the next flush). */
export async function putRow(row: Row): Promise<void> {
  const year = yearOfRow(row);
  (await load(year)).set(keyOf(row.notePath, row.id), row);
  dirty.add(year);
}

/** Every row of `date` in the day note `notePath`. */
export async function rowsOfDay(notePath: string, date: string): Promise<Row[]> {
  return [...(await load(Number(date.slice(0, 4)))).values()].filter(row => row.notePath === notePath && row.date === date);
}

/** Every row of `year` matching `test` (the write window: cut-off and failed rows). */
export async function rowsWhere(year: number, test: (row: Row) => boolean): Promise<Row[]> {
  return [...(await load(year)).values()].filter(test);
}

/** Writes every changed year's file. Never throws. */
export async function flushRecord(): Promise<void> {
  for (const year of [...dirty]) {
    dirty.delete(year);
    const rows = [...(years.get(year)?.values() ?? [])];
    try {
      await writeTextFile(await recordPath(year), JSON.stringify({version: VERSION, rows}));
      log('dayPage record: written', String(year), `rows=${rows.length}`);
    } catch (e) {
      dirty.add(year);
      logWarn('dayPage record: write failed', String(year), errorMessage(e));
    }
  }
}

/** Forgets what is in memory (tests; a profile switch). */
export function forgetRecord(): void {
  years.clear();
  dirty.clear();
}
