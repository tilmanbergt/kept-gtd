/**
 * A notebook pill: the notebook icon and a short label in a pill outline
 * (docs/dev/history/technical-design-day-page.md §3.3). Used by a Project's or
 * Area's "Notebook" (ui/HomeNotebookButton.tsx) and by the day panel's Page pill
 * (ui/dayPage/DayPagePill.tsx).
 *
 * - `plus`: the icon with a +, for "doesn't exist yet, a tap creates it".
 * - `inverted`: filled in the text colour with white text, for "one tap back".
 */
import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {NotebookIcon} from './icons';
import {FONT, RADII} from './theme';

const HIT_SLOP = {top: 8, bottom: 8, left: 8, right: 8};
const INVERTED_FG = '#ffffff';

interface Props {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  plus?: boolean;
  inverted?: boolean;
  disabled?: boolean;
  /** Margins of a header pill (next to "Engage ›"); off inside a tab row. */
  inRow?: boolean;
  textColor: string;
  borderColor: string;
}

export default function NotebookPill({label, onPress, accessibilityLabel, plus = false, inverted = false, disabled = false, inRow = false, textColor, borderColor}: Props): React.JSX.Element {
  const fg = inverted ? INVERTED_FG : textColor;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={HIT_SLOP}
      style={[styles.pill, inRow ? styles.inRow : styles.inHeader, {borderColor: inverted ? textColor : borderColor}, inverted && {backgroundColor: textColor}]}>
      <NotebookIcon size={20} color={fg} plus={plus} />
      <Text style={[styles.text, {color: fg}]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Same outline and radius as ui/PillButton.tsx.
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADII.pillMd,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  // Header margins, so it sits level with "Engage ›" next to it.
  inHeader: {
    marginRight: 8,
    marginBottom: 6,
  },
  inRow: {
    marginRight: 10,
  },
  text: {
    fontSize: FONT.small,
    fontWeight: '600',
    marginLeft: 6,
  },
});
