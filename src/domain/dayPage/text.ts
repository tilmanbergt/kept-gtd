/**
 * The text of a recognised day-page row (docs/dev/history/technical-design-day-page.md §3.1,
 * R10a): the same silent clean-up as Quick Add - capture text prepared as for the lasso, the
 * tag spacing fixed (`# AT` → `#AT`, `#1o1/ Mieke`, `＃`) and the tag corrections learned in Quick
 * Add applied. Suggestions that need a tap are not made; an unknown tag stays as written. Pure.
 */
import {prepareCaptureText} from '../captureText';
import {KnownTagIndex} from '../writing/knownTags';
import {applyLearnedFixes, normalizeTagSpacing} from '../writing/tagCheck';

export function normaliseRowText(raw: string, kind: 'todo' | 'meeting', index: KnownTagIndex, learned: ReadonlyMap<string, string>): {text: string; learnedFixes: number} {
  const prepared = prepareCaptureText(raw, kind).items.join(' ');
  const spaced = normalizeTagSpacing(prepared);
  const {text, applied} = applyLearnedFixes(spaced, index, learned);
  return {text: text.trim(), learnedFixes: applied};
}
