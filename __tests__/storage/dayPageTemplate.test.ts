// storage/dayPage/template.ts: one template per layout code, drawn when missing; the registry holds
// every code's values and the legacy v1 from the start
// (docs/dev/history/technical-design-day-page-layouts.md §3.3).
const mockFiles = new Map<string, string>();
const mockRender = jest.fn(async (_spec: unknown, path: string) => {
  mockFiles.set(path, 'png');
  return 1234;
});
jest.mock('../../src/supernote/fileSystem', () => ({
  fileExists: async (path: string) => mockFiles.has(path),
  getPrivateDataDir: async () => '/private',
  readTextFile: async (path: string) => mockFiles.get(path) ?? null,
  writeTextFile: async (path: string, text: string) => {
    mockFiles.set(path, text);
  },
}));
jest.mock('../../src/supernote/dayTemplateNative', () => ({renderDayTemplate: (spec: unknown, path: string) => mockRender(spec, path)}));
jest.mock('../../src/utils/log', () => ({log: jest.fn(), logWarn: jest.fn(), logError: jest.fn()}));

import {computeLayout, DEFAULT_LAYOUT_VALUES, layoutCode, LEGACY_V1, templateSpec} from '../../src/domain/dayPage/layout';
import {codeOfTemplateName, ensureTemplate, forgetTemplateRegistry, templatePath, valuesOfCode} from '../../src/storage/dayPage/template';

beforeEach(() => {
  mockFiles.clear();
  mockRender.mockClear();
  forgetTemplateRegistry();
});

it('names a template after its layout code, in MyStyle/kept-gtd', () => {
  expect(templatePath('a5x-v1')).toBe('/storage/emulated/0/MyStyle/kept-gtd/day-page-a5x-v1.png');
  expect(codeOfTemplateName('/storage/emulated/0/MyStyle/kept-gtd/day-page-a5x-1a2b3c4d.png')).toBe('a5x-1a2b3c4d');
  expect(codeOfTemplateName('day-page-a5x-v1')).toBe('a5x-v1');
  expect(codeOfTemplateName('style_white')).toBeNull();
});

it('registers the layout, then draws its template once when missing', async () => {
  const code = layoutCode(DEFAULT_LAYOUT_VALUES);
  expect(await ensureTemplate(DEFAULT_LAYOUT_VALUES)).toEqual({path: templatePath(code), code, drawn: true});
  expect(mockRender).toHaveBeenCalledWith(templateSpec(computeLayout(DEFAULT_LAYOUT_VALUES)), templatePath(code));
  expect(await ensureTemplate(DEFAULT_LAYOUT_VALUES)).toMatchObject({drawn: false});
  expect(mockRender).toHaveBeenCalledTimes(1);
  // Read again from the file: the registry kept it.
  forgetTemplateRegistry();
  expect(await valuesOfCode(code)).toEqual(DEFAULT_LAYOUT_VALUES);
});

it('knows the legacy v1 layout from the start, and an unknown code not at all', async () => {
  expect(await valuesOfCode('a5x-v1')).toEqual(LEGACY_V1);
  expect(await valuesOfCode('a5x-00000000')).toBeNull();
});

it('a changed layout gets a new template; the old one stays registered', async () => {
  const old = await ensureTemplate(DEFAULT_LAYOUT_VALUES);
  const changed = await ensureTemplate({...DEFAULT_LAYOUT_VALUES, linePx: 63});
  expect(changed.code).not.toBe(old.code);
  forgetTemplateRegistry();
  expect(await valuesOfCode(old.code)).toEqual(DEFAULT_LAYOUT_VALUES);
  expect(await valuesOfCode(changed.code)).toMatchObject({linePx: 63});
});
