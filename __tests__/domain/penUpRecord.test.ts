// Origin: Manuscript (tilmanbergt/manuscript) __tests__/domain/penUpRecord.test.ts, trimmed with the record.
import {kindOf, PenUpRecord, storedStrokeOf, type RecordEntry} from '../../src/domain/penUpRecord';

const size = {width: 1404, height: 1872};
const rect = (left: number, top: number) => ({left, top, right: left + 10, bottom: top + 60});

function entry(num: number, extra: Partial<RecordEntry> = {}): RecordEntry {
  return {
    at: num * 100,
    notePath: 'A.note',
    page: 0,
    num,
    rect: rect(num * 20, 100),
    kind: 'stroke',
    thickness: 400,
    penColor: 0,
    penType: 10,
    layerNum: 0,
    maxX: 20967,
    maxY: 15725,
    points: null,
    pressures: null,
    error: null,
    ...extra,
  };
}

describe('kindOf', () => {
  it('tells pen strokes, lasso trails and other elements apart', () => {
    expect(kindOf(0, 400)).toBe('stroke');
    expect(kindOf(0, 200)).toBe('trail');
    expect(kindOf(700, 400)).toBe('other');
    expect(kindOf(null, 3000)).toBe('stroke');
  });
});

describe('PenUpRecord', () => {
  it('keeps the newest entries up to its cap', () => {
    const record = new PenUpRecord(3);
    [1, 2, 3, 4].forEach(num => record.add(entry(num)));
    expect(record.size).toBe(3);
    expect(record.find('A.note', 0, 1, rect(20, 100))).toBeNull();
    expect(record.find('A.note', 0, 4, rect(80, 100))?.num).toBe(4);
  });

  it('finds a stroke by note, page, number and place only', () => {
    const record = new PenUpRecord();
    record.add(entry(5));
    expect(record.find('A.note', 0, 5, rect(101, 101))?.num).toBe(5);
    expect(record.find('A.note', 0, 5, rect(140, 100))).toBeNull();
    expect(record.find('B.note', 0, 5, rect(100, 100))).toBeNull();
    expect(record.find('A.note', 1, 5, rect(100, 100))).toBeNull();
    expect(record.find('A.note', 0, 6, rect(100, 100))).toBeNull();
  });

  it('stores points and counts reads and failures', () => {
    const record = new PenUpRecord();
    record.add(entry(1));
    record.add(entry(2));
    record.setPoints(100, 1, {points: [{x: 1, y: 2}], pressures: [5], ms: 40, error: null});
    record.setPoints(200, 2, {points: [], pressures: [], ms: 90, error: 'size -1'});
    expect(record.find('A.note', 0, 1, rect(20, 100))?.points).toEqual([{x: 1, y: 2}]);
    expect(record.find('A.note', 0, 2, rect(40, 100))?.points).toBeNull();
    expect(record.counts).toMatchObject({reads: 2, readFailures: 1, readMsTotal: 130, readMsMax: 90});
  });

  it('lists the strokes and shapes of a page since a moment, without lasso trails', () => {
    const record = new PenUpRecord();
    record.add(entry(1));
    record.add(entry(2, {kind: 'trail'}));
    record.add(entry(3, {kind: 'other'}));
    record.add(entry(4, {page: 1}));
    record.add(entry(5, {notePath: 'B.note'}));
    expect(record.strokesSince('A.note', 0, 100).map(item => item.num)).toEqual([1, 3]);
    expect(record.strokesSince('A.note', 0, 150).map(item => item.num)).toEqual([3]);
  });
});

describe('record entries as strokes', () => {
  it('converts pen coordinates into page pixels', () => {
    const stored = storedStrokeOf(entry(1, {points: [{x: 4663, y: 11414}], pressures: [100]}), size);
    expect(stored?.points).toEqual([385, 416]);
    expect(stored?.pressures).toEqual([100]);
    expect(stored?.thickness).toBe(400);
    expect(storedStrokeOf(entry(1), size)).toBeNull();
  });

  it('keeps points already in page pixels', () => {
    expect(storedStrokeOf(entry(1, {points: [{x: 300, y: 400}]}), size)?.points).toEqual([300, 400]);
  });
});
