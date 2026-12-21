import React, { useEffect } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../api/client';
import {
  useActivityDetail,
  useDeleteActivityMutation,
  useLinkActivityMutation,
} from '../../hooks/useActivities';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import { RouteMap } from '../../components/RouteMap';
import { formatDateTime, formatDurationLabel, formatPace } from '../../utils/format';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'ActivityDetail'>;

export function ActivityDetailScreen({ route, navigation }: Props) {
  const { activityId, activityTitle } = route.params;
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const memberships = user?.community_memberships ?? [];

  const detailQuery = useActivityDetail(activityId);
  const linkMutation = useLinkActivityMutation(activityId);
  const deleteMutation = useDeleteActivityMutation();

  useEffect(() => {
    navigation.setOptions({ title: activityTitle });
  }, [navigation, activityTitle]);

  const busy = linkMutation.isPending || deleteMutation.isPending;

  const handleLink = async (communityId: number | null) => {
    try {
      await linkMutation.mutateAsync(communityId);
    } catch (err) {
      Alert.alert(
        'Could not update link',
        err instanceof ApiError ? err.firstError() : 'Could not update community link.',
      );
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete running activity?',
      'This removes the run from your history and leaderboard.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync(activityId);
              navigation.goBack();
            } catch (err) {
              Alert.alert(
                'Error',
                err instanceof ApiError ? err.firstError() : 'Could not delete activity.',
              );
            }
          },
        },
      ],
    );
  };

  if (detailQuery.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg, padding: 16 }]}>
        <Card>
          <StateBox
            kind="loading"
            title="Loading run detail"
            description="Fetching saved GPS route points and metrics."
          />
        </Card>
      </View>
    );
  }

  const activity = detailQuery.data;
  if (detailQuery.error || !activity) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg, padding: 16 }]}>
        <Card>
          <StateBox
            kind="error"
            title="Could not load activity"
            description={
              detailQuery.error instanceof ApiError
                ? detailQuery.error.firstError()
                : detailQuery.error?.message || 'Activity not found.'
            }
            actionLabel="Retry"
            onAction={() => void detailQuery.refetch()}
          />
        </Card>
      </View>
    );
  }

  const points = activity.route_points ?? [];

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.scroll}
    >
      {points.length > 0 ? (
        <RouteMap points={points} height={280} />
      ) : (
        <Card>
          <StateBox
            kind="empty"
            title="No GPS route map"
            description="This activity was logged manually without GPS coordinates."
          />
        </Card>
      )}

      <Card style={{ gap: 12 }}>
        <View style={styles.rowBetween}>
          <Badge label={activity.source.toUpperCase()} tone="accent" />
          <Text style={[styles.dateText, { color: colors.inkMuted }]}>
            {formatDateTime(activity.starts_at, activity.timezone)}
          </Text>
        </View>
        <Text style={[styles.title, { color: colors.ink }]}>{activity.title}</Text>
        {activity.notes ? (
          <Text style={[styles.notes, { color: colors.inkMuted }]}>{activity.notes}</Text>
        ) : null}

        <View style={[styles.metricsGrid, { borderTopColor: colors.border }]}>
          <View style={styles.metricCell}>
            <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Distance</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {activity.distance_km.toFixed(2)} km
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Avg pace</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {formatPace(activity.average_pace_sec_per_km)}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Moving time</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {formatDurationLabel(activity.moving_time_seconds)}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Elevation / Pts</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>
              {activity.elevation_gain_meters !== null
                ? `+${activity.elevation_gain_meters}m`
                : `${activity.route_points_count} pts`}
            </Text>
          </View>
        </View>
      </Card>

      {memberships.length > 0 ? (
        <Card style={{ gap: 10 }}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            Community leaderboard link
          </Text>
          <Text style={[styles.helper, { color: colors.inkMuted }]}>
            Choose which community leaderboard includes this run.
          </Text>
          <View style={styles.chipWrap}>
            <Pressable
              disabled={busy}
              onPress={() => void handleLink(null)}
              style={[
                styles.chip,
                {
                  backgroundColor:
                    activity.community_id === null ? colors.accent : colors.surfaceMuted,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: activity.community_id === null ? colors.accentFg : colors.ink,
                }}
              >
                Personal only
              </Text>
            </Pressable>
            {memberships.map((m) => {
              const active = activity.community_id === m.community_id;
              return (
                <Pressable
                  key={m.community_id}
                  disabled={busy}
                  onPress={() => void handleLink(m.community_id)}
                  style={[
                    styles.chip,
                    { backgroundColor: active ? colors.accent : colors.surfaceMuted },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: active ? colors.accentFg : colors.ink,
                    }}
                  >
                    {m.community_name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ) : null}

      <Button
        label="Delete activity"
        variant="danger"
        icon="trash-outline"
        loading={deleteMutation.isPending}
        onPress={confirmDelete}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateText: {
    fontSize: 12,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    paddingTop: 12,
    rowGap: 12,
  },
  metricCell: {
    width: '50%',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  metricVal: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  helper: {
    fontSize: 13,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 999,
    justifyContent: 'center',
  },
});
