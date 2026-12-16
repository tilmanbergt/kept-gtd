// storage/dayPage/template.ts: the template is drawn from the zone map when the current version is
// missing, or on Redraw (docs/dev/history/technical-design-day-page.md §3.2).
const mockFiles = new Set<string>();
const mockRender = jest.fn(async (_spec: unknown, path: string) => {
  mockFiles.add(path);
  return 1234;
});
jest.mock('../../src/supernote/fileSystem', () => ({fileExists: async (path: string) => mockFiles.has(path)}));
jest.mock('../../src/supernote/dayTemplateNative', () => ({renderDayTemplate: (spec: unknown, path: string) => mockRender(spec, path)}));
jest.mock('../../src/utils/log', () => ({log: jest.fn(), logWarn: jest.fn(), logError: jest.fn()}));

import {templateSpec, TEMPLATE_VERSION} from '../../src/domain/dayPage/layout';
import {ensureTemplate, templatePath} from '../../src/storage/dayPage/template';

beforeEach(() => {
  mockFiles.clear();
  mockRender.mockClear();
});

it('names the template file after its version, in MyStyle/kept-gtd', () => {
  expect(templatePath()).toBe(`/storage/emulated/0/MyStyle/kept-gtd/day-page-a5x-v${TEMPLATE_VERSION}.png`);
});

it('draws the template once when it is missing, from the zone map', async () => {
  expect(await ensureTemplate()).toEqual({path: templatePath(), drawn: true});
  expect(mockRender).toHaveBeenCalledWith(templateSpec(), templatePath());
  expect(await ensureTemplate()).toEqual({path: templatePath(), drawn: false});
  expect(mockRender).toHaveBeenCalledTimes(1);
});

it('draws it again when asked', async () => {
  mockFiles.add(templatePath());
  expect((await ensureTemplate({redraw: true})).drawn).toBe(true);
  expect(mockRender).toHaveBeenCalledTimes(1);
});
