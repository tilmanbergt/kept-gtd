import {daySourceKey} from '../../../src/domain/dayPage/pageRef';
import {applySource, resolveSource, sourceKey, sourceLabel, sourceName, splitSourceKey} from '../../../src/domain/provenance';

const ROOT = '/storage/emulated/0/Note';

describe('a day-page source', () => {
  const key = daySourceKey(sourceKey(`${ROOT}/Days/Days 2026.note`, ROOT)!, '2026-12-15');

  it('is the note key, @ and the day, and is written as [source::]', () => {
    expect(key).toBe('Days/Days 2026@2026-12-15');
    expect(applySource('- [ ] Call Lena', key)).toBe('- [ ] Call Lena [source:: Days/Days 2026@2026-12-15]');
  });

  it('splits into note and day; a key without a trailing @date keeps its old meaning', () => {
    expect(splitSourceKey(key)).toEqual({note: 'Days/Days 2026', day: '2026-12-15'});
    expect(splitSourceKey('Ideas/me@home')).toEqual({note: 'Ideas/me@home', day: null});
    expect(splitSourceKey('1 Projects/Garden/Ideas')).toEqual({note: '1 Projects/Garden/Ideas', day: null});
  });

  it('shows as "from 15.12. page"', () => {
    expect(sourceName(key)).toBe('15.12. page');
    expect(sourceLabel(key)).toBe('↳ from 15.12. page');
    expect(sourceName('Ideas/me@home')).toBe('me@home');
  });

  it('resolves by its note part', () => {
    const candidates = [{itemPath: `${ROOT}/x`, notePath: `${ROOT}/Days/Days 2026.note`, entry: 'todo'}];
    expect(resolveSource(key, candidates, ROOT)).toEqual({kind: 'todo', entry: 'todo'});
    expect(resolveSource(key, [], ROOT)).toEqual({kind: 'file', name: '15.12. page'});
  });
});
