import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { FONTS, TYPE } from '../../theme/typography';
import { StateBox } from '../../components/UiPrimitives';
import {
  RouteFlyoverMap,
  type FlyoverCameraMode,
  type FlyoverMapTheme,
  type FlyoverSpeed,
  type FlyoverTelemetryEvent,
  type RouteFlyoverMapHandle,
} from '../../components/RouteFlyoverMap';
import { prepareFlyoverTrack } from '../../utils/flyoverGeometry';
import { formatDateTime, formatPace, formatStopwatch } from '../../utils/format';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'RouteFlyover'>;

const SPEED_CYCLE: FlyoverSpeed[] = [1, 2, 4];

export function RouteFlyoverScreen({ route, navigation }: Props) {
  const { activity } = route.params;
  const appMode = useThemeStore((s) => s.mode);
  const colors = useThemeStore((s) => s.colors);
  const insets = useSafeAreaInsets();

  const mapRef = useRef<RouteFlyoverMapHandle | null>(null);
  const scrubberWidthRef = useRef(1);
  const progressRef = useRef(0);
  const resumePlayingRef = useRef(true);

  const [mapTheme, setMapTheme] = useState<FlyoverMapTheme>(appMode);
  const [cameraMode, setCameraMode] = useState<FlyoverCameraMode>('3d');
  const [speed, setSpeed] = useState<FlyoverSpeed>(1);
  const [mapReady, setMapReady] = useState(false);
  const [reduceMotionChecked, setReduceMotionChecked] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [initialProgress, setInitialProgress] = useState(0);

  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [cleanView, setCleanView] = useState(false);
  const [showRestoreHint, setShowRestoreHint] = useState(false);

  const track = useMemo(
    () => prepareFlyoverTrack(activity.route_points ?? []),
    [activity.route_points],
  );

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!mounted) return;
        setAutoPlay(!enabled);
        resumePlayingRef.current = !enabled;
        setReduceMotionChecked(true);
      })
      .catch(() => {
        if (!mounted) return;
        setAutoPlay(true);
        resumePlayingRef.current = true;
        setReduceMotionChecked(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!cleanView) {
      setShowRestoreHint(false);
      return;
    }
    setShowRestoreHint(true);
    const timer = setTimeout(() => setShowRestoreHint(false), 2200);
    return () => clearTimeout(timer);
  }, [cleanView]);

  const handleTelemetry = useCallback((ev: FlyoverTelemetryEvent) => {
    progressRef.current = ev.progress;
    resumePlayingRef.current = ev.isPlaying;
    setProgress(ev.progress);
    setIsPlaying(ev.isPlaying);
    setFinished(ev.finished);
  }, []);

  const handleTogglePlay = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isPlaying) {
      mapRef.current?.pause();
    } else if (finished) {
      mapRef.current?.replay();
    } else {
      mapRef.current?.play();
    }
  };

  const handleReplay = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    mapRef.current?.replay();
  };

  const handleCycleSpeed = () => {
    void Haptics.selectionAsync();
    const idx = SPEED_CYCLE.indexOf(speed);
    setSpeed(SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length]);
  };

  const handleSetCameraMode = (next: FlyoverCameraMode) => {
    if (cameraMode === next) return;
    void Haptics.selectionAsync();
    setCameraMode(next);
  };

  const handleToggleMapTheme = () => {
    void Haptics.selectionAsync();
    setInitialProgress(progressRef.current);
    setAutoPlay(resumePlayingRef.current);
    setMapReady(false);
    setMapTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleEnterCleanView = () => {
    void Haptics.selectionAsync();
    setCleanView(true);
  };

  const seekFromTouch = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.locationX;
    const width = Math.max(1, scrubberWidthRef.current);
    const next = Math.max(0, Math.min(1, x / width));
    progressRef.current = next;
    setProgress(next);
    setFinished(next >= 1);
    mapRef.current?.seek(next);
  };

  const handleScrubberLayout = (e: LayoutChangeEvent) => {
    scrubberWidthRef.current = Math.max(1, e.nativeEvent.layout.width);
  };

  const isDarkMap = mapTheme === 'dark';
  const hudBg = isDarkMap ? 'rgba(24, 23, 21, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  const hudBorder = isDarkMap ? 'rgba(244, 239, 228, 0.16)' : 'rgba(24, 23, 21, 0.14)';
  const hudInk = isDarkMap ? '#F4EFE4' : '#181715';
  const hudMuted = isDarkMap ? '#B3AC9D' : '#625D52';
  const hudSubtleBg = isDarkMap ? 'rgba(58, 55, 47, 0.85)' : 'rgba(230, 227, 220, 0.92)';

  const topScrim = isDarkMap
    ? (['rgba(24, 23, 21, 0.78)', 'rgba(24, 23, 21, 0.0)'] as const)
    : (['rgba(239, 238, 234, 0.82)', 'rgba(239, 238, 234, 0.0)'] as const);

  const bottomScrim = isDarkMap
    ? (['rgba(24, 23, 21, 0.0)', 'rgba(24, 23, 21, 0.86)'] as const)
    : (['rgba(239, 238, 234, 0.0)', 'rgba(239, 238, 234, 0.86)'] as const);

  const liveDistanceKm = activity.distance_km * progress;
  const liveSeconds = Math.round(activity.moving_time_seconds * progress);
  const hasElevation =
    activity.elevation_gain_meters !== null && activity.elevation_gain_meters > 0;
  const liveElevation = hasElevation
    ? Math.round((activity.elevation_gain_meters ?? 0) * progress)
    : null;

  if (track.coordinates.length < 2) {
    return (
      <SafeAreaView style={[styles.emptyRoot, { backgroundColor: colors.bg }]}>
        <StatusBar style={appMode === 'dark' ? 'light' : 'dark'} />
        <StateBox
          kind="empty"
          title="Not enough GPS points"
          description="At least 2 GPS coordinates are needed to play a route animation."
          actionLabel="Back to run"
          onAction={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: isDarkMap ? '#181715' : '#EFEEEA' }]}>
      <StatusBar style={isDarkMap ? 'light' : 'dark'} />

      {/* Full-Screen 2D / 3D MapLibre Flyover Engine */}
      {reduceMotionChecked ? (
        <RouteFlyoverMap
          ref={mapRef}
          track={track}
          mapTheme={mapTheme}
          cameraMode={cameraMode}
          speed={speed}
          autoPlay={autoPlay}
          initialProgress={initialProgress}
          bottomPadding={cleanView ? 120 : 210}
          onTelemetry={handleTelemetry}
          onReady={() => setMapReady(true)}
        />
      ) : null}

      {/* Legibility Scrims */}
      <LinearGradient pointerEvents="none" colors={topScrim} style={styles.topScrim} />
      <LinearGradient pointerEvents="none" colors={bottomScrim} style={styles.bottomScrim} />

      {/* Tap anywhere to exit Clean View (screen-recording mode) */}
      {cleanView ? (
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setCleanView(false);
          }}
          accessibilityRole="button"
          accessibilityLabel="Show playback controls"
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {/* Initial Map Loading State */}
      {!mapReady ? (
        <View pointerEvents="none" style={styles.loadingOverlay}>
          <View
            style={[
              styles.loadingChip,
              { backgroundColor: hudBg, borderColor: hudBorder },
            ]}
          >
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={[TYPE.captionStrong, { color: hudInk }]}>
              Preparing route flyover...
            </Text>
          </View>
        </View>
      ) : null}

      {/* Top Controls Chrome (Hidden during Clean View for recording) */}
      {!cleanView ? (
        <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.topOverlay}>
          <View style={styles.topRow}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                navigation.goBack();
              }}
              accessibilityRole="button"
              accessibilityLabel="Close run animation"
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: hudBg,
                  borderColor: hudBorder,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons name="close" size={22} color={hudInk} />
            </Pressable>

            <View style={styles.titleWrap}>
              <Text numberOfLines={1} style={[TYPE.headingItem, { color: hudInk }]}>
                {activity.title}
              </Text>
              <Text numberOfLines={1} style={[TYPE.captionUnit, { color: hudMuted }]}>
                {formatDateTime(activity.starts_at, activity.timezone)}
              </Text>
            </View>

            <Pressable
              onPress={handleEnterCleanView}
              accessibilityRole="button"
              accessibilityLabel="Hide controls for screen recording"
              style={({ pressed }) => [
                styles.iconBtn,
                {
                  backgroundColor: hudBg,
                  borderColor: hudBorder,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons name="videocam-outline" size={20} color={hudInk} />
            </Pressable>
          </View>

          {/* 3D / 2D Switcher + Map Light/Dark Toggle */}
          <View style={styles.modeRow}>
            <View
              style={[
                styles.segmentedWrap,
                { backgroundColor: hudBg, borderColor: hudBorder },
              ]}
            >
              {(['3d', '2d'] as FlyoverCameraMode[]).map((item) => {
                const active = cameraMode === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => handleSetCameraMode(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={
                      item === '3d' ? '3D flyover camera' : '2D overview map'
                    }
                    style={[
                      styles.segmentBtn,
                      active && { backgroundColor: colors.accent },
                    ]}
                  >
                    <Text
                      style={[
                        TYPE.captionStrong,
                        { color: active ? colors.accentFg : hudInk },
                      ]}
                    >
                      {item === '3d' ? '3D Flyover' : '2D Map'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={handleToggleMapTheme}
              accessibilityRole="button"
              accessibilityLabel={
                isDarkMap ? 'Switch to light 3D map' : 'Switch to dark map'
              }
              style={({ pressed }) => [
                styles.mapThemeBtn,
                {
                  backgroundColor: hudBg,
                  borderColor: hudBorder,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons
                name={isDarkMap ? 'sunny-outline' : 'moon-outline'}
                size={16}
                color={hudInk}
              />
              <Text style={[TYPE.captionStrong, { color: hudInk }]}>
                {isDarkMap ? 'Light' : 'Dark'}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      ) : showRestoreHint ? (
        <SafeAreaView edges={['top']} pointerEvents="none" style={styles.hintWrap}>
          <View
            style={[
              styles.hintPill,
              { backgroundColor: hudBg, borderColor: hudBorder },
            ]}
          >
            <Text style={[TYPE.captionUnit, { color: hudInk }]}>
              Tap anywhere to show controls
            </Text>
          </View>
        </SafeAreaView>
      ) : null}

      {/* Bottom Telemetry + Playback Controls */}
      <View
        pointerEvents={cleanView ? 'none' : 'box-none'}
        style={[styles.bottomOverlay, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <View
          style={[
            styles.hudCard,
            { backgroundColor: hudBg, borderColor: hudBorder },
          ]}
        >
          {/* Minimal PlayOn brand stamp during Clean View for recording */}
          {cleanView ? (
            <View style={styles.cleanHeader}>
              <Text style={[styles.cleanBrand, { color: colors.accent }]}>PLAYON</Text>
              <Text numberOfLines={1} style={[TYPE.captionStrong, { color: hudInk, flex: 1 }]}>
                {activity.title}
              </Text>
            </View>
          ) : null}

          {/* Live Synced Telemetry Strip */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCol}>
              <Text style={[TYPE.captionTiny, { color: hudMuted }]}>DISTANCE</Text>
              <Text style={[styles.metricValue, { color: hudInk }]}>
                {liveDistanceKm.toFixed(2)}
                <Text style={[styles.metricUnit, { color: hudMuted }]}> km</Text>
              </Text>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: hudBorder }]} />

            <View style={styles.metricCol}>
              <Text style={[TYPE.captionTiny, { color: hudMuted }]}>TIME</Text>
              <Text style={[styles.metricValue, { color: hudInk }]}>
                {formatStopwatch(liveSeconds)}
              </Text>
            </View>

            <View style={[styles.metricDivider, { backgroundColor: hudBorder }]} />

            <View style={styles.metricCol}>
              <Text style={[TYPE.captionTiny, { color: hudMuted }]}>
                {hasElevation ? 'ELEV' : 'AVG PACE'}
              </Text>
              <Text style={[styles.metricValue, { color: colors.accent }]}>
                {hasElevation
                  ? `+${liveElevation ?? 0}m`
                  : formatPace(activity.average_pace_sec_per_km)}
              </Text>
            </View>
          </View>

          {/* Progress Bar / Interactive Scrubber */}
          {cleanView ? (
            <View style={[styles.cleanBarTrack, { backgroundColor: hudSubtleBg }]}>
              <View
                style={[
                  styles.cleanBarFill,
                  {
                    width: `${Math.round(progress * 100)}%`,
                    backgroundColor: colors.accent,
                  },
                ]}
              />
            </View>
          ) : (
            <>
              <View
                onLayout={handleScrubberLayout}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={seekFromTouch}
                onResponderMove={seekFromTouch}
                accessibilityRole="adjustable"
                accessibilityLabel="Route animation timeline"
                style={styles.scrubberHitArea}
              >
                <View
                  pointerEvents="none"
                  style={[styles.scrubberTrack, { backgroundColor: hudSubtleBg }]}
                >
                  <View
                    style={[
                      styles.scrubberFill,
                      {
                        width: `${Math.round(progress * 100)}%`,
                        backgroundColor: colors.accent,
                      },
                    ]}
                  />
                </View>
                <View
                  pointerEvents="none"
                  style={[
                    styles.scrubberThumb,
                    {
                      left: `${Math.round(progress * 100)}%`,
                      backgroundColor: colors.accent,
                      borderColor: hudInk,
                    },
                  ]}
                />
              </View>

              {/* Playback Controls */}
              <View style={styles.controlsRow}>
                <Pressable
                  onPress={handleReplay}
                  accessibilityRole="button"
                  accessibilityLabel="Restart animation"
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    {
                      backgroundColor: hudSubtleBg,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Ionicons name="refresh" size={20} color={hudInk} />
                </Pressable>

                <Pressable
                  onPress={handleTogglePlay}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isPlaying ? 'Pause animation' : finished ? 'Replay animation' : 'Play animation'
                  }
                  style={({ pressed }) => [
                    styles.playBtn,
                    {
                      backgroundColor: colors.accent,
                      opacity: pressed ? 0.86 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={isPlaying ? 'pause' : finished ? 'refresh' : 'play'}
                    size={20}
                    color={colors.accentFg}
                  />
                  <Text style={[TYPE.labelButton, { color: colors.accentFg }]}>
                    {isPlaying ? 'Pause' : finished ? 'Replay' : 'Play'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleCycleSpeed}
                  accessibilityRole="button"
                  accessibilityLabel={`Playback speed ${speed}x, tap to change`}
                  style={({ pressed }) => [
                    styles.speedBtn,
                    {
                      backgroundColor: hudSubtleBg,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPE.labelSmall,
                      { color: hudInk, fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    {speed}x
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  emptyRoot: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 150,
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 240,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    gap: 1,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  segmentedWrap: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapThemeBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hintWrap: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hintPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
  },
  bottomOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
  },
  hudCard: {
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cleanHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cleanBrand: {
    fontFamily: FONTS.displayBlack,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricCol: {
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 28,
    marginHorizontal: 10,
  },
  metricValue: {
    fontFamily: FONTS.displayBlack,
    fontSize: 26,
    lineHeight: 28,
    fontVariant: ['tabular-nums'],
  },
  metricUnit: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
  },
  cleanBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  cleanBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  scrubberHitArea: {
    height: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  scrubberTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  scrubberFill: {
    height: '100%',
    borderRadius: 3,
  },
  scrubberThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    marginLeft: -8,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  secondaryBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  speedBtn: {
    minWidth: 56,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
