import {cutAbove, onCommit, onDot, onFailed, onFiled, onMarkFinished, onRecognised, onReplaced, overlaps, recommitTarget, Row, rowId, spansLine, todoRowAt} from '../../../src/domain/dayPage/rows';

const fresh = {id: rowId('todo', '2026-12-15', 3), kind: 'todo' as const, notePath: '/n.note', page: 0, date: '2026-12-15', line: 3, start: null, end: null, commitNum: 12};
const item = {owner: 'inbox' as const, path: '/Inbox', kind: 'task' as const, text: 'Call Lena'};

function received(): Row {
  return onCommit(null, fresh, true).row;
}

describe('rows', () => {
  it('a box on a written line: dark grey, then recognise', () => {
    const step = onCommit(null, fresh, true);
    expect(step.row.state).toBe('received');
    expect(step.effects).toEqual([{kind: 'restyle', num: 12, colour: 'darkGrey'}, {kind: 'recognise'}]);
  });

  it('a box on an empty line waits; a dot commits once ink is there', () => {
    const waiting = onCommit(null, fresh, false);
    expect(waiting).toEqual({row: expect.objectContaining({state: 'waiting'}), effects: []});
    expect(onDot(waiting.row, 'dot', false).effects).toEqual([]);
    expect(onDot(waiting.row, 'dot', true).effects).toEqual([{kind: 'restyle', num: 12, colour: 'darkGrey'}, {kind: 'recognise'}]);
  });

  it('read well: filed, then black; "immediately" also replaces', () => {
    const read = onRecognised(received(), {text: 'Call Lena', inkNums: [1, 2], tooLittle: false});
    expect(read.effects).toEqual([{kind: 'file', text: 'Call Lena', update: null}]);
    const filed = onFiled(read.row, item, 'dot');
    expect(filed.row.state).toBe('recognised');
    expect(filed.effects).toEqual([{kind: 'restyle', num: 12, colour: 'black'}]);
    expect(onFiled(read.row, item, 'immediate').effects).toContainEqual({kind: 'replace'});
  });

  it('too little: light grey and one mark, nothing filed', () => {
    const step = onRecognised(received(), {text: 'o', inkNums: [1, 2, 3, 4, 5, 6], tooLittle: true});
    expect(step.row.state).toBe('tooLittle');
    expect(step.effects).toEqual([{kind: 'restyle', num: 12, colour: 'lightGrey'}, {kind: 'mark'}]);
    expect(onRecognised({...step.row, markId: 'm-1'}, {text: '', inkNums: [], tooLittle: true}).effects).not.toContainEqual({kind: 'mark'});
  });

  it('a dot: replaces a black row (not when "when Kept opens"), reads back a replaced one, ignores a light grey one', () => {
    const black = onFiled(onRecognised(received(), {text: 'x y z', inkNums: [1], tooLittle: false}).row, item, 'dot').row;
    expect(onDot(black, 'dot', true).effects).toEqual([{kind: 'replace'}]);
    expect(onDot(black, 'onOpen', true).effects).toEqual([]);
    expect(onDot(onReplaced(black), 'dot', false).effects).toEqual([{kind: 'readBack'}]);
    expect(onDot({...black, state: 'tooLittle'}, 'dot', true).effects).toEqual([]);
  });

  it('a re-commit updates the row\'s item and finishes its mark', () => {
    const black = {...received(), state: 'recognised' as const, item};
    const again = onCommit(black, {...fresh, commitNum: 40}, true);
    expect(again.row).toEqual(expect.objectContaining({state: 'received', commitNum: 40, item}));
    const read = onRecognised(again.row, {text: 'Call Lena today', inkNums: [1], tooLittle: false});
    expect(read.effects).toEqual([{kind: 'file', text: 'Call Lena today', update: item}]);
    const withMark = onFiled({...read.row, markId: 'm-7'}, item, 'dot');
    expect(withMark.effects).toContainEqual({kind: 'closeMark', markId: 'm-7'});
    expect(withMark.row.markId).toBeNull();
  });

  it('failures and saved marks', () => {
    expect(onFailed(received(), 'busy')).toEqual(expect.objectContaining({state: 'failed', error: 'busy'}));
    const grey = {...received(), state: 'tooLittle' as const, markId: 'm-1'};
    expect(onMarkFinished(grey, {text: 'Typed'})).toEqual(expect.objectContaining({state: 'recognised', text: 'Typed', markId: null, pendingColour: 'black'}));
    expect(onMarkFinished(grey, null)).toEqual(expect.objectContaining({state: 'tooLittle', markId: null}));
  });

  it('meetings overlap by their times', () => {
    expect(overlaps({start: '10:00', end: '11:00'}, {start: '10:30', end: '12:00'})).toBe(true);
    expect(overlaps({start: '10:00', end: '11:00'}, {start: '11:00', end: '12:00'})).toBe(false);
    expect(rowId('meeting', '2026-12-15', '10:00')).toBe('2026-12-15-s10:00');
  });

  describe('the lines a todo row holds', () => {
    const todo = (line: number, lines: number, state: Row['state']): Row => ({...received(), id: rowId('todo', '2026-12-15', line), line, lines, state});

    it('a typed todo keeps only the lines its text needs, never more than it held', () => {
      expect(onReplaced(todo(6, 2, 'recognised'), 1)).toEqual(expect.objectContaining({state: 'replaced', lines: 1}));
      expect(onReplaced(todo(6, 2, 'recognised'), 3).lines).toBe(2);
      expect(onReplaced(todo(6, 2, 'recognised'), 0).lines).toBe(1);
      expect(onReplaced(todo(6, 2, 'recognised')).lines).toBe(2);
    });

    it('spansLine: from the first line down', () => {
      expect([5, 6, 7, 8].map(l => spansLine(todo(6, 2, 'received'), l))).toEqual([false, true, true, false]);
    });

    it('a box on a typed row\'s lower line starts a new row; on its first line, or over handwriting, it commits that row again', () => {
      const typed = todo(6, 2, 'replaced');
      expect(recommitTarget([typed], [7])).toBeNull();
      expect(recommitTarget([typed], [6])).toBe(typed);
      const written = todo(6, 2, 'recognised');
      expect(recommitTarget([written], [7])).toBe(written);
      expect(recommitTarget([written], [9])).toBeNull();
    });

    it('a row starting on a line comes first for a box and a dot there', () => {
      const old = todo(6, 2, 'replaced');
      const below = todo(7, 1, 'recognised');
      expect(recommitTarget([old, below], [7])).toBe(below);
      expect(todoRowAt([old, below], 7)).toBe(below);
      expect(todoRowAt([old, below], 6)).toBe(old);
      expect(todoRowAt([old], 7)).toBe(old);
      expect(todoRowAt([old], 8)).toBeNull();
    });

    it('a new row on a held line cuts the row above it short', () => {
      expect(cutAbove([todo(6, 3, 'replaced'), todo(2, 1, 'replaced')], 7)).toEqual([expect.objectContaining({line: 6, lines: 1})]);
      expect(cutAbove([todo(7, 2, 'replaced')], 7)).toEqual([]);
    });
  });
});
