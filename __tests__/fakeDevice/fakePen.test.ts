// The fake pen must behave like NOTE's pen-up event and element calls, or the day-page scenarios
// prove nothing (docs/dev/history/technical-design-day-page.md §2.4).
import {FakeFs} from '../../test-helpers/fakeDevice/fakeFs';
import {FakeSdk} from '../../test-helpers/fakeDevice/fakeSdk';
import {pageToEmr} from '../../test-helpers/fakeDevice/fakePen';
import {emrToPage} from '../../src/domain/penCoordinates';

const NOTE = '/N/Days/Days 2026.note';
const line = (x: number, y: number, w: number) => [{x, y}, {x: x + w / 2, y: y + 5}, {x: x + w, y}];

let sdk: FakeSdk;
beforeEach(() => {
  sdk = new FakeSdk(new FakeFs());
  sdk.putNote(NOTE, [{}, {}]);
  sdk.currentFile = NOTE;
});

it('puts each stroke on the page and announces it in its own pen-up', () => {
  const payloads: unknown[] = [];
  sdk.module.PluginManager.registerEventListener('event_pen_up', 2, {onMsg: msg => payloads.push(msg)});
  expect(sdk.penUp(1, [{points: line(100, 200, 40)}, {points: line(150, 200, 40), penColor: 0x9d, thickness: 200}])).toEqual([1, 2]);
  expect(payloads).toHaveLength(2);
  expect(payloads[1]).toEqual([
    expect.objectContaining({
      numInPage: 2,
      pageNum: 1,
      type: 0,
      thickness: 200,
      stroke: {penColor: 0x9d, penType: 10},
      recognizeResult: {up_left_point_x: 150, up_left_point_y: 200, down_right_point_x: 190, down_right_point_y: 205},
    }),
  ]);
  expect(sdk.pageElements(NOTE, 1).map(el => el.numInPage)).toEqual([1, 2]);
  expect(() => {
    sdk.currentFile = null;
    sdk.penUp(0, [{points: line(1, 1, 1)}]);
  }).toThrow(/open note/);
});

it('answers point reads by uuid, in pen coordinates when asked', async () => {
  let uuid = '';
  sdk.module.PluginManager.registerEventListener('event_pen_up', 2, {onMsg: msg => (uuid = (msg as Array<{uuid: string}>)[0].uuid)});
  sdk.penUp(0, [{points: line(300, 400, 20), emr: true}]);
  const read = sdk.pen.data.get(uuid)!.points;
  expect(read[0]).toEqual(pageToEmr({x: 300, y: 400}));
  const [back] = emrToPage([read[0]], 20967, 15725, {width: 1404, height: 1872});
  expect(Math.round(back.x)).toBe(300);
  expect(Math.round(back.y)).toBe(400);
});

it('reads built strokes back as the text the scenario gave them', async () => {
  sdk.penUp(0, [{points: line(100, 200, 40), text: 'Call'}, {points: line(160, 200, 40), text: 'Lena'}]);
  const built = [];
  for (const points of [line(100, 200, 40), line(160, 200, 40), line(900, 900, 10)]) {
    const {result} = (await sdk.module.PluginCommAPI.createElement(0)) as unknown as {result: {uuid: string; stroke: {points: {setRange: (a: number, b: number, v: unknown[]) => Promise<boolean>}}}};
    await result.stroke.points.setRange(0, points.length - 1, points);
    built.push(result);
  }
  expect(await sdk.module.PluginCommAPI.recognizeElements(built)).toEqual({success: true, result: 'Call Lena'});
  sdk.pen.recognitionError = 'Recognition failed';
  expect(await sdk.module.PluginCommAPI.recognizeElements(built)).toMatchObject({success: false, error: {code: 117}});
  expect(sdk.pen.recognitions).toEqual([{strokes: 3, text: 'Call Lena'}]);
});

it('modifies elements page-level on the open note and file-level elsewhere, and counts saves', async () => {
  sdk.penUp(0, [{points: line(40, 300, 30)}]);
  const [stroke] = sdk.pageElements(NOTE, 0);
  await sdk.module.PluginCommAPI.modifyPageElements([{...stroke, stroke: {penColor: 0x9d, penType: 10}}], 0);
  await sdk.module.PluginFileAPI.modifyElements(NOTE, 0, [{...stroke, thickness: 600}]);
  expect(sdk.modifications).toEqual([
    {path: NOTE, page: 0, num: 1, penColor: 0x9d, thickness: 400},
    {path: NOTE, page: 0, num: 1, penColor: 0, thickness: 600},
  ]);
  sdk.failNextModify = 'busy';
  expect(await sdk.module.PluginCommAPI.modifyPageElements([stroke], 0)).toMatchObject({success: false, error: {code: 105}});
  await sdk.module.PluginNoteAPI.saveCurrentNote();
  expect(sdk.saves).toBe(1);
});

it('replays the last life event to a new listener', () => {
  const seen: unknown[] = [];
  sdk.pen.lifeEvent(3);
  sdk.module.PluginManager.registerPluginLifeListener({onMsg: msg => seen.push(msg)});
  sdk.pen.lifeEvent(2);
  expect(seen).toEqual([3, 2]);
});
