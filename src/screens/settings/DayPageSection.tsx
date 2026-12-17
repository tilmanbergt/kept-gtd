/**
 * Settings → Features → Day page (docs/dev/history/technical-design-day-page-layouts.md §3.5): the
 * switch stands in the left column; here only the pointer to where its layouts and settings are,
 * Settings → Note setups → Day page.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {FONT} from '../../ui/theme';
import {styles} from './settingsStyles';

export default function DayPageSection({textColor}: {textColor: string}): React.JSX.Element {
  return (
    <View style={styles.field}>
      <Text style={[local.pointer, {color: textColor}]}>Layouts and settings: Note setups › Day page</Text>
    </View>
  );
}

const local = StyleSheet.create({
  pointer: {fontSize: FONT.small, opacity: 0.7},
});
