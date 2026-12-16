/**
 * JS surface of the native day template renderer (`renderDayTemplate` on GtdParaPdf,
 * android/.../DayTemplateRenderer.kt; docs/dev/history/technical-design-day-page.md §3.3, D10):
 * draws the spec `domain/dayPage/layout.ts` builds into a PNG.
 */
import {NativeModules} from 'react-native';
import type {TemplateSpec} from '../domain/dayPage/layout';
import {ensureFileWritePermission} from './pluginPermissions';

interface DayTemplateNative {
  renderDayTemplate(specJson: string, outPath: string): Promise<number>;
}

/** Draws `spec` into `outPath` (folders made as needed). Resolves the file's size; rejects when it failed. */
export async function renderDayTemplate(spec: TemplateSpec, outPath: string): Promise<number> {
  const native = (NativeModules as {GtdParaPdf?: Partial<DayTemplateNative>}).GtdParaPdf;
  if (!native?.renderDayTemplate) {
    throw new Error('The day template renderer is not available on this build (rebuild the plugin).');
  }
  if (!(await ensureFileWritePermission())) {
    throw new Error('Kept may not write files: the day template was not drawn.');
  }
  return native.renderDayTemplate(JSON.stringify(spec), outPath);
}
