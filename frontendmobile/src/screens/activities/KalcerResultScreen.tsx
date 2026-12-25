import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { FONTS, TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { SlantedProgressBar, TrackArcsSvg } from '../../components/PlayOnPrimitives';
import { PhotoPreviewModal } from '../../components/PhotoPreviewModal';
import { Button } from '../../components/UiPrimitives';
import { formatKalcerStamp, getKalcerVerdictPresentation } from '../../utils/kalcer';
import { getSavedKalcerPhotoUri } from '../../utils/kalcerPhotoStore';
import type { KalcerResultDto, RunningActivityDto } from '../../types/api';

interface KalcerResultScreenProps {
  route: {
    params: {
      activity: RunningActivityDto;
      kalcerResult: KalcerResultDto;
      localPhotoUri?: string | null;
    };
  };
  navigation: {
    goBack: () => void;
    replace: (
      screen: 'KalcerCamera' | 'ShareActivity',
      params:
        | { activity: RunningActivityDto }
        | {
            activity: RunningActivityDto;
            initialPhotoUri?: string | null;
            initialShowKalcerStamp?: boolean;
          },
    ) => void;
    navigate: (
      screen: 'ShareActivity',
      params: {
        activity: RunningActivityDto;
        initialPhotoUri?: string | null;
        initialShowKalcerStamp?: boolean;
      },
    ) => void;
  };
}

export function KalcerResultScreen({ route, navigation }: KalcerResultScreenProps) {
  const { activity, kalcerResult, localPhotoUri = null } = route.params;
  const colors = useThemeStore((s) => s.colors);

  const presentation = getKalcerVerdictPresentation(kalcerResult.verdict);
  const [resolvedPhotoUri, setResolvedPhotoUri] = useState<string | null>(
    () => localPhotoUri ?? getSavedKalcerPhotoUri(activity.id),
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [displayScore, setDisplayScore] = useState(0);
  const [meterProgress, setMeterProgress] = useState(0);
  const scoreAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      const saved = getSavedKalcerPhotoUri(activity.id);
      setResolvedPhotoUri(saved ?? localPhotoUri ?? null);
    }, [activity.id, localPhotoUri]),
  );

  useEffect(() => {
    const target = Math.max(0, Math.min(100, kalcerResult.score));
    scoreAnim.setValue(0);

    const listenerId = scoreAnim.addListener(({ value }) => {
      setDisplayScore(Math.round(value));
      setMeterProgress(value / 100);
    });

    Animated.timing(scoreAnim, {
      toValue: target,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    return () => {
      scoreAnim.removeListener(listenerId);
    };
  }, [kalcerResult.score, scoreAnim]);

  const isAccentHero = presentation.tone === 'accent';
  const isInverseHero = presentation.tone === 'inverse';

  const heroBg = isAccentHero
    ? colors.accent
    : isInverseHero
      ? colors.inverseBg
      : colors.surface;
  const heroFg = isAccentHero
    ? colors.accentFg
    : isInverseHero
      ? colors.onInverseText
      : colors.ink;
  const heroMuted = isAccentHero
    ? 'rgba(24, 23, 21, 0.72)'
    : isInverseHero
      ? colors.inkMuted
      : colors.inkMuted;
  const heroBorder = isAccentHero || isInverseHero ? 'transparent' : colors.border;
  const progressVariant = isAccentHero ? 'onAccent' : 'default';

  const checksUsed = activity.kalcer_check_count ?? 1;
  const canRetake = checksUsed < 3;

  const updatedActivity: RunningActivityDto = {
    ...activity,
    kalcer: kalcerResult,
    kalcer_check_count: checksUsed,
  };

  return (
    <AppBackdrop>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Verdict Hero Banner */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: heroBg,
              borderColor: heroBorder,
              borderWidth: heroBorder === 'transparent' ? 0 : 1,
            },
          ]}
        >
          {isAccentHero ? (
            <TrackArcsSvg color={colors.trackArc} size={170} position="topRight" />
          ) : null}

          <View style={styles.heroHeaderRow}>
            <View
              style={[
                styles.verdictIconBox,
                {
                  backgroundColor: isAccentHero
                    ? colors.onAccentBg
                    : isInverseHero
                      ? colors.accent
                      : colors.quietBg,
                },
              ]}
            >
              <Ionicons
                name={presentation.icon}
                size={22}
                color={
                  isAccentHero
                    ? colors.accent
                    : isInverseHero
                      ? colors.accentFg
                      : colors.ink
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[TYPE.captionStrong, { color: heroMuted }]}>
                {kalcerResult.tier_label || presentation.subtitle}
              </Text>
              <Text style={[TYPE.headingHero, { color: heroFg }]}>
                {presentation.headline}
              </Text>
            </View>
          </View>

          {/* Animated 0-100 Score Meter */}
          <View style={styles.scoreSection}>
            <View style={styles.scoreNumRow}>
              <Text style={[styles.scoreBig, { color: heroFg }]}>{displayScore}</Text>
              <Text style={[TYPE.headingCard, { color: heroMuted, marginBottom: 8 }]}>
                / 100
              </Text>
            </View>
            <SlantedProgressBar
              progress={meterProgress}
              segments={28}
              variant={progressVariant}
              height={10}
            />
          </View>
        </View>

        {/* Saved Local Outfit Photo Preview (tap to view full screen) */}
        {resolvedPhotoUri ? (
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setPreviewOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Preview full-size outfit photo"
            style={({ pressed }) => [
              styles.photoBanner,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Image
              source={{ uri: resolvedPhotoUri }}
              style={styles.photoThumb}
              resizeMode="cover"
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[TYPE.headingItem, { color: colors.ink }]}>Saved outfit photo</Text>
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                Tap to preview full photo. Ready to use on your Share Card.
              </Text>
            </View>
            <Ionicons name="expand-outline" size={20} color={colors.inkMuted} />
          </Pressable>
        ) : null}

        {/* Detected Gear Breakdown */}
        <View style={styles.sectionBlock}>
          <Text style={[TYPE.headingSection, { color: colors.ink }]}>Detected Gear</Text>
          <View style={styles.chipGrid}>
            {kalcerResult.breakdown.map((item) => (
              <View
                key={item.code}
                style={[
                  styles.gearChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>{item.label}</Text>
                <View style={[styles.pointsBadge, { backgroundColor: colors.accent }]}>
                  <Text
                    style={[
                      TYPE.captionUnit,
                      { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    +{item.points}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Roast Comment & Upgrade Tip */}
        <View
          style={[
            styles.noteCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.noteBlock}>
            <Text style={[TYPE.captionUnit, { color: colors.accentText }]}>FIT VERDICT</Text>
            <Text style={[TYPE.bodyLarge, { color: colors.ink }]}>
              {kalcerResult.roast_comment}
            </Text>
          </View>

          <View style={[styles.noteDivider, { backgroundColor: colors.border }]} />

          <View style={styles.noteBlock}>
            <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>UPGRADE TIP</Text>
            <Text style={[TYPE.body, { color: colors.ink }]}>{kalcerResult.upgrade_tip}</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actionsStack}>
          <Button
            label="Add Kalcer Stamp to Share Card"
            variant="primary"
            icon="share-outline"
            haptic="medium"
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              navigation.navigate('ShareActivity', {
                activity: updatedActivity,
                initialPhotoUri: resolvedPhotoUri,
                initialShowKalcerStamp: true,
              });
            }}
          />

          <View style={styles.secondaryRow}>
            {canRetake ? (
              <Button
                label="Retake Check"
                variant="secondary"
                icon="camera-outline"
                onPress={() =>
                  navigation.replace('KalcerCamera', { activity: updatedActivity })
                }
                style={{ flex: 1 }}
              />
            ) : null}

            <Button
              label="Done"
              variant="quiet"
              onPress={() => navigation.goBack()}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </ScrollView>

      <PhotoPreviewModal
        visible={previewOpen}
        uri={resolvedPhotoUri}
        caption={formatKalcerStamp(kalcerResult)}
        subtitle={activity.title}
        onClose={() => setPreviewOpen(false)}
      />
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    paddingBottom: 40,
    gap: 18,
  },
  heroCard: {
    borderRadius: RADIUS.xl,
    padding: 20,
    gap: 18,
    overflow: 'hidden',
  },
  heroHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  verdictIconBox: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreSection: {
    gap: 10,
  },
  scoreNumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  scoreBig: {
    fontFamily: FONTS.displayBlack,
    fontSize: 72,
    lineHeight: 68,
    fontVariant: ['tabular-nums'],
  },
  photoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  photoThumb: {
    width: 56,
    height: 72,
    borderRadius: RADIUS.md,
  },
  sectionBlock: {
    gap: 10,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  gearChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  pointsBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
  },
  noteCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  noteBlock: {
    gap: 4,
  },
  noteDivider: {
    height: 1,
  },
  actionsStack: {
    gap: 10,
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
