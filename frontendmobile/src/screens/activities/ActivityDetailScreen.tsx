import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import {
  useActivityDetail,
  useDeleteActivityMutation,
  useLinkActivityMutation,
} from '../../hooks/useActivities';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import { PhotoPreviewModal } from '../../components/PhotoPreviewModal';
import { RouteMap } from '../../components/RouteMap';
import { formatDateTime, formatDurationLabel, formatPace } from '../../utils/format';
import { formatKalcerStamp, getKalcerVerdictPresentation } from '../../utils/kalcer';
import {
  deleteKalcerPhotosForActivity,
  getSavedKalcerPhotoUri,
} from '../../utils/kalcerPhotoStore';
import { formatTierLabel, getTierMeta } from '../../utils/ranked';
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
  const [savedKalcerPhotoUri, setSavedKalcerPhotoUri] = useState<string | null>(
    () => getSavedKalcerPhotoUri(activityId),
  );
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setSavedKalcerPhotoUri(getSavedKalcerPhotoUri(activityId));
    }, [activityId]),
  );

  useEffect(() => {
    navigation.setOptions({ title: activityTitle });
  }, [navigation, activityTitle]);

  const busy = linkMutation.isPending || deleteMutation.isPending;

  const handleLink = async (communityId: number | null) => {
    void Haptics.selectionAsync();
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
              deleteKalcerPhotosForActivity(activityId);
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
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <Card>
            <StateBox
              kind="loading"
              title="Loading run detail"
              description="Fetching saved GPS route points and metrics."
            />
          </Card>
        </View>
      </AppBackdrop>
    );
  }

  const activity = detailQuery.data;
  if (detailQuery.error || !activity) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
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
      </AppBackdrop>
    );
  }

  const points = activity.route_points ?? [];

  return (
    <AppBackdrop>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
      >
      {points.length > 0 ? (
        <View style={styles.mapHero}>
          <RouteMap points={points} edgeToEdge bottomPadding={95} />
          {points.length >= 2 ? (
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                navigation.navigate('RouteFlyover', { activity });
              }}
              accessibilityRole="button"
              accessibilityLabel="Play full-screen run animation"
              style={({ pressed }) => [
                styles.flyoverBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="play" size={14} color={colors.accentFg} />
              <Text style={[styles.flyoverBtnText, { color: colors.accentFg }]}>
                Run animation
              </Text>
            </Pressable>
          ) : null}
          <View style={styles.mapOverlay}>
            <GlassSurface style={styles.overlayPill} contentStyle={styles.overlayContent}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.overlayLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
                <Text style={[styles.overlayHero, { color: colors.ink }]}>
                  {activity.distance_km.toFixed(2)} km
                </Text>
              </View>
              <View style={[styles.overlayDivider, { backgroundColor: colors.glassBorder }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.overlayLabel, { color: colors.inkMuted }]}>AVG PACE</Text>
                <Text style={[styles.overlayHero, { color: colors.accent }]}>
                  {formatPace(activity.average_pace_sec_per_km)}
                </Text>
              </View>
            </GlassSurface>
          </View>
        </View>
      ) : (
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <Card>
            <StateBox
              kind="empty"
              title="No GPS route map"
              description="This activity was logged manually without GPS coordinates."
            />
          </Card>
        </View>
      )}

      <View style={styles.bodyPad}>
        <Card style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              <Badge
                label={activity.source.toUpperCase()}
                tone={activity.source === 'gps' ? 'volt' : 'accent'}
              />
              {activity.run_mode === 'ranked' ? (
                <Badge
                  label={
                    activity.ranked_completed
                      ? `RANKED · ${formatTierLabel(activity.ranked_tier).toUpperCase()} +${activity.xp_earned ?? 0} XP`
                      : `RANKED (${formatTierLabel(activity.ranked_tier).toUpperCase()}) · UNRANKED`
                  }
                  tone={
                    activity.ranked_completed
                      ? getTierMeta(activity.ranked_tier).badgeTone
                      : 'neutral'
                  }
                />
              ) : null}
            </View>
            <Text style={[styles.dateText, { color: colors.inkMuted }]}>
              {formatDateTime(activity.starts_at, activity.timezone)}
            </Text>
          </View>
          <Text style={[styles.title, { color: colors.ink }]}>{activity.title}</Text>
          {activity.recommended_route_name ? (
            <Text style={[styles.notes, { color: colors.accentSoftInk, fontWeight: '700' }]}>
              Curated route: {activity.recommended_route_name}
              {activity.route_match_percent ? ` (${activity.route_match_percent}% match)` : ''}
            </Text>
          ) : null}
          {activity.notes ? (
            <Text style={[styles.notes, { color: colors.inkMuted }]}>{activity.notes}</Text>
          ) : null}

          <View style={[styles.metricsGrid, { borderTopColor: colors.border }]}>
            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                {activity.distance_km.toFixed(2)} km
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>AVG PACE</Text>
              <Text style={[styles.metricVal, { color: colors.accentSoftInk }]}>
                {formatPace(activity.average_pace_sec_per_km)}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>MOVING TIME</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                {formatDurationLabel(activity.moving_time_seconds)}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>ELEVATION / PTS</Text>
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
                    fontWeight: '800',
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
                        fontWeight: '800',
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

        {activity.kalcer ? (
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              navigation.navigate('KalcerResult', {
                activity,
                kalcerResult: activity.kalcer!,
                localPhotoUri: savedKalcerPhotoUri,
              });
            }}
            accessibilityRole="button"
            accessibilityLabel="View Kalcer Check breakdown"
            style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
          >
            <Card style={{ gap: 8 }}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  {savedKalcerPhotoUri ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        void Haptics.selectionAsync();
                        setPhotoPreviewOpen(true);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Preview full-size outfit photo"
                    >
                      <Image
                        source={{ uri: savedKalcerPhotoUri }}
                        style={styles.kalcerPhotoThumb}
                        resizeMode="cover"
                      />
                    </Pressable>
                  ) : (
                    <View
                      style={[
                        styles.kalcerBadgeIcon,
                        { backgroundColor: colors.accent },
                      ]}
                    >
                      <Ionicons
                        name={getKalcerVerdictPresentation(activity.kalcer.verdict).icon}
                        size={16}
                        color={colors.accentFg}
                      />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>
                      KALCER CHECK
                    </Text>
                    <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                      {formatKalcerStamp(activity.kalcer)}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
              </View>
              <Text numberOfLines={2} style={[styles.helper, { color: colors.inkMuted }]}>
                {activity.kalcer.roast_comment}
              </Text>
            </Card>
          </Pressable>
        ) : (
          <Button
            label="Run Kalcer Check"
            variant="secondary"
            icon="camera-outline"
            haptic="medium"
            onPress={() => navigation.navigate('KalcerCamera', { activity })}
          />
        )}

        <Button
          label="Share Run Card"
          variant="primary"
          icon="share-outline"
          haptic="medium"
          onPress={() => navigation.navigate('ShareActivity', { activity })}
        />

        <Button
          label="Delete activity"
          variant="danger"
          icon="trash-outline"
          loading={deleteMutation.isPending}
          onPress={confirmDelete}
        />
      </View>
      </ScrollView>

      <PhotoPreviewModal
        visible={photoPreviewOpen}
        uri={savedKalcerPhotoUri}
        caption={activity.kalcer ? formatKalcerStamp(activity.kalcer) : 'Outfit photo'}
        subtitle={activity.title}
        onClose={() => setPhotoPreviewOpen(false)}
      />
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    paddingBottom: 40,
  },
  mapHero: {
    height: 320,
    width: '100%',
    position: 'relative',
  },
  flyoverBtn: {
    position: 'absolute',
    top: 12,
    right: 14,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: '#181715',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  flyoverBtnText: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  mapOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
  },
  overlayPill: {
    borderRadius: 20,
  },
  overlayContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  overlayDivider: {
    width: 1,
    height: 30,
    marginHorizontal: 14,
  },
  overlayLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  overlayHero: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  bodyPad: {
    padding: 16,
    gap: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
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
    rowGap: 14,
  },
  metricCell: {
    width: '50%',
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  metricVal: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  kalcerBadgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kalcerPhotoThumb: {
    width: 44,
    height: 58,
    borderRadius: 8,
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
