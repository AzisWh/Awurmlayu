import React, { useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import {
  useCommunityEvents,
  useCommunityLeaderboard,
  useCommunityRecurring,
  useCommunitySchedules,
} from '../../hooks/useCommunities';
import type { LeaderboardPeriod } from '../../services/communityService';
import { useThemeStore } from '../../stores/useThemeStore';
import { Badge, Card, StateBox } from '../../components/UiPrimitives';
import {
  formatDateTime,
  formatDurationLabel,
  formatEnumLabel,
  formatPace,
  formatRecurrence,
} from '../../utils/format';
import type { CommunitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<CommunitiesStackParamList, 'CommunityDetail'>;
type TabKey = 'schedules' | 'events' | 'leaderboard';

export function CommunityDetailScreen({ route, navigation }: Props) {
  const { communityId, communityName } = route.params;
  const colors = useThemeStore((s) => s.colors);

  const [activeTab, setActiveTab] = useState<TabKey>('schedules');
  const [period, setPeriod] = useState<LeaderboardPeriod>('month');

  const schedulesQuery = useCommunitySchedules(communityId);
  const recurringQuery = useCommunityRecurring(communityId);
  const eventsQuery = useCommunityEvents(communityId);
  const leaderboardQuery = useCommunityLeaderboard(communityId, period);

  useEffect(() => {
    navigation.setOptions({ title: communityName });
  }, [navigation, communityName]);

  const isLoading =
    activeTab === 'schedules'
      ? schedulesQuery.isLoading || recurringQuery.isLoading
      : activeTab === 'events'
        ? eventsQuery.isLoading
        : leaderboardQuery.isLoading;

  const activeError =
    activeTab === 'schedules'
      ? schedulesQuery.error || recurringQuery.error
      : activeTab === 'events'
        ? eventsQuery.error
        : leaderboardQuery.error;

  const isRefreshing =
    schedulesQuery.isRefetching ||
    recurringQuery.isRefetching ||
    eventsQuery.isRefetching ||
    leaderboardQuery.isRefetching;

  const refreshActive = () => {
    void Promise.all([
      schedulesQuery.refetch(),
      recurringQuery.refetch(),
      eventsQuery.refetch(),
      leaderboardQuery.refetch(),
    ]);
  };

  const schedules = schedulesQuery.data ?? [];
  const recurring = recurringQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const leaderboard = leaderboardQuery.data ?? null;

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <View
        style={[
          styles.tabBar,
          { borderBottomColor: colors.border, backgroundColor: colors.surface },
        ]}
      >
        {(
          [
            { key: 'schedules', label: 'Schedules' },
            { key: 'events', label: 'Events' },
            { key: 'leaderboard', label: 'Leaderboard' },
          ] as { key: TabKey; label: string }[]
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={[
                styles.tabItem,
                active && { borderBottomColor: colors.accent, borderBottomWidth: 2 },
              ]}
            >
              <Text style={[styles.tabText, { color: active ? colors.accent : colors.inkMuted }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshActive}
            tintColor={colors.accent}
          />
        }
      >
        {isLoading ? (
          <Card>
            <StateBox
              kind="loading"
              title="Loading club hub"
              description="Fetching upcoming runs, published events, and leaderboard."
            />
          </Card>
        ) : activeError ? (
          <Card>
            <StateBox
              kind="error"
              title="Could not load community"
              description={
                activeError instanceof ApiError
                  ? activeError.firstError()
                  : activeError.message || 'Could not load community data.'
              }
              actionLabel="Retry"
              onAction={refreshActive}
            />
          </Card>
        ) : activeTab === 'schedules' ? (
          <>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>Upcoming group runs</Text>
            {schedules.length === 0 ? (
              <Card>
                <StateBox
                  kind="empty"
                  title="No upcoming schedules"
                  description="Check back when your community Owner or Admin posts the next run."
                />
              </Card>
            ) : (
              schedules.map((s) => (
                <Card key={s.id} style={{ gap: 8 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemTitle, { color: colors.ink }]}>{s.title}</Text>
                    <Badge
                      label={formatEnumLabel(s.status)}
                      tone={s.status === 'scheduled' ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={[styles.metaLine, { color: colors.inkMuted }]}>
                    {formatDateTime(s.starts_at, s.timezone)} ({s.timezone})
                  </Text>
                  <View style={styles.chipRow}>
                    {s.location ? (
                      <Text style={[styles.chipText, { color: colors.inkMuted }]}>
                        <Ionicons name="location-outline" size={13} color={colors.inkMuted} />{' '}
                        {s.location}
                      </Text>
                    ) : null}
                    {s.distance_km ? (
                      <Text style={[styles.chipText, { color: colors.ink, fontWeight: '700' }]}>
                        {s.distance_km} km
                      </Text>
                    ) : null}
                    {s.difficulty ? <Badge label={formatEnumLabel(s.difficulty)} /> : null}
                  </View>
                </Card>
              ))
            )}

            {recurring.length > 0 ? (
              <>
                <Text style={[styles.sectionTitle, { color: colors.ink, marginTop: 8 }]}>
                  Recurring weekly rules
                </Text>
                {recurring.map((r) => (
                  <Card key={r.id} style={{ gap: 6 }}>
                    <Text style={[styles.itemTitle, { color: colors.ink }]}>{r.title}</Text>
                    <Text style={[styles.metaLine, { color: colors.accentSoftInk }]}>
                      {formatRecurrence(r.frequency, r.weekdays, r.day_of_month)} at {r.start_time}
                    </Text>
                    {r.location ? (
                      <Text style={[styles.metaLine, { color: colors.inkMuted }]}>{r.location}</Text>
                    ) : null}
                  </Card>
                ))}
              </>
            ) : null}
          </>
        ) : activeTab === 'events' ? (
          events.length === 0 ? (
            <Card>
              <StateBox
                kind="empty"
                title="No published events"
                description="Published race events and community fun runs will appear here for RSVP."
              />
            </Card>
          ) : (
            events.map((ev) => (
              <Pressable
                key={ev.id}
                onPress={() =>
                  navigation.navigate('EventDetail', {
                    communityId,
                    eventId: ev.id,
                    eventTitle: ev.title,
                  })
                }
                style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
              >
                <Card style={{ gap: 8 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.itemTitle, { color: colors.ink, flex: 1 }]}>
                      {ev.title}
                    </Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
                  </View>
                  <Text style={[styles.metaLine, { color: colors.inkMuted }]}>
                    {formatDateTime(ev.starts_at, ev.timezone)}
                  </Text>
                  <Text style={[styles.metaLine, { color: colors.inkMuted }]}>
                    {ev.location_name}
                    {ev.capacity ? ` · Capacity ${ev.capacity}` : ''}
                  </Text>
                </Card>
              </Pressable>
            ))
          )
        ) : (
          <View style={{ gap: 12 }}>
            <View style={styles.periodRow}>
              {(
                [
                  { value: 'week', label: 'Week' },
                  { value: 'month', label: 'Month' },
                  { value: 'all', label: 'All time' },
                ] as { value: LeaderboardPeriod; label: string }[]
              ).map((opt) => {
                const selected = period === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setPeriod(opt.value)}
                    style={[
                      styles.periodPill,
                      {
                        backgroundColor: selected ? colors.accent : colors.surface,
                        borderColor: selected ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: selected ? colors.accentFg : colors.ink,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {!leaderboard || leaderboard.entries.length === 0 ? (
              <Card>
                <StateBox
                  kind="empty"
                  title="No runs logged for this period"
                  description="Record a GPS run or import a GPX file linked to this community to appear on the leaderboard."
                />
              </Card>
            ) : (
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {leaderboard.entries.map((entry, idx) => (
                  <View
                    key={entry.user_id}
                    style={[
                      styles.lbRow,
                      idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.lbRank, { color: colors.accent }]}>#{entry.rank}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.lbName, { color: colors.ink }]}>{entry.user_name}</Text>
                      <Text style={[styles.lbSub, { color: colors.inkMuted }]}>
                        {entry.activities_count} runs ·{' '}
                        {formatDurationLabel(entry.total_moving_time_seconds)} ·{' '}
                        {formatPace(entry.average_pace_sec_per_km)}
                      </Text>
                    </View>
                    <Text style={[styles.lbDist, { color: colors.ink }]}>
                      {entry.total_distance_km.toFixed(2)} km
                    </Text>
                  </View>
                ))}
              </Card>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '700',
  },
  scroll: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  metaLine: {
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  chipText: {
    fontSize: 13,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  periodPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  lbRank: {
    width: 30,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  lbName: {
    fontSize: 15,
    fontWeight: '700',
  },
  lbSub: {
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  lbDist: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
