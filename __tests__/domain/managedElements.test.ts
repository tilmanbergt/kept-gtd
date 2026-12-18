import {isManaged, managedUserData, parseManagedUserData} from '../../src/domain/managedElements';
import {markDoneUserData, markUserData, parseMarkUserData} from '../../src/domain/marks';
import {isNoteTemplateManagedElement, notePieceUserData} from '../../src/domain/meetingNoteBlock';
import {staleManagedNums} from '../../src/domain/noteFindability';

describe('managed elements', () => {
  it('builds and reads a marker with role and id', () => {
    expect(managedUserData('kept:day:', 'row', 'r7')).toBe('kept:day:row:r7');
    expect(parseManagedUserData('kept:day:row:r7', 'kept:day:')).toEqual({role: 'row', id: 'r7'});
    expect(parseManagedUserData('kept:day:tick:2026-12-15:3', 'kept:day:')).toEqual({role: 'tick', id: '2026-12-15:3'});
  });

  it('treats anything that is not a string under the prefix as the user\'s own', () => {
    expect(isManaged(undefined, 'kept:day:')).toBe(false);
    expect(isManaged(null, 'kept:day:')).toBe(false);
    expect(isManaged(42, 'kept:day:')).toBe(false);
    expect(isManaged('gtdpara:mark:a', 'kept:day:')).toBe(false);
    expect(parseManagedUserData('kept:day:row', 'kept:day:')).toBeNull();
    expect(parseManagedUserData('kept:day:row:', 'kept:day:')).toBeNull();
  });

  it('keeps the mark and note-piece markers as they were', () => {
    expect(markUserData('m1')).toBe('gtdpara:mark:m1');
    expect(parseMarkUserData(markDoneUserData('m1'))).toEqual({id: 'm1', done: true});
    expect(parseMarkUserData(42)).toBeNull();
    expect(isNoteTemplateManagedElement(notePieceUserData(2))).toBe(true);
    expect(isNoteTemplateManagedElement('kept:day:row:1')).toBe(false);
  });

  it('picks the stale elements by the given marker, titles covering only those included', () => {
    const elements = [
      {type: 500, numInPage: 1, userData: 'kept:day:header:h'},
      {type: 0, numInPage: 2, userData: null},
      {type: 500, numInPage: 3, userData: notePieceUserData(0)},
      {type: 100, numInPage: 4, title: {controlTrailNums: [1]}},
      {type: 100, numInPage: 5, title: {controlTrailNums: [1, 2]}},
    ];
    expect(staleManagedNums(elements, ud => isManaged(ud, 'kept:day:'))).toEqual([1, 4]);
    expect(staleManagedNums(elements)).toEqual([3]);
  });
});
