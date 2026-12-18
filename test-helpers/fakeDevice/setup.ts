/**
 * Jest setup for the scenario tests (jest.config.js, project "scenarios"):
 * installs the fake device before any app module loads
 * (docs/dev/history/technical-design-quality-hardening.md §4.2).
 */
import {Dimensions, NativeModules} from 'react-native';
import {forwarding} from './device';
import {fakeTextboxMetrics} from './fakeSdk';

// The fake device's screen: the same size the scenario helpers lay every view out at
// (test-helpers/scenario/app.tsx's LAYOUT), as wide as an A5 X or wider.
const SCREEN = {width: 1340, height: 1500, scale: 1.41, fontScale: 1};
Dimensions.set({window: SCREEN, screen: SCREEN});

NativeModules.GtdParaFile = forwarding(d => d.fs.module);
NativeModules.GtdParaPdf = forwarding(d => d.pdf.module);
NativeModules.TextboxMetrics = fakeTextboxMetrics;
NativeModules.KeptUpdate = forwarding(d => d.github.module);
// The only network call the scenarios make is the update check; it reaches the fake GitHub.
(global as unknown as {fetch: unknown}).fetch = (url: string) => require('./device').device().github.fetch(url);
NativeModules.GtdParaRuntime = {
  getRuntimeDiagnostics: async () => ({
    buildId: 'scenario',
    versionCode: '0',
    loaderId: 'scenario',
    pid: 1,
    processAgeMs: 1000,
    npkPath: null,
    model: 'Fake A5 X',
    manufacturer: 'Fake',
    display: '1404x1872',
    androidRelease: '11',
  }),
};

jest.mock('sn-plugin-lib', () => {
  const {forwarding: fwd} = require('./device');
  const part = (key: string) => fwd((d: {sdk: {module: Record<string, object>}}) => d.sdk.module[key]);
  return {
    NativePluginManager: part('NativePluginManager'),
    PluginManager: part('PluginManager'),
    PluginCommAPI: part('PluginCommAPI'),
    PluginFileAPI: part('PluginFileAPI'),
    PluginNoteAPI: part('PluginNoteAPI'),
    PluginDocAPI: part('PluginDocAPI'),
    ElementPointDataType: {STROKE_SAMPLE_POINT: 0, STROKE_PRESSURE_POINT: 1},
    // Point reads by uuid (supernote/penUpStrokeRead.ts) answer from the fake pen.
    ElementDataAccessor: class {
      private readonly acc: {size: () => Promise<number>; getRange: (s: number, c: number) => Promise<unknown[]>};
      constructor(uuid: string, type: number) {
        const {device: dev} = require('./device');
        const {fakeAccessor} = require('./fakePen');
        this.acc = fakeAccessor(dev().sdk.pen.data, uuid, type === 1 ? 'pressures' : 'points');
      }
      size() {
        return this.acc.size();
      }
      getRange(start: number, count: number) {
        return this.acc.getRange(start, count);
      }
    },
  };
});

jest.mock('../../src/utils/log', () => {
  const {device: dev} = require('./device');
  const text = (args: unknown[]) => args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  return {
    log: (...args: unknown[]) => dev().logs.push({level: 'info', text: text(args)}),
    logWarn: (...args: unknown[]) => dev().logs.push({level: 'warn', text: text(args)}),
    logError: (...args: unknown[]) => dev().logs.push({level: 'error', text: text(args)}),
  };
});

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@react-native-clipboard/clipboard', () => ({setString: jest.fn(), getString: jest.fn(async () => '')}));
jest.mock('react-native-svg', () => {
  const ReactLib = require('react');
  const stub = (props: object) => ReactLib.createElement('Svg', props);
  return {__esModule: true, default: stub, Svg: stub, Path: stub, Circle: stub, Rect: stub, Line: stub, Polyline: stub, G: stub, Text: stub};
});
