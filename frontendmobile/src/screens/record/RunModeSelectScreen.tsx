import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRankedProfile } from '../../hooks/useRanked';
import { useRunRecorderStore } from '../../stores/useRunRecorderStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card } from '../../components/UiPrimitives';
import { formatDistanceKm, formatStopwatch } from '../../utils/format';
import { formatTierLabel, RANKED_TIERS } from '../../utils/ranked';
import type { RecordStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RecordStackParamList, 'RunModeSelect'>;

export function RunModeSelectScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const recorderStatus = useRunRecorderStore((s) => s.status);
  const distanceMeters = useRunRecorderStore((s) => s.distanceMeters);
  const movingSeconds = useRunRecorderStore((s) => s.movingSeconds);
  const runMode = useRunRecorderStore((s) => s.runMode);
  const rankedTier = useRunRecorderStore((s) => s.rankedTier);
  const configureSession = useRunRecorderStore((s) => s.configureSession);

  const profileQuery = useRankedProfile();
  const profile = profileQuery.data;

  const isRunActive = recorderStatus !== 'idle';

  const handleStartClassic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    configureSession({
      runMode: 'classic',
      rankedTier: null,
      activeRoute: null,
    });
    navigation.navigate('RecordRun');
  };

  const handleOpenRanked = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    navigation.navigate('RankedHub');
  };

  return (
    <AppBackdrop>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={{ gap: 4 }}>
            <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>START RUNNING</Text>
            <Text style={[styles.heading, { color: colors.ink }]}>Choose your mode</Text>
            <Text style={[styles.subtitle, { color: colors.inkMuted }]}>
              Go for a free Classic run or climb the 4-tier Ranked ladder for XP and badges.
            </Text>
          </View>

          {isRunActive ? (
            <GlassSurface style={styles.activeBanner} contentStyle={styles.activeBannerInner}>
              <View style={styles.rowBetween}>
                <Badge
                  label={recorderStatus === 'recording' ? 'LIVE RUN ACTIVE' : 'RUN PAUSED'}
                  tone="accent"
                />
                <Text style={[styles.activeStats, { color: colors.ink }]}>
                  {formatDistanceKm(distanceMeters)} · {formatStopwatch(movingSeconds)}
                </Text>
              </View>
              <Text style={[styles.activeModeSub, { color: colors.inkMuted }]}>
                Mode: {runMode === 'ranked' ? `Ranked (${formatTierLabel(rankedTier)})` : 'Classic'}
              </Text>
              <Button
                label="Return to live tracker"
                icon="navigate"
                variant="primary"
                onPress={() => navigation.navigate('RecordRun')}
              />
            </GlassSurface>
          ) : null}

          {/* Mode 1: Classic */}
          <Pressable
            onPress={handleStartClassic}
            disabled={isRunActive}
            style={({ pressed }) => ({ opacity: isRunActive ? 0.55 : pressed ? 0.9 : 1 })}
          >
            <GlassSurface style={styles.modeCard} contentStyle={styles.modeInner}>
              <View style={styles.rowBetween}>
                <View style={[styles.iconBadge, { backgroundColor: colors.voltSoft }]}>
                  <Ionicons name="walk-outline" size={24} color={colors.voltSoftInk} />
                </View>
                <Badge label="FREE RUN" tone="volt" />
              </View>

              <View style={{ gap: 4 }}>
                <Text style={[styles.modeTitle, { color: colors.ink }]}>Classic Run</Text>
                <Text style={[styles.modeDesc, { color: colors.inkMuted }]}>
                  No tier rules or distance targets. Track GPS route, pace, time, and elevation
                  freely and save straight to your activity log.
                </Text>
              </View>

              <View style={[styles.modeFooter, { borderTopColor: colors.glassBorder }]}>
                <Text style={[styles.ctaText, { color: colors.voltSoftInk }]}>
                  Open GPS tracker
                </Text>
                <Ionicons name="arrow-forward" size={18} color={colors.voltSoftInk} />
              </View>
            </GlassSurface>
          </Pressable>

          {/* Mode 2: Ranked */}
          <Pressable
            onPress={handleOpenRanked}
            disabled={isRunActive}
            style={({ pressed }) => ({ opacity: isRunActive ? 0.55 : pressed ? 0.9 : 1 })}
          >
            <GlassSurface style={styles.modeCard} contentStyle={styles.modeInner}>
              <View style={styles.rowBetween}>
                <View style={[styles.iconBadge, { backgroundColor: colors.accentSoft }]}>
                  <Ionicons name="trophy-outline" size={24} color={colors.accentSoftInk} />
                </View>
                <Badge
                  label={
                    profile
                      ? `LVL ${profile.current_level} · ${profile.athlete_title.toUpperCase()}`
                      : '4 TIERS · XP'
                  }
                  tone="accent"
                />
              </View>

              <View style={{ gap: 4 }}>
                <Text style={[styles.modeTitle, { color: colors.ink }]}>Ranked Mode</Text>
                <Text style={[styles.modeDesc, { color: colors.inkMuted }]}>
                  Run curated Semarang road tracks with a live map guide or hit KM targets on your
                  own route to earn XP, level up, and unlock Pace Willi.
                </Text>
              </View>

              {/* Compact 4-Tier Preview Strip */}
              <View style={styles.tierChipsRow}>
                {RANKED_TIERS.map((t) => {
                  const isBossLocked = t.id === 'pace_willi' && !profile?.pace_willi_unlocked;
                  return (
                    <View
                      key={t.id}
                      style={[
                        styles.tierMiniPill,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={[styles.tierDot, { backgroundColor: t.accentColor }]} />
                      <Text style={[styles.tierMiniText, { color: colors.ink }]}>
                        {t.shortLabel}
                      </Text>
                      {isBossLocked ? (
                        <Ionicons name="lock-closed" size={10} color={colors.inkMuted} />
                      ) : null}
                    </View>
                  );
                })}
              </View>

              {profile ? (
                <View style={styles.xpBarWrap}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.xpMeta, { color: colors.inkMuted }]}>
                      {profile.total_xp} XP · {profile.completed_curated_routes_count}/
                      {profile.total_curated_routes_count} Semarang routes
                    </Text>
                    <Text style={[styles.xpMeta, { color: colors.accentSoftInk }]}>
                      {profile.xp_needed_for_next_level} XP to Lv {profile.current_level + 1}
                    </Text>
                  </View>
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
                </View>
              ) : null}

              <View style={[styles.modeFooter, { borderTopColor: colors.glassBorder }]}>
                <Text style={[styles.ctaText, { color: colors.accentSoftInk }]}>
                  Explore Ranked tiers & routes
                </Text>
                <Ionicons name="arrow-forward" size={18} color={colors.accentSoftInk} />
              </View>
            </GlassSurface>
          </Pressable>

          <Card style={{ gap: 6 }}>
            <Text style={[styles.tipEyebrow, { color: colors.inkMuted }]}>FAIR PLAY</Text>
            <Text style={[styles.tipBody, { color: colors.inkMuted }]}>
              Only live GPS runs and imported GPX tracks count toward Ranked XP. Classic and manual
              runs always save cleanly to your history and club leaderboards.
            </Text>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 118,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heading: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  activeBanner: {
    borderRadius: 22,
  },
  activeBannerInner: {
    padding: 16,
    gap: 10,
  },
  activeStats: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  activeModeSub: {
    fontSize: 13,
    fontWeight: '600',
  },
  modeCard: {
    borderRadius: 24,
  },
  modeInner: {
    padding: 18,
    gap: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  modeDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  tierChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tierMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  tierDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  tierMiniText: {
    fontSize: 11,
    fontWeight: '800',
  },
  xpBarWrap: {
    gap: 6,
  },
  xpMeta: {
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  xpTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    borderRadius: 999,
  },
  modeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  ctaText: {
    fontSize: 15,
    fontWeight: '800',
  },
  tipEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  tipBody: {
    fontSize: 13,
    lineHeight: 19,
  },
});
