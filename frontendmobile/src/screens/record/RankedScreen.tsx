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
import { RADIUS } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import {
  AccentHeroCard,
  RuleRow,
  SlantedProgressBar,
  TierBars,
  UnderlineTabs,
} from '../../components/PlayOnPrimitives';
import { Badge, Button, StateBox } from '../../components/UiPrimitives';
import { RouteSvgPath } from '../../components/RouteSvgPath';
import type { RankedTier } from '../../types/api';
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
          'Finish 1 Hard Ranked run, or reach Level 5 (1,200 XP) to unlock Pace Willi.',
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
        {/* Athlete Level Hero Card */}
        <AccentHeroCard>
          <View style={{ gap: 2 }}>
            <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
              {profile ? `Level ${profile.current_level}` : 'Level 1'}
            </Text>
            <Text style={[TYPE.headingHero, { color: colors.accentFg }]}>
              {profile ? profile.athlete_title : 'Rookie'}
            </Text>
          </View>

          <SlantedProgressBar
            progress={(profile?.level_progress_percent ?? 0) / 100}
            segments={28}
            variant="onAccent"
            height={7}
          />

          <View style={styles.rowBetween}>
            <Text
              style={[
                TYPE.captionUnit,
                { color: colors.accentFg, fontVariant: ['tabular-nums'] },
              ]}
            >
              {profile
                ? `${profile.completed_ranked_runs} ranked runs, ${profile.badges.length} badges`
                : '0 ranked runs, 0 badges'}
            </Text>
            <Text
              style={[
                TYPE.captionUnit,
                { color: colors.accentFg, fontVariant: ['tabular-nums'] },
              ]}
            >
              {profile
                ? `${profile.xp_needed_for_next_level} XP to level ${profile.current_level + 1}`
                : '150 XP to level 2'}
            </Text>
          </View>
        </AccentHeroCard>

        {/* 4-Column Tier Tab Grid */}
        <View style={styles.tierGrid}>
          {RANKED_TIERS.map((tier, idx) => {
            const active = selectedTier === tier.id;
            const locked = tier.id === 'pace_willi' && !profile?.pace_willi_unlocked;
            return (
              <Pressable
                key={tier.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSelectedTier(tier.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[
                  styles.tierTab,
                  {
                    backgroundColor: active ? colors.inverseBg : colors.surface,
                    borderColor: active ? colors.inverseBg : colors.border,
                  },
                ]}
              >
                <View style={styles.tierTabTop}>
                  <TierBars
                    level={(idx + 1) as 1 | 2 | 3 | 4}
                    tone={active ? 'onInverse' : 'default'}
                  />
                  {locked ? (
                    <Ionicons
                      name="lock-closed"
                      size={11}
                      color={active ? colors.onInverseText : colors.inkMuted}
                    />
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    TYPE.labelSmall,
                    {
                      color: active ? colors.onInverseText : colors.ink,
                      fontSize: 15,
                    },
                  ]}
                >
                  {tier.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Tier Summary Header */}
        <View style={styles.tierSummaryRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[TYPE.headingSection, { color: colors.ink }]}>
              {tierMeta.label} tier
            </Text>
            <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
              {tierMeta.tagline}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text
              style={[
                TYPE.headingItem,
                { color: colors.ink, fontVariant: ['tabular-nums'] },
              ]}
            >
              +{tierMeta.curatedBaseXp}
            </Text>
            <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>max base XP</Text>
          </View>
        </View>

        {isTierLocked ? (
          <View
            style={[
              styles.lockBanner,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="lock-closed" size={16} color={colors.accentText} />
            <Text style={[TYPE.bodySmall, { color: colors.ink, flex: 1 }]}>
              {profile?.pace_willi_unlock_requirement ||
                'Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) to unlock Pace Willi.'}
            </Text>
          </View>
        ) : null}

        {/* Underline Sub-Tabs: Semarang routes | Own route (km) */}
        <UnderlineTabs
          tabs={[
            { key: 'curated', label: 'Semarang routes' },
            { key: 'own', label: 'Own route (km)' },
          ]}
          activeKey={playStyle}
          onSelect={setPlayStyle}
        />

        {/* Content */}
        {playStyle === 'curated' ? (
          routesQuery.isLoading ? (
            <StateBox
              kind="loading"
              title="Loading Semarang routes"
              description="Fetching curated road-snapped tracks and your completion status."
            />
          ) : routesQuery.error ? (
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
          ) : (
            <View style={{ gap: 12 }}>
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                <Text style={{ color: colors.accentText, fontFamily: TYPE.captionStrong.fontFamily }}>
                  +50% XP
                </Text>{' '}
                the first time you clear a route
              </Text>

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
                  style={({ pressed }) => [
                    styles.routeCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <View style={styles.svgSlot}>
                    <RouteSvgPath
                      points={route.thumbnail_points}
                      width={74}
                      height={74}
                      strokeColor={colors.ink}
                      strokeWidth={2.8}
                      padding={8}
                      showEndpoints
                      startDotColor={colors.accent}
                      endDotColor={colors.accent}
                    />
                  </View>

                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ gap: 2 }}>
                      <View style={styles.rowBetween}>
                        <Text
                          numberOfLines={2}
                          style={[TYPE.headingItem, { color: colors.ink, flex: 1 }]}
                        >
                          {route.name}
                        </Text>
                        {route.is_completed ? (
                          <Badge label="Cleared" tone="inverse" />
                        ) : route.is_locked ? (
                          <Ionicons name="lock-closed" size={14} color={colors.inkMuted} />
                        ) : null}
                      </View>
                      <Text numberOfLines={1} style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                        {route.start_location_name}
                      </Text>
                    </View>

                    <View style={styles.routeBottomRow}>
                      <View style={styles.routeStatsInline}>
                        <Text
                          style={[
                            TYPE.labelRow,
                            { color: colors.ink, fontVariant: ['tabular-nums'] },
                          ]}
                        >
                          {route.distance_km.toFixed(1)}{' '}
                          <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>km</Text>
                        </Text>
                        <Text
                          style={[
                            TYPE.labelRow,
                            { color: colors.ink, fontVariant: ['tabular-nums'] },
                          ]}
                        >
                          +{route.estimated_elevation_meters}{' '}
                          <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>m elev</Text>
                        </Text>
                      </View>

                      <Text
                        style={[
                          TYPE.labelRow,
                          { color: colors.accentText, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        +{route.xp_reward}{' '}
                        <Text style={[TYPE.captionUnit, { color: colors.accentText }]}>XP</Text>
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )
        ) : (
          <View style={{ gap: 14 }}>
            <View style={styles.rowBetween}>
              <Text style={[TYPE.headingSection, { color: colors.ink }]}>Run anywhere</Text>
              <Text style={[TYPE.captionStrong, { color: colors.accentText }]}>
                +{tierMeta.ownBaseXp} base XP
              </Text>
            </View>

            <Text style={[TYPE.body, { color: colors.inkMuted }]}>
              Not near Semarang? Record your own neighborhood GPS route and clear the{' '}
              {tierMeta.label} target for full Ranked XP and badges.
            </Text>

            <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
              <RuleRow
                value={`${tierMeta.ownRouteTargetKm.toFixed(1)} km`}
                description="minimum distance recorded via GPS"
              />
              {selectedTier === 'pace_willi' ? (
                <RuleRow
                  value="Boss gate"
                  description="Average pace <= 5:15/km, OR >= 300m elevation gain, OR >= 21.1 km"
                />
              ) : null}
              <RuleRow value="+10 XP" description="for every kilometer covered" />
              <RuleRow
                value="+1 XP"
                description="for every 5 m climbed (capped at +300 XP)"
                isLast
              />
            </View>

            <Button
              label={
                isTierLocked
                  ? 'Unlock Pace Willi first'
                  : `Start run, ${tierMeta.ownRouteTargetKm} km minimum`
              }
              arrow={!isTierLocked}
              variant={isTierLocked ? 'quiet' : 'primary'}
              onPress={handleStartOwnRoute}
            />
          </View>
        )}
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 16,
    paddingBottom: 120,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tierGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  tierTab: {
    flex: 1,
    minHeight: 62,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 6,
  },
  tierTabTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tierSummaryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  lockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  routeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  svgSlot: {
    width: 76,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeBottomRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  routeStatsInline: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 14,
  },
});
