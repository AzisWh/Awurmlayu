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
import * as Haptics from 'expo-haptics';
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
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import {
  AccentHeroCard,
  SharpChip,
  UnderlineTabs,
} from '../../components/PlayOnPrimitives';
import { Badge, StateBox } from '../../components/UiPrimitives';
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
    <AppBackdrop>
      <View style={styles.tabsWrap}>
        <UnderlineTabs
          tabs={[
            { key: 'schedules', label: 'Schedules' },
            { key: 'events', label: 'Events' },
            { key: 'leaderboard', label: 'Leaderboard' },
          ]}
          activeKey={activeTab}
          onSelect={setActiveTab}
        />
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
          <StateBox
            kind="loading"
            title="Loading club hub"
            description="Fetching upcoming runs, published events, and leaderboard."
          />
        ) : activeError ? (
          <StateBox
            kind="error"
            title="Could not load club"
            description={
              activeError instanceof ApiError
                ? activeError.firstError()
                : activeError.message || 'Could not load community data.'
            }
            actionLabel="Retry"
            onAction={refreshActive}
          />
        ) : activeTab === 'schedules' ? (
          <>
            {schedules.length === 0 ? (
              <StateBox
                kind="empty"
                title="No group runs yet"
                description="Check back when your club Owner or Admin posts the next one."
                showWatermark
              />
            ) : (
              <View>
                {schedules.map((s) => (
                  <View
                    key={s.id}
                    style={[styles.flatRow, { borderBottomColor: colors.border }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={[TYPE.headingItem, { color: colors.ink, flex: 1 }]}>
                        {s.title}
                      </Text>
                      <Badge
                        label={formatEnumLabel(s.status)}
                        tone={s.status === 'scheduled' ? 'accent' : 'neutral'}
                      />
                    </View>
                    <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                      {formatDateTime(s.starts_at, s.timezone)}
                    </Text>
                    <View style={styles.metaStrip}>
                      {s.location ? (
                        <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                          {s.location}
                        </Text>
                      ) : null}
                      {s.distance_km ? (
                        <Text style={[TYPE.labelSmall, { color: colors.accentText }]}>
                          {s.distance_km} km
                        </Text>
                      ) : null}
                      {s.difficulty ? (
                        <Badge label={formatEnumLabel(s.difficulty)} />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            )}

            {recurring.length > 0 ? (
              <View style={{ marginTop: 12 }}>
                <Text style={[TYPE.headingSection, { color: colors.ink, marginBottom: 4 }]}>
                  Recurring rules
                </Text>
                {recurring.map((r) => (
                  <View
                    key={r.id}
                    style={[styles.flatRow, { borderBottomColor: colors.border }]}
                  >
                    <Text style={[TYPE.headingItem, { color: colors.ink }]}>{r.title}</Text>
                    <Text style={[TYPE.captionStrong, { color: colors.accentText }]}>
                      {formatRecurrence(r.frequency, r.weekdays, r.day_of_month)} at {r.start_time}
                    </Text>
                    {r.location ? (
                      <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                        {r.location}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : activeTab === 'events' ? (
          events.length === 0 ? (
            <StateBox
              kind="empty"
              title="No events yet"
              description="Published race events and community fun runs will appear here for RSVP."
              showWatermark
            />
          ) : (
            <View>
              {events.map((ev) => (
                <Pressable
                  key={ev.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    navigation.navigate('EventDetail', {
                      communityId,
                      eventId: ev.id,
                      eventTitle: ev.title,
                    });
                  }}
                  style={({ pressed }) => [
                    styles.flatRow,
                    { borderBottomColor: colors.border, opacity: pressed ? 0.78 : 1 },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[TYPE.headingItem, { color: colors.ink, flex: 1 }]}>
                      {ev.title}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color={colors.ink} />
                  </View>
                  <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                    {formatDateTime(ev.starts_at, ev.timezone)}
                  </Text>
                  <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                    {ev.location_name}
                    {ev.capacity ? ` · Capacity ${ev.capacity}` : ''}
                  </Text>
                </Pressable>
              ))}
            </View>
          )
        ) : (
          <View style={{ gap: 16 }}>
            <View style={styles.periodRow}>
              {(
                [
                  { value: 'week', label: 'Week' },
                  { value: 'month', label: 'Month' },
                  { value: 'all', label: 'All time' },
                ] as { value: LeaderboardPeriod; label: string }[]
              ).map((opt) => (
                <SharpChip
                  key={opt.value}
                  label={opt.label}
                  active={period === opt.value}
                  onPress={() => setPeriod(opt.value)}
                />
              ))}
            </View>

            {!leaderboard || leaderboard.entries.length === 0 ? (
              <StateBox
                kind="empty"
                title="No runs logged yet"
                description="Record a GPS run or import a GPX file linked to this club to claim #1."
                showWatermark
              />
            ) : (
              <View style={{ gap: 12 }}>
                {leaderboard.entries.map((entry) => {
                  const isFirst = entry.rank === 1;
                  if (isFirst) {
                    return (
                      <AccentHeroCard key={entry.user_id} showArcs={false} style={styles.lbHero}>
                        <Text style={[TYPE.displayRank, { color: colors.accentFg }]}>
                          {entry.rank}
                        </Text>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[TYPE.headingCard, { color: colors.accentFg }]}>
                            {entry.user_name}
                          </Text>
                          <Text style={[TYPE.bodySmall, { color: colors.accentFg, opacity: 0.9 }]}>
                            {entry.activities_count} runs in{' '}
                            {formatDurationLabel(entry.total_moving_time_seconds)}
                          </Text>
                          <Text style={[TYPE.bodySmall, { color: colors.accentFg, opacity: 0.9 }]}>
                            {formatPace(entry.average_pace_sec_per_km)}
                          </Text>
                        </View>
                        <View style={styles.lbDistCol}>
                          <Text
                            style={[
                              TYPE.headingSection,
                              { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                            ]}
                          >
                            {entry.total_distance_km.toFixed(2)}
                          </Text>
                          <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>km</Text>
                        </View>
                      </AccentHeroCard>
                    );
                  }

                  return (
                    <View
                      key={entry.user_id}
                      style={[styles.lbRow, { borderBottomColor: colors.border }]}
                    >
                      <Text
                        style={[
                          TYPE.headingCard,
                          { color: colors.inkMuted, width: 32, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {entry.rank}
                      </Text>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[TYPE.headingItem, { color: colors.ink }]}>
                          {entry.user_name}
                        </Text>
                        <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                          {entry.activities_count} runs ·{' '}
                          {formatDurationLabel(entry.total_moving_time_seconds)} ·{' '}
                          {formatPace(entry.average_pace_sec_per_km)}
                        </Text>
                      </View>
                      <Text
                        style={[
                          TYPE.headingItem,
                          { color: colors.ink, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {entry.total_distance_km.toFixed(2)}{' '}
                        <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>km</Text>
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  tabsWrap: {
    paddingHorizontal: 16,
  },
  scroll: {
    padding: 16,
    gap: 12,
    paddingBottom: 120,
    flexGrow: 1,
  },
  flatRow: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 5,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  metaStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  lbHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  lbDistCol: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 10,
  },
});
