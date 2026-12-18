/**
 * One stepped value: label, − value +, unit and a hint ("19 lines", "14 hours")
 * (docs/dev/history/technical-design-day-page-layouts.md §3.5). The ± buttons are NudgePad's
 * (`stepButtonStyles`, shared so both controls look the same). Plain callbacks in, no domain import.
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {FONT, SPACING} from './theme';

/** The ± button look shared with ui/NudgePad.tsx. */
export const stepButtonStyles = StyleSheet.create({
  stepButton: {
    borderWidth: 1,
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginRight: 4,
  },
  stepButtonText: {
    fontSize: FONT.small,
    fontWeight: '600',
  },
});

export default function StepperRow(props: {
  label: string;
  value: string;
  unit?: string;
  hint?: string | null;
  onStep: (direction: 1 | -1) => void;
  textColor: string;
  borderColor: string;
}): React.JSX.Element {
  const {label, value, unit, hint, onStep, textColor, borderColor} = props;
  return (
    <View style={styles.row}>
      <Text style={[styles.label, {color: textColor}]} numberOfLines={1}>
        {label}
      </Text>
      <Pressable onPress={() => onStep(-1)} style={[stepButtonStyles.stepButton, {borderColor}]} hitSlop={6} accessibilityLabel={`${label} down`}>
        <Text style={[stepButtonStyles.stepButtonText, {color: textColor}]}>−</Text>
      </Pressable>
      <Text style={[styles.value, {color: textColor}]}>
        {value}
        {unit ? ` ${unit}` : ''}
      </Text>
      <Pressable onPress={() => onStep(1)} style={[stepButtonStyles.stepButton, {borderColor}]} hitSlop={6} accessibilityLabel={`${label} up`}>
        <Text style={[stepButtonStyles.stepButtonText, {color: textColor}]}>+</Text>
      </Pressable>
      {hint ? (
        <Text style={[styles.hint, {color: textColor}]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.xs},
  label: {width: 130, fontSize: FONT.small, fontWeight: '600'},
  value: {minWidth: 64, textAlign: 'center', fontSize: FONT.small, fontWeight: '600', marginRight: 4},
  hint: {flex: 1, fontSize: FONT.small, opacity: 0.6, marginLeft: SPACING.sm},
});
