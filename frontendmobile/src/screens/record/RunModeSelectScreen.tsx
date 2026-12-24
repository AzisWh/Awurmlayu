import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useRankedProfile } from '../../hooks/useRanked';
import { useRunRecorderStore } from '../../stores/useRunRecorderStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import {
  AccentHeroCard,
  SlantedProgressBar,
  TierBars,
} from '../../components/PlayOnPrimitives';
import { Button, Card } from '../../components/UiPrimitives';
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
          <View style={{ gap: 6 }}>
            <Text style={[TYPE.headingPage, { color: colors.ink }]}>Choose your mode</Text>
            <Text style={[TYPE.body, { color: colors.inkMuted }]}>
              Run free, or climb four Ranked tiers for XP and badges.
            </Text>
          </View>

          {isRunActive ? (
            <AccentHeroCard>
              <View style={styles.rowBetween}>
                <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
                  {recorderStatus === 'recording' ? 'Live run active' : 'Run paused'}
                </Text>
                <Text
                  style={[
                    TYPE.labelSmall,
                    { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                  ]}
                >
                  {formatDistanceKm(distanceMeters)} · {formatStopwatch(movingSeconds)}
                </Text>
              </View>
              <Text style={[TYPE.body, { color: colors.accentFg, opacity: 0.9 }]}>
                Mode: {runMode === 'ranked' ? `Ranked (${formatTierLabel(rankedTier)})` : 'Classic'}
              </Text>
              <Button
                label="Return to live tracker"
                arrow
                variant="onAccent"
                onPress={() => navigation.navigate('RecordRun')}
              />
            </AccentHeroCard>
          ) : null}

          {/* Mode 1: Classic Run */}
          <Card style={{ gap: 12, opacity: isRunActive ? 0.55 : 1 }}>
            <View style={styles.rowBetween}>
              <Text style={[TYPE.headingSection, { color: colors.ink }]}>Classic run</Text>
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>Free run</Text>
            </View>
            <Text style={[TYPE.body, { color: colors.inkMuted }]}>
              No tiers, no distance targets. Track route, pace, time and elevation, then save it to
              your log.
            </Text>
            <Button
              label="Open GPS tracker"
              arrow
              variant="inverse"
              disabled={isRunActive}
              onPress={handleStartClassic}
            />
          </Card>

          {/* Mode 2: Ranked */}
          <AccentHeroCard style={{ opacity: isRunActive ? 0.55 : 1 }}>
            <View style={{ gap: 6 }}>
              <Text style={[TYPE.headingSection, { color: colors.accentFg }]}>Ranked</Text>
              <Text style={[TYPE.body, { color: colors.accentFg, opacity: 0.92 }]}>
                Run set routes on Semarang roads, or hit a distance on your own route.
              </Text>
            </View>

            {/* 4-tier slanted bars preview */}
            <View style={styles.tierPreviewRow}>
              {RANKED_TIERS.map((tier, idx) => {
                const isBossLocked = tier.id === 'pace_willi' && !profile?.pace_willi_unlocked;
                return (
                  <View key={tier.id} style={styles.tierPreviewCol}>
                    <View style={styles.tierPreviewBars}>
                      <TierBars level={(idx + 1) as 1 | 2 | 3 | 4} tone="onAccent" />
                      {isBossLocked ? (
                        <Ionicons name="lock-closed" size={11} color={colors.accentFg} />
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[TYPE.labelSmall, { color: colors.accentFg, fontSize: 15 }]}
                    >
                      {tier.shortLabel}
                    </Text>
                  </View>
                );
              })}
            </View>

            {/* 28-segment XP progress bar */}
            <View style={{ gap: 6 }}>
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
                    ? `Level ${profile.current_level} ${profile.athlete_title}, ${profile.completed_curated_routes_count}/${profile.total_curated_routes_count} routes`
                    : 'Level 1 Rookie, 0/10 routes'}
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
            </View>

            <Button
              label="See tiers and routes"
              arrow
              variant="onAccent"
              disabled={isRunActive}
              onPress={handleOpenRanked}
            />
          </AccentHeroCard>

          {/* Fair play footnote */}
          <View style={{ gap: 4, paddingTop: 2 }}>
            <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>Fair play</Text>
            <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
              Only live GPS runs and imported GPX tracks earn Ranked XP. Classic and manual runs
              still count in your history and club leaderboards.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
    paddingBottom: 120,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tierPreviewRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tierPreviewCol: {
    flex: 1,
    gap: 5,
  },
  tierPreviewBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
