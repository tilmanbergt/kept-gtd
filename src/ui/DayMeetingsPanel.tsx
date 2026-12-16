/**
 * The shared day panel (docs/dev/history/technical-design-meeting-lists.md §2.6) - one
 * day's meetings as the standard MeetingList, with a Google mini-tab, used by
 * Daily (tabs Today | Tomorrow | Google), and by Week and Month (tabs
 * Meetings (n) | Google plus a Close button). Replaces ui/MonthDayPanel.tsx.
 *
 * Layout is the list's own (ui/listLayout.ts id `dayPanel`, default 2-line),
 * shared by every screen that shows this panel. The screen builds each row
 * (`renderRow`) so its action wiring stays with its state; the planning
 * screens use screens/usePlanningScreen.ts's `dayRowProps`.
 */
import {Meeting} from '../domain/types';
import {scheduleCountText} from '../domain/meetingDisplay';
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {formatDayHeader} from '../domain/dateFormat';
import {todayIso} from '../domain/meetingTime';
import MeetingList, {LayoutSwitch} from './MeetingList';
import {useListLayout} from './listLayout';
import {MeetingRowLayout} from './MeetingRow';
import MiniTabs, {MiniTabDef} from './MiniTabs';
import {FONT} from './theme';
import {visibleTabs} from './featureStore';

/** Tab key 'google' shows `googlePanel`; any other key shows the meeting list. */
export const GOOGLE_TAB = 'google';

interface Props<T extends {meeting: Pick<Meeting, 'tags'>}, K extends string> {
  date: string;
  entries: T[];
  tabs: MiniTabDef<K>[];
  activeTab: K;
  onTabChange: (key: K) => void;
  /** Week/Month: a "Close" button in the tab strip (back to the focus panel). Daily omits it. */
  onClose?: () => void;
  /**
   * The Google tab's content (a date-limited ui/GoogleCalendarPanel), built by the screen.
   * null = the experimental Google Calendar integration is off: the Google tab is
   * not shown, and a remembered 'google' tab falls back to the first tab.
   */
  googlePanel: React.ReactNode | null;
  renderRow: (entry: T, layout: MeetingRowLayout) => React.ReactNode;
  emptyHint?: string;
  /** Extra reset signal for the list (Daily: the active context filter) - combined with `date`. */
  listResetKey?: string;
  /**
   * Daily (docs/dev/history/technical-design-calmer-screens.md §3.6): no header
   * line with the day and its counts; the 1-line/2-line switch sits in the tab
   * row instead. The list's own line keeps only its page arrows.
   */
  compact?: boolean;
  /**
   * Daily's Page pill (docs/dev/history/technical-design-day-page.md §7.1): shown left of the
   * 1-line/2-line switch, in compact mode on a meeting tab only.
   */
  dayAction?: React.ReactNode;
  textColor: string;
  borderColor: string;
}

export default function DayMeetingsPanel<T extends {meeting: Pick<Meeting, 'tags'>}, K extends string>({
  date,
  entries,
  tabs,
  activeTab,
  onTabChange,
  onClose,
  googlePanel,
  renderRow,
  emptyHint,
  listResetKey,
  compact = false,
  dayAction,
  textColor,
  borderColor,
}: Props<T, K>): React.JSX.Element {
  const shown = visibleTabs(tabs, activeTab, GOOGLE_TAB as K, googlePanel !== null);
  const [layout, setLayout] = useListLayout('dayPanel', 'twoLine');
  return (
    <View style={styles.root}>
      <MiniTabs
        tabs={shown.tabs}
        activeKey={shown.activeKey}
        onChange={onTabChange}
        trailing={
          compact && shown.activeKey !== GOOGLE_TAB ? (
            <View style={styles.trailing}>
              {dayAction}
              <LayoutSwitch layout={layout} onChange={setLayout} textColor={textColor} />
            </View>
          ) : onClose ? (
            <Pressable onPress={onClose} hitSlop={8} style={[styles.close, {borderColor: textColor}]}>
              <Text style={[styles.closeText, {color: textColor}]}>Close ✕</Text>
            </Pressable>
          ) : undefined
        }
        textColor={textColor}
        borderColor={borderColor}
      />
      <View style={styles.fill}>
        {shown.activeKey === GOOGLE_TAB ? (
          googlePanel
        ) : (
          <MeetingList
            listId="dayPanel"
            defaultLayout="twoLine"
            header={compact ? '' : `${formatDayHeader(date, todayIso())} · ${scheduleCountText(entries)}`}
            layout={compact ? layout : undefined}
            rows={entries}
            renderRow={renderRow}
            resetKey={`${date}|${listResetKey ?? ''}`}
            emptyHint={emptyHint ?? 'No meetings on this day.'}
            textColor={textColor}
            borderColor={borderColor}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  fill: {flex: 1},
  trailing: {flexDirection: 'row', alignItems: 'center'},
  close: {
    borderWidth: 1.5,
    borderRadius: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  closeText: {
    fontSize: FONT.small,
    fontWeight: '700',
  },
});
