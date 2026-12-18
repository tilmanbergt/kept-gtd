/**
 * The notebook icon of a Project or Area
 * (docs/dev/history/technical-design-home-notebooks.md §3.3): plain when its
 * home notebook exists (a tap opens it), with a + when it doesn't (a tap
 * creates it after a confirm). Nothing when the item has no home notebook.
 * The tap itself is ui/useHomeNotebookTap.ts's; this is only the control.
 *
 * - `icon`: a 44 × 36 touch target for rows (`HOME_NOTEBOOK_ICON_WIDTH`);
 *   `compact` lets it reach 7 dp into the row's padding above and below, so a
 *   one-line row with 7 dp padding (Daily's focus rows, Week's card header)
 *   keeps its height.
 * - `labeled`: icon + "Notebook" as a pill (ui/NotebookPill.tsx), for the Project/Area page header.
 *
 * Until the state cache knows whether the file exists, the space is kept
 * empty, so the row doesn't reflow and no wrong icon is drawn.
 */
import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {HomeNotebook} from '../storage/homeNotebooks';
import {NotebookIcon} from './icons';
import NotebookPill from './NotebookPill';

/** Width the `icon` variant takes in a row (dp), for the rows' line estimates. */
export const HOME_NOTEBOOK_ICON_WIDTH = 44;
/** Height of the `icon` variant's touch target (dp); rows are at least this tall. */
export const HOME_NOTEBOOK_ICON_HEIGHT = 36;

interface Props {
  nb: HomeNotebook | null;
  onPress: (nb: HomeNotebook) => void;
  variant: 'icon' | 'labeled';
  /** `icon` only: overlap the row's 7 dp vertical padding instead of growing the row. */
  compact?: boolean;
  textColor: string;
  borderColor: string;
}

export default function HomeNotebookButton({nb, onPress, variant, compact, textColor, borderColor}: Props): React.JSX.Element | null {
  if (!nb) return null;
  const label = `${nb.exists ? 'Open' : 'Create'} ${nb.fileName}`;
  if (variant === 'icon') {
    const iconStyle = [styles.icon, compact && styles.compact];
    if (!nb.known) return <View style={iconStyle} />;
    return (
      <Pressable onPress={() => onPress(nb)} accessibilityLabel={label} style={iconStyle}>
        <NotebookIcon color={textColor} plus={!nb.exists} />
      </Pressable>
    );
  }
  if (!nb.known) return null;
  return <NotebookPill label="Notebook" onPress={() => onPress(nb)} accessibilityLabel={label} plus={!nb.exists} textColor={textColor} borderColor={borderColor} />;
}

const styles = StyleSheet.create({
  icon: {
    width: HOME_NOTEBOOK_ICON_WIDTH,
    height: HOME_NOTEBOOK_ICON_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    marginVertical: -7,
  },
});
