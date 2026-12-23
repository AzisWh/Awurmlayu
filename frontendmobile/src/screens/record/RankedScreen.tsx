import React, { useMemo, useState } from 'react';
import {
  Alert,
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
import { useRankedProfile, useRankedRoutes } from '../../hooks/useRanked';
import { useRunRecorderStore } from '../../stores/useRunRecorderStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import { RouteSvgPath } from '../../components/RouteSvgPath';
import type { RankedTier } from '../../types/api';
import { formatPace } from '../../utils/format';
import { getTierMeta, RANKED_TIERS } from '../../utils/ranked';
import type { RecordStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RecordStackParamList, 'RankedHub'>;
type PlayStyle = 'curated' | 'own';

export function RankedScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const configureSession = useRunRecorderStore((s) => s.configureSession);

  const [selectedTier, setSelectedTier] = useState<RankedTier>('beginner');
  const [playStyle, setPlayStyle] = useState<PlayStyle>('curated');

  const profileQuery = useRankedProfile();
  const routesQuery = useRankedRoutes();

  const profile = profileQuery.data;
  const allRoutes = routesQuery.data ?? [];
  const tierMeta = getTierMeta(selectedTier);

  const tierRoutes = useMemo(
    () => allRoutes.filter((r) => r.tier === selectedTier),
    [allRoutes, selectedTier],
  );

  const isTierLocked = selectedTier === 'pace_willi' && !profile?.pace_willi_unlocked;

  const refreshing = profileQuery.isRefetching || routesQuery.isRefetching;
  const handleRefresh = () => {
    void Promise.all([profileQuery.refetch(), routesQuery.refetch()]);
  };

  const handleStartOwnRoute = () => {
    if (isTierLocked) {
      Alert.alert(
        'Pace Willi Locked',
        profile?.pace_willi_unlock_requirement ||
          'Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) to unlock Pace Willi.',
      );
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    configureSession({
      runMode: 'ranked',
      rankedTier: selectedTier,
      activeRoute: null,
    });
    navigation.navigate('RecordRun');
  };

  return (
    <AppBackdrop>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.accent}
          />
        }
      >
        {/* Athlete Level & XP Header */}
        <GlassSurface style={styles.rankGlass} contentStyle={styles.rankInner}>
          <View style={styles.rowBetween}>
            <View style={{ gap: 2 }}>
              <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>
                ATHLETE RANKING
              </Text>
              <Text style={[styles.levelHeadline, { color: colors.ink }]}>
                {profile
                  ? `LVL ${profile.current_level} · ${profile.athlete_title}`
                  : 'Loading rank...'}
              </Text>
            </View>
            <Badge
              label={`${profile?.total_xp ?? 0} XP`}
              tone="accent"
            />
          </View>

          {profile ? (
            <>
              <View style={[styles.xpTrack, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.xpFill,
                    {
                      width: `${Math.min(100, Math.max(4, profile.level_progress_percent))}%`,
                      backgroundColor: colors.accent,
                    },
                  ]}
                />
              </View>
              <View style={styles.rowBetween}>
                <Text style={[styles.metaSmall, { color: colors.inkMuted }]}>
                  {profile.completed_ranked_runs} ranked runs · {profile.badges.length} badges
                </Text>
                <Text style={[styles.metaSmall, { color: colors.inkMuted }]}>
                  {profile.xp_needed_for_next_level} XP to Lv {profile.current_level + 1}
                </Text>
              </View>
            </>
          ) : null}
        </GlassSurface>

        {/* 4 Difficulty Tier Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tierRow}
        >
          {RANKED_TIERS.map((tier) => {
            const active = selectedTier === tier.id;
            const locked = tier.id === 'pace_willi' && !profile?.pace_willi_unlocked;
            return (
              <Pressable
                key={tier.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSelectedTier(tier.id);
                }}
                style={[
                  styles.tierPill,
                  {
                    backgroundColor: active ? tier.accentColor : colors.surface,
                    borderColor: active ? tier.accentColor : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={locked ? 'lock-closed' : tier.icon}
                  size={15}
                  color={active ? '#FFFFFF' : colors.ink}
                />
                <Text
                  style={[
                    styles.tierPillLabel,
                    { color: active ? '#FFFFFF' : colors.ink },
                  ]}
                >
                  {tier.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Tier Info Banner */}
        <Card style={{ gap: 8 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.tierTitle, { color: colors.ink }]}>
              {tierMeta.label} Tier
            </Text>
            <Badge
              label={isTierLocked ? 'LOCKED BOSS' : `UP TO +${tierMeta.curatedBaseXp} BASE XP`}
              tone={isTierLocked ? 'danger' : tierMeta.badgeTone}
            />
          </View>
          <Text style={[styles.tierTagline, { color: colors.inkMuted }]}>
            {tierMeta.tagline}
          </Text>
          {isTierLocked ? (
            <View style={[styles.lockBox, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="lock-closed" size={16} color={colors.danger} />
              <Text style={[styles.lockText, { color: colors.danger }]}>
                {profile?.pace_willi_unlock_requirement ||
                  'Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) to unlock Pace Willi.'}
              </Text>
            </View>
          ) : null}
        </Card>

        {/* Play Style Switch: Curated Routes vs Own Route (KM) */}
        <View style={styles.playSwitchRow}>
          {(
            [
              { id: 'curated', label: 'Semarang Routes', icon: 'map-outline' },
              { id: 'own', label: 'Own Route (KM)', icon: 'locate-outline' },
            ] as const
          ).map((opt) => {
            const active = playStyle === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setPlayStyle(opt.id);
                }}
                style={[
                  styles.playSwitchBtn,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={opt.icon}
                  size={16}
                  color={active ? colors.accentFg : colors.inkMuted}
                />
                <Text
                  style={[
                    styles.playSwitchText,
                    { color: active ? colors.accentFg : colors.ink },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Content: Curated Routes List OR Own Route Challenge Card */}
        {playStyle === 'curated' ? (
          routesQuery.isLoading ? (
            <Card>
              <StateBox
                kind="loading"
                title="Loading Semarang tracks"
                description="Fetching curated road-snapped routes and your completion status."
              />
            </Card>
          ) : routesQuery.error ? (
            <Card>
              <StateBox
                kind="error"
                title="Could not load routes"
                description={
                  routesQuery.error instanceof ApiError
                    ? routesQuery.error.firstError()
                    : routesQuery.error.message || 'Check your backend server connection.'
                }
                actionLabel="Retry"
                onAction={() => void routesQuery.refetch()}
              />
            </Card>
          ) : (
            <View style={{ gap: 12 }}>
              {tierRoutes.map((route) => (
                <Pressable
                  key={route.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    navigation.navigate('RoutePreview', {
                      routeId: route.id,
                      routeName: route.name,
                    });
                  }}
                  style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
                >
                  <Card style={styles.routeCard}>
                    <View style={styles.routeTop}>
                      {/* Lightweight SVG Route Silhouette */}
                      <View
                        style={[
                          styles.svgBox,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <RouteSvgPath
                          points={route.thumbnail_points}
                          width={86}
                          height={86}
                          strokeColor={tierMeta.accentColor}
                          strokeWidth={3}
                          padding={10}
                          showEndpoints
                        />
                      </View>

                      <View style={{ flex: 1, gap: 6 }}>
                        <View style={styles.rowBetween}>
                          <Text
                            numberOfLines={2}
                            style={[styles.routeName, { color: colors.ink, flex: 1 }]}
                          >
                            {route.name}
                          </Text>
                          {route.is_completed ? (
                            <Badge label="CLEARED" tone="volt" />
                          ) : route.is_locked ? (
                            <Badge label="LOCKED" tone="danger" />
                          ) : (
                            <Badge label={`+${route.xp_reward} XP`} tone={tierMeta.badgeTone} />
                          )}
                        </View>

                        <View style={styles.locRow}>
                          <Ionicons name="location-outline" size={13} color={colors.inkMuted} />
                          <Text
                            numberOfLines={1}
                            style={[styles.locText, { color: colors.inkMuted }]}
                          >
                            {route.start_location_name}
                          </Text>
                        </View>

                        <View style={styles.routeMetricsRow}>
                          <Text style={[styles.routeMetric, { color: colors.ink }]}>
                            {route.distance_km.toFixed(1)} km
                          </Text>
                          <Text style={[styles.metricSep, { color: colors.inkMuted }]}>·</Text>
                          <Text style={[styles.routeMetric, { color: colors.ink }]}>
                            +{route.estimated_elevation_meters}m elev
                          </Text>
                          {route.target_pace_sec_per_km ? (
                            <>
                              <Text style={[styles.metricSep, { color: colors.inkMuted }]}>·</Text>
                              <Text style={[styles.routeMetric, { color: tierMeta.accentColor }]}>
                                {formatPace(route.target_pace_sec_per_km)}
                              </Text>
                            </>
                          ) : null}
                        </View>
                      </View>
                    </View>

                    <View style={[styles.routeFooter, { borderTopColor: colors.border }]}>
                      <Text style={[styles.routeHint, { color: colors.inkMuted }]}>
                        {route.is_completed
                          ? 'Tap to view map track & replay'
                          : 'First clear awards +50% bonus XP'}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.inkMuted} />
                    </View>
                  </Card>
                </Pressable>
              ))}
            </View>
          )
        ) : (
          <GlassSurface style={styles.ownCard} contentStyle={styles.ownInner}>
            <View style={styles.rowBetween}>
              <Text style={[styles.ownHeading, { color: colors.ink }]}>
                Run Anywhere ({tierMeta.label})
              </Text>
              <Badge
                label={`+${tierMeta.ownBaseXp} BASE XP`}
                tone={tierMeta.badgeTone}
              />
            </View>

            <Text style={[styles.ownDesc, { color: colors.inkMuted }]}>
              Not near Semarang? Record your own neighborhood GPS route and clear the{' '}
              {tierMeta.label} target to earn full Ranked XP and badges.
            </Text>

            <View style={[styles.ruleBox, { backgroundColor: colors.surfaceMuted }]}>
              <View style={styles.ruleRow}>
                <Ionicons name="flag-outline" size={16} color={tierMeta.accentColor} />
                <Text style={[styles.ruleText, { color: colors.ink }]}>
                  Target: {tierMeta.ownRouteRequirement}
                </Text>
              </View>
              <View style={styles.ruleRow}>
                <Ionicons name="sparkles-outline" size={16} color={colors.accentSoftInk} />
                <Text style={[styles.ruleText, { color: colors.inkMuted }]}>
                  Bonus XP: +10 XP per km and +1 XP per 5m elevation gain (cap +300 XP).
                </Text>
              </View>
              <View style={styles.ruleRow}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.voltSoftInk} />
                <Text style={[styles.ruleText, { color: colors.inkMuted }]}>
                  GPS only. Runs below target still save safely to your history.
                </Text>
              </View>
            </View>

            <Button
              label={
                isTierLocked
                  ? 'Unlock Pace Willi first'
                  : `Start ${tierMeta.label} Own Route (>= ${tierMeta.ownRouteTargetKm} km)`
              }
              icon={isTierLocked ? 'lock-closed' : 'play'}
              variant={isTierLocked ? 'secondary' : 'primary'}
              onPress={handleStartOwnRoute}
            />
          </GlassSurface>
        )}
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 118,
  },
  rankGlass: {
    borderRadius: 22,
  },
  rankInner: {
    padding: 16,
    gap: 10,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  levelHeadline: {
    fontSize: 21,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  xpTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 999,
  },
  metaSmall: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tierRow: {
    gap: 8,
    paddingVertical: 2,
  },
  tierPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tierPillLabel: {
    fontSize: 13,
    fontWeight: '800',
  },
  tierTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  tierTagline: {
    fontSize: 13,
    lineHeight: 19,
  },
  lockBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  lockText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  playSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  playSwitchBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  playSwitchText: {
    fontSize: 13,
    fontWeight: '800',
  },
  routeCard: {
    gap: 12,
  },
  routeTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  svgBox: {
    width: 88,
    height: 88,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  routeName: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  routeMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  routeMetric: {
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricSep: {
    fontSize: 13,
    fontWeight: '700',
  },
  routeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  routeHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  ownCard: {
    borderRadius: 24,
  },
  ownInner: {
    padding: 18,
    gap: 14,
  },
  ownHeading: {
    fontSize: 20,
    fontWeight: '900',
  },
  ownDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  ruleBox: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  ruleText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
