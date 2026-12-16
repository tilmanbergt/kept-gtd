/**
 * The Page pill in Daily's day panel tab row (docs/dev/history/technical-design-day-page.md
 * §3.3, §7.1, R14, R15): **Page** opens the shown day's page, **+ Page** creates it,
 * **opening…** while either runs, **‹ Page** (filled) when Kept was opened from that page.
 * Nothing until it is known whether the page exists, so no wrong label is drawn.
 */
import React from 'react';
import {GtdParaSettings} from '../../domain/settings';
import NotebookPill from '../NotebookPill';
import {useDayPage} from './useDayPage';

interface Props {
  date: string;
  settings: GtdParaSettings | null;
  textColor: string;
  borderColor: string;
}

export default function DayPagePill({date, settings, textColor, borderColor}: Props): React.JSX.Element | null {
  const page = useDayPage(date, settings);
  if (page.state === 'unknown') return null;
  const common = {inRow: true, textColor, borderColor, disabled: page.busy};
  if (page.busy) return <NotebookPill label="opening…" onPress={() => undefined} {...common} />;
  if (page.state === 'missing') {
    return <NotebookPill label="+ Page" plus onPress={page.start} accessibilityLabel={`Create the day page for ${date}`} {...common} />;
  }
  if (page.cameFromPage) {
    return <NotebookPill label="‹ Page" inverted onPress={page.open} accessibilityLabel={`Back to the day page for ${date}`} {...common} />;
  }
  return <NotebookPill label="Page" onPress={page.open} accessibilityLabel={`Open the day page for ${date}`} {...common} />;
}
