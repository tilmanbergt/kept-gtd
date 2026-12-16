import {normaliseRowText} from '../../../src/domain/dayPage/text';
import {buildKnownTagIndex} from '../../../src/domain/writing/knownTags';
import {normalizeTagSpacing} from '../../../src/domain/writing/tagCheck';

const index = buildKnownTagIndex({
  setupTags: ['1o1'],
  abbrevs: [{tag: 'AT', name: 'Atruvia'}],
  counterparts: ['1o1/Mieke'],
  contextTags: [],
  reservedTags: ['next'],
  recentTags: [],
  usedTags: [{tag: 'lena', date: ''}],
});

describe('normaliseRowText', () => {
  it('fixes tag spacing silently, as Quick Add does', () => {
    const raw = 'Call Mieke # 1o1/ Mieke ＃next';
    expect(normaliseRowText(raw, 'todo', index, new Map()).text).toBe(normalizeTagSpacing(raw));
    expect(normaliseRowText(raw, 'todo', index, new Map()).text).toBe('Call Mieke #1o1/Mieke #next');
  });

  it('applies a learned correction, keeps an unknown tag as written', () => {
    const out = normaliseRowText('Ask #iena about #zebra', 'todo', index, new Map([['iena', 'lena']]));
    expect(out).toEqual({text: 'Ask #lena about #zebra', learnedFixes: 1});
  });

  it('a leading box or dash from recognition goes, the line stays one item', () => {
    expect(normaliseRowText('☐ Draft budget #AT', 'todo', index, new Map()).text).toBe('Draft budget #AT');
    expect(normaliseRowText('Steering   committee', 'meeting', index, new Map()).text).toBe('Steering committee');
  });
});
