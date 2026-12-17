/**
 * Styles of Settings → Note setups → Day page's own pieces
 * (docs/dev/history/technical-design-day-page-layouts.md §3.5): the weekday chips (ui/FlowStateChips'
 * chip look) and the Copy / Delete layout… actions. Rows, fields and buttons come from
 * ../settingsStyles and ../noteSetups/noteSetupsStyles.
 */
import {StyleSheet} from 'react-native';
import {COLORS, FONT, SPACING} from '../../../ui/theme';

export const dayPageStyles = StyleSheet.create({
  chipRow: {flexDirection: 'row', flexWrap: 'nowrap', marginBottom: SPACING.sm},
  chip: {borderWidth: 1, borderRadius: 6, paddingVertical: 6, paddingHorizontal: 8, marginRight: 4},
  chipOn: {backgroundColor: COLORS.accent},
  chipText: {fontSize: FONT.small, fontWeight: '600'},
  actions: {flexDirection: 'row', marginTop: SPACING.sm},
  action: {marginRight: SPACING.base},
});
