import {strokeDrawing} from '../../src/domain/strokePicture';

const stroke = (points: number[]) => ({thickness: 400, penColor: 0, penType: 10, layerNum: 0, points, pressures: []});

describe('strokeDrawing', () => {
  it('draws each stroke as one path inside a view box around all of them', () => {
    const d = strokeDrawing([stroke([100, 200, 150, 220, 180, 260]), stroke([300, 210, 320, 250])]);
    expect(d?.paths).toEqual(['M100 200 L150 220 L180 260', 'M300 210 L320 250']);
    expect(d?.viewBox).toBe('88 188 244 84');
  });

  it('a single point becomes a dot', () => {
    expect(strokeDrawing([stroke([10, 10])])?.paths).toEqual(['M10 10 L11 10']);
  });

  it('no points: nothing to draw', () => {
    expect(strokeDrawing([stroke([])])).toBeNull();
    expect(strokeDrawing([])).toBeNull();
  });
});
