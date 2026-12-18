/**
 * Which layout a day page was made with (docs/dev/history/technical-design-day-page-layouts.md
 * §3.3, L5): the page's template name (`getNotePageTemplate`) gives the code in
 * `day-page-<code>.png`, the registry gives its values. Cached per note and date - not page number,
 * as pages move. A page whose template isn't one of Kept's layouts is not read as a day page
 * (logged once per note and date).
 */
import {computeLayout, DayLayout} from '../../domain/dayPage/layout';
import {getNotePageTemplate} from '../../supernote/noteFileApi';
import {log} from '../../utils/log';
import {codeOfTemplateName, valuesOfCode} from './template';

export interface PageOfDay {
  path: string;
  page: number;
  date: string;
}

const cache = new Map<string, DayLayout | null>();
const keyOf = (ref: PageOfDay) => `${ref.path}|${ref.date}`;

/** The layout of the day page `ref`, or null when its template is not a known day layout. */
export async function layoutOfPage(ref: PageOfDay): Promise<DayLayout | null> {
  const key = keyOf(ref);
  if (cache.has(key)) {return cache.get(key)!;}
  const name = await getNotePageTemplate(ref.path, ref.page);
  const code = name ? codeOfTemplateName(name) : null;
  const values = code ? await valuesOfCode(code) : null;
  const layout = values ? computeLayout(values) : null;
  if (!layout) {log('dayPage: page without a known layout, not read', `page=${ref.page}`, `template=${code ?? (name ? 'other' : 'none')}`);}
  cache.set(key, layout);
  return layout;
}

/** Remembers the layout a page was just made with (no read needed). */
export function rememberPageLayout(ref: PageOfDay, layout: DayLayout): void {
  cache.set(keyOf(ref), layout);
}

/** Forgets every page's layout (tests; folder or profile changed). */
export function forgetPageLayouts(): void {
  cache.clear();
}
