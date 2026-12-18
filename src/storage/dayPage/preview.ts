/**
 * The settings preview of a day layout (docs/dev/history/technical-design-day-page-layouts.md §3.5):
 * the layout's template plus today's header, meetings and printed todos in black, drawn by the same
 * native renderer as the template into the plugin's private temp folder (cleared on every start).
 * One file per layout code and session: a layout looked at again shows the picture already drawn.
 */
import {computeLayout, DayLayoutValues, layoutCode, templateSpec} from '../../domain/dayPage/layout';
import {PreviewContent, previewOverlay} from '../../domain/dayPage/printed';
import {renderDayTemplate} from '../../supernote/dayTemplateNative';
import {getPrivateTempDir} from '../../supernote/fileSystem';
import {log} from '../../utils/log';

const drawn = new Map<string, string>();

/** The preview picture of `values` with `content`: its path (drawn when not drawn this session). */
export async function renderDayPreview(values: DayLayoutValues, content: PreviewContent): Promise<string> {
  const code = layoutCode(values);
  const known = drawn.get(code);
  if (known) {return known;}
  const layout = computeLayout(values);
  const spec = templateSpec(layout);
  const overlay = previewOverlay(layout, content);
  const path = `${await getPrivateTempDir()}/day-preview-${code}.png`;
  await renderDayTemplate({...spec, lines: [...spec.lines, ...overlay.lines], texts: [...spec.texts, ...overlay.texts]}, path);
  log('dayPage preview: drawn', code);
  drawn.set(code, path);
  return path;
}

/** Forgets the pictures drawn (tests). */
export function forgetDayPreviews(): void {
  drawn.clear();
}
