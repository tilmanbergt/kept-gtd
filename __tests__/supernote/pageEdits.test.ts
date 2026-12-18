// supernote/pageEdits.ts (docs/dev/history/technical-design-day-page.md §2.3): the one retry on a
// busy note, the save that says it didn't save, and replacing only Kept's own elements.
const mockSdk = {
  PluginFileAPI: {} as Record<string, jest.Mock>,
  PluginCommAPI: {} as Record<string, jest.Mock>,
  PluginNoteAPI: {} as Record<string, jest.Mock>,
};
jest.mock('sn-plugin-lib', () => ({
  PluginManager: {},
  get PluginFileAPI() {
    return mockSdk.PluginFileAPI;
  },
  get PluginCommAPI() {
    return mockSdk.PluginCommAPI;
  },
  get PluginNoteAPI() {
    return mockSdk.PluginNoteAPI;
  },
}));
jest.mock('../../src/utils/log', () => ({log: jest.fn(), logWarn: jest.fn(), logError: jest.fn()}));
jest.mock('../../src/supernote/pluginPermissions', () => ({
  ensureFileReadPermission: jest.fn(async () => true),
  ensureFileWritePermission: jest.fn(async () => true),
  forgetGrantsAndRethrow: (e: unknown) => {
    throw e;
  },
  logFileCallFailure: jest.fn(),
}));
jest.mock('../../src/supernote/hostCall', () => ({
  callHost: async (spec: {call: () => Promise<{success: boolean; result?: unknown}>; ok: (r: unknown) => boolean; failMessage: string}) => {
    const r = await spec.call();
    if (!spec.ok(r)) {throw new Error(spec.failMessage);}
    return r;
  },
  recordDebugLogEntry: jest.fn(async () => undefined),
}));

import {modifyElements, replaceManaged, retryOnBusy, saveNote} from '../../src/supernote/pageEdits';

beforeEach(() => {
  jest.useFakeTimers();
  mockSdk.PluginFileAPI = {};
  mockSdk.PluginCommAPI = {};
  mockSdk.PluginNoteAPI = {};
});
afterEach(() => jest.useRealTimers());

async function settle<T>(promise: Promise<T>): Promise<T> {
  await jest.runAllTimersAsync();
  return promise;
}

it('tries once more after error 105, and only then', async () => {
  const attempt = jest.fn().mockResolvedValueOnce('modify: 105: busy').mockResolvedValueOnce(null);
  expect(await settle(retryOnBusy(attempt))).toEqual({error: null, retried: true});
  const other = jest.fn().mockResolvedValue('modify: 7: other');
  expect(await settle(retryOnBusy(other))).toEqual({error: 'modify: 7: other', retried: false});
  expect(other).toHaveBeenCalledTimes(1);
});

it('modifies page-level in the open note and file-level elsewhere', async () => {
  mockSdk.PluginCommAPI.modifyPageElements = jest.fn(async () => ({success: true, result: true}));
  mockSdk.PluginFileAPI.modifyElements = jest.fn(async () => ({success: false, error: {code: 9, message: 'no'}}));
  expect((await settle(modifyElements('/n.note', 2, [], true))).error).toBeNull();
  expect(mockSdk.PluginCommAPI.modifyPageElements).toHaveBeenCalledWith([], 2, null);
  expect((await settle(modifyElements('/n.note', 2, [], false))).error).toBe('modify: 9: no');
});

it('counts a save answered with result false as failed', async () => {
  mockSdk.PluginNoteAPI.saveCurrentNote = jest.fn(async () => ({success: true, result: false}));
  expect(await saveNote()).toBe(false);
  mockSdk.PluginNoteAPI.saveCurrentNote = jest.fn(async () => ({success: true}));
  expect(await saveNote()).toBe(true);
  mockSdk.PluginNoteAPI.saveCurrentNote = jest.fn(async () => {
    throw new Error('gone');
  });
  expect(await saveNote()).toBe(false);
});

it('replaces only the elements under its prefix', async () => {
  mockSdk.PluginFileAPI.getElements = jest.fn(async () => ({
    success: true,
    result: [
      {type: 500, numInPage: 1, userData: 'kept:day:header:h'},
      {type: 0, numInPage: 2},
      {type: 500, numInPage: 3, userData: 'gtdpara:note-piece:0:v1'},
    ],
  }));
  mockSdk.PluginFileAPI.deleteElements = jest.fn(async () => ({success: true, result: true}));
  mockSdk.PluginFileAPI.insertElements = jest.fn(async () => ({success: true, result: true}));
  const fresh = [{uuid: 'u', type: 500, pageNum: 0, layerNum: 0, numInPage: 0, textBox: null, link: null}];
  expect(await replaceManaged('/n.note', 0, 'kept:day:', fresh)).toEqual({deleted: 1, inserted: 1});
  expect(mockSdk.PluginFileAPI.deleteElements).toHaveBeenCalledWith('/n.note', 0, [1]);
  expect(mockSdk.PluginFileAPI.insertElements).toHaveBeenCalledWith('/n.note', 0, fresh);
});
