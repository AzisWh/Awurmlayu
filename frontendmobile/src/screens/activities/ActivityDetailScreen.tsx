import React, { useCallback, useLayoutEffect, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { RADIUS } from '../../theme/tokens';
import { FONTS, TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { Button, StateBox } from '../../components/UiPrimitives';
import { PhotoPreviewModal } from '../../components/PhotoPreviewModal';
import { RouteMap } from '../../components/RouteMap';
import { formatDateTime, formatPace, formatStopwatch } from '../../utils/format';
import { formatKalcerStamp, getKalcerVerdictPresentation } from '../../utils/kalcer';
import {
  deleteKalcerPhotosForActivity,
  getSavedKalcerPhotoUri,
} from '../../utils/kalcerPhotoStore';
import { formatTierLabel } from '../../utils/ranked';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'ActivityDetail'>;

export function ActivityDetailScreen({ route, navigation }: Props) {
  const { activityId } = route.params;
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

  // Full-bleed edge-to-edge map under the status bar matching Figma Run Detail
  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      setSavedKalcerPhotoUri(getSavedKalcerPhotoUri(activityId));
    }, [activityId]),
  );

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

  const renderBackButton = () => (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        navigation.goBack();
      }}
      accessibilityRole="button"
      accessibilityLabel="Back to runs"
      style={({ pressed }) => [
        styles.backSquareBtn,
        {
          backgroundColor: colors.bg,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Ionicons name="chevron-back" size={22} color={colors.ink} />
    </Pressable>
  );

  if (detailQuery.isLoading) {
    return (
      <AppBackdrop>
        <SafeAreaView edges={['top']} style={styles.fallbackTopBar}>
          {renderBackButton()}
        </SafeAreaView>
        <View style={styles.statePad}>
          <StateBox
            kind="loading"
            title="Loading run detail"
            description="Fetching saved GPS route points and metrics."
          />
        </View>
      </AppBackdrop>
    );
  }

  const activity = detailQuery.data;
  if (detailQuery.error || !activity) {
    return (
      <AppBackdrop>
        <SafeAreaView edges={['top']} style={styles.fallbackTopBar}>
          {renderBackButton()}
        </SafeAreaView>
        <View style={styles.statePad}>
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
        </View>
      </AppBackdrop>
    );
  }

  const points = activity.route_points ?? [];
  const paceShort = formatPace(activity.average_pace_sec_per_km).replace(' /km', '');
  const movingTimeFormatted = formatStopwatch(activity.moving_time_seconds);
  const hasElevation =
    activity.elevation_gain_meters !== null && activity.elevation_gain_meters !== undefined;
  const elevValue = hasElevation
    ? `+${activity.elevation_gain_meters}`
    : `${activity.route_points_count}`;
  const elevLabel = hasElevation ? 'm elev' : 'gps pts';

  return (
    <AppBackdrop>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Full-Bleed Edge-to-Edge Hero Map (300px) with Figma Map Tools Bar */}
        {points.length > 0 ? (
          <View style={styles.mapHero}>
            <RouteMap points={points} edgeToEdge bottomPadding={20} />

            <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.mapToolsOverlay}>
              <View style={styles.mapToolsRow} pointerEvents="box-none">
                {renderBackButton()}

                {points.length >= 2 ? (
                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      navigation.navigate('RouteFlyover', { activity });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Play full-screen run animation"
                    style={({ pressed }) => [
                      styles.flyoverPillBtn,
                      {
                        backgroundColor: colors.bg,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <Ionicons name="play" size={14} color={colors.accent} />
                    <Text style={[TYPE.labelSmall, { color: colors.ink }]}>
                      Run animation
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </SafeAreaView>
          </View>
        ) : (
          <SafeAreaView edges={['top']} style={styles.noMapHeader}>
            {renderBackButton()}
            <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
              Manual activity · no GPS map
            </Text>
          </SafeAreaView>
        )}

        {/* 2. Figma Detail Content Stack (padding 16, gap 12) */}
        <View style={styles.detailStack}>
          {/* Title + Source Tag + Timestamp */}
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Text numberOfLines={2} style={[styles.runTitle, { color: colors.ink }]}>
                {activity.title}
              </Text>
              <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
                {activity.source.toUpperCase()}
              </Text>
            </View>
            <Text style={[TYPE.body, { color: colors.inkMuted }]}>
              {formatDateTime(activity.starts_at, activity.timezone)}
            </Text>

            {activity.run_mode === 'ranked' ? (
              <Text style={[TYPE.captionStrong, { color: colors.accentText, marginTop: 2 }]}>
                {activity.ranked_completed
                  ? `Ranked · ${formatTierLabel(activity.ranked_tier)} · +${activity.xp_earned ?? 0} XP`
                  : `Ranked · ${formatTierLabel(activity.ranked_tier)} · Unranked`}
                {activity.recommended_route_name
                  ? ` · ${activity.recommended_route_name}`
                  : ''}
              </Text>
            ) : null}

            {activity.notes ? (
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted, marginTop: 4 }]}>
                {activity.notes}
              </Text>
            ) : null}
          </View>

          {/* 3. Flat 2x2 Stats Grid (1px top & bottom hairlines, zero card box) */}
          <View style={[styles.statsSection, { borderColor: colors.border }]}>
            <View style={styles.statsRow}>
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.ink }]}>
                  {activity.distance_km.toFixed(2)}
                </Text>
                <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>km</Text>
              </View>

              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.ink }]}>{paceShort}</Text>
                <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
                  average pace per km
                </Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.ink }]}>
                  {movingTimeFormatted}
                </Text>
                <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
                  moving time
                </Text>
              </View>

              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.ink }]}>{elevValue}</Text>
                <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
                  {elevLabel}
                </Text>
              </View>
            </View>
          </View>

          {/* 4. Count this run in (Figma Full-Width Segmented Control) */}
          {memberships.length > 0 ? (
            <View style={styles.clubSection}>
              <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>Count this run in</Text>

              {memberships.length === 1 ? (
                <View style={[styles.segmentedTrack, { backgroundColor: colors.surface }]}>
                  <Pressable
                    disabled={busy}
                    onPress={() => void handleLink(null)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activity.community_id === null }}
                    style={[
                      styles.segmentItem,
                      activity.community_id === null && {
                        backgroundColor: colors.inverseBg,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPE.labelSmall,
                        {
                          color:
                            activity.community_id === null
                              ? colors.onInverseText
                              : colors.inkMuted,
                        },
                      ]}
                    >
                      Personal only
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={busy}
                    onPress={() => void handleLink(memberships[0].community_id)}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: activity.community_id === memberships[0].community_id,
                    }}
                    style={[
                      styles.segmentItem,
                      activity.community_id === memberships[0].community_id && {
                        backgroundColor: colors.inverseBg,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPE.labelSmall,
                        {
                          color:
                            activity.community_id === memberships[0].community_id
                              ? colors.onInverseText
                              : colors.inkMuted,
                        },
                      ]}
                    >
                      {memberships[0].community_name}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.multiClubWrap}>
                  <Pressable
                    disabled={busy}
                    onPress={() => void handleLink(null)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activity.community_id === null }}
                    style={[
                      styles.multiClubPill,
                      {
                        backgroundColor:
                          activity.community_id === null
                            ? colors.inverseBg
                            : colors.surface,
                        borderColor:
                          activity.community_id === null ? colors.inverseBg : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        TYPE.labelSmall,
                        {
                          color:
                            activity.community_id === null
                              ? colors.onInverseText
                              : colors.inkMuted,
                        },
                      ]}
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
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.multiClubPill,
                          {
                            backgroundColor: active ? colors.inverseBg : colors.surface,
                            borderColor: active ? colors.inverseBg : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPE.labelSmall,
                            { color: active ? colors.onInverseText : colors.inkMuted },
                          ]}
                        >
                          {m.community_name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ) : null}

          {/* 5. Kalcer or No Section (PlayOn Editorial Surface) */}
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
              style={({ pressed }) => [
                styles.kalcerCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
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
                <View style={[styles.kalcerIconSquare, { backgroundColor: colors.accent }]}>
                  <Ionicons
                    name={getKalcerVerdictPresentation(activity.kalcer.verdict).icon}
                    size={20}
                    color={colors.accentFg}
                  />
                </View>
              )}

              <View style={styles.kalcerTextCol}>
                <View style={styles.kalcerTopLine}>
                  <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>
                    Kalcer check
                  </Text>
                  <Text style={[TYPE.headingItem, { color: colors.ink }]}>
                    {formatKalcerStamp(activity.kalcer)}
                  </Text>
                </View>
                <Text numberOfLines={2} style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                  {activity.kalcer.roast_comment}
                </Text>
              </View>

              <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                navigation.navigate('KalcerCamera', { activity });
              }}
              accessibilityRole="button"
              accessibilityLabel="Run Kalcer Check on your outfit"
              style={({ pressed }) => [
                styles.kalcerCtaRow,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.84 : 1,
                },
              ]}
            >
              <View style={styles.kalcerCtaLeft}>
                <View style={[styles.kalcerCtaIcon, { backgroundColor: colors.quietBg }]}>
                  <Ionicons name="camera-outline" size={18} color={colors.ink} />
                </View>
                <View>
                  <Text style={[TYPE.labelRow, { color: colors.ink }]}>Kalcer or No</Text>
                  <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>
                    Scan your running outfit fit
                  </Text>
                </View>
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.ink} />
            </Pressable>
          )}

          {/* 6. Primary CTA: Share run card (Figma #FF5A1F + right arrow + #181715 ink) */}
          <Button
            label="Share run card"
            variant="primary"
            arrow
            haptic="medium"
            onPress={() =>
              navigation.navigate('ShareActivity', {
                activity,
                initialPhotoUri: savedKalcerPhotoUri,
                initialShowKalcerStamp: Boolean(activity.kalcer),
              })
            }
          />

          {/* 7. Destructive Text Link: Delete activity (exact Figma left-aligned text link) */}
          <Pressable
            disabled={deleteMutation.isPending}
            onPress={confirmDelete}
            accessibilityRole="button"
            accessibilityLabel="Delete activity"
            style={({ pressed }) => [
              styles.deleteLinkBtn,
              { opacity: deleteMutation.isPending ? 0.5 : pressed ? 0.72 : 1 },
            ]}
          >
            <Text style={[TYPE.labelRow, { color: colors.danger }]}>
              {deleteMutation.isPending ? 'Deleting activity...' : 'Delete activity'}
            </Text>
          </Pressable>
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
  container: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 40,
  },
  fallbackTopBar: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  statePad: {
    padding: 16,
  },
  mapHero: {
    height: 300,
    width: '100%',
    position: 'relative',
  },
  mapToolsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  mapToolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  backSquareBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flyoverPillBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noMapHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  detailStack: {
    padding: 16,
    gap: 12,
  },
  titleBlock: {
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  runTitle: {
    flex: 1,
    fontFamily: FONTS.displayBlack,
    fontSize: 34,
    lineHeight: 35,
    paddingRight: 2,
  },
  statsSection: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 12,
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCell: {
    flex: 1,
  },
  statValue: {
    fontFamily: FONTS.displayBlack,
    fontSize: 34,
    lineHeight: 35,
    fontVariant: ['tabular-nums'],
    paddingRight: 2,
  },
  clubSection: {
    gap: 8,
  },
  segmentedTrack: {
    height: 48,
    borderRadius: RADIUS.md,
    padding: 2,
    flexDirection: 'row',
  },
  segmentItem: {
    flex: 1,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  multiClubWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  multiClubPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kalcerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  kalcerPhotoThumb: {
    width: 48,
    height: 62,
    borderRadius: RADIUS.sm,
  },
  kalcerIconSquare: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kalcerTextCol: {
    flex: 1,
    gap: 3,
  },
  kalcerTopLine: {
    gap: 1,
  },
  kalcerCtaRow: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  kalcerCtaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  kalcerCtaIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteLinkBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: 12,
  },
});
