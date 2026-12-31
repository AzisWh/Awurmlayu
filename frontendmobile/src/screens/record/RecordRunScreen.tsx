import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useCreateActivityMutation } from '../../hooks/useActivities';
import { useGpsRecorder } from '../../hooks/useGpsRecorder';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, TextField } from '../../components/UiPrimitives';
import { RouteMap } from '../../components/RouteMap';
import type { RunningActivityDto } from '../../types/api';
import {
  defaultRunTitle,
  deviceTimezone,
  formatDistanceKm,
  formatPace,
  formatStopwatch,
} from '../../utils/format';
import {
  formatTierLabel,
  getTierMeta,
  minDistanceToRouteMeters,
} from '../../utils/ranked';
import type { RecordStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RecordStackParamList, 'RecordRun'>;

export function RecordRunScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const mode = useThemeStore((s) => s.mode);
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const memberships = user?.community_memberships ?? [];

  const recorder = useGpsRecorder();
  const createActivity = useCreateActivityMutation();

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveNotes, setSaveNotes] = useState('');
  const [selectedCommunityId, setSelectedCommunityId] = useState<number | null>(
    memberships[0]?.community_id ?? null,
  );
  const [savedActivity, setSavedActivity] = useState<RunningActivityDto | null>(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualDistanceKm, setManualDistanceKm] = useState('5.0');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualNotes, setManualNotes] = useState('');
  const [manualCommunityId, setManualCommunityId] = useState<number | null>(
    memberships[0]?.community_id ?? null,
  );

  useEffect(() => {
    if (selectedCommunityId === null && memberships.length > 0) {
      setSelectedCommunityId(memberships[0].community_id);
      setManualCommunityId(memberships[0].community_id);
    }
  }, [memberships, selectedCommunityId]);

  const isRanked = recorder.runMode === 'ranked';
  const tierMeta = getTierMeta(recorder.rankedTier);
  const guidePoints = recorder.activeRoute?.route_points ?? null;

  const targetDistanceMeters = useMemo(() => {
    if (!isRanked) return null;
    if (recorder.activeRoute) {
      return recorder.activeRoute.distance_meters;
    }
    return tierMeta.ownRouteTargetKm * 1000;
  }, [isRanked, recorder.activeRoute, tierMeta.ownRouteTargetKm]);

  const progressRatio = useMemo(() => {
    if (!targetDistanceMeters || targetDistanceMeters <= 0) return 0;
    return Math.min(1, recorder.distanceMeters / targetDistanceMeters);
  }, [recorder.distanceMeters, targetDistanceMeters]);

  const isOffRoute = useMemo(() => {
    if (
      !isRanked ||
      recorder.status !== 'recording' ||
      !recorder.currentPos ||
      !guidePoints ||
      guidePoints.length < 2
    ) {
      return false;
    }
    return minDistanceToRouteMeters(recorder.currentPos, guidePoints) > 80;
  }, [isRanked, recorder.status, recorder.currentPos, guidePoints]);

  const handleStart = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const started = await recorder.start();
    if (!started) {
      Alert.alert(
        'Location permission required',
        'Enable "While Using the App" location access in iOS Settings to record GPS runs.',
      );
    }
  };

  const openFinishModal = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    recorder.pause();
    setSaveTitle(
      recorder.activeRoute?.name ||
        (isRanked ? `${tierMeta.label} Ranked Run` : defaultRunTitle()),
    );
    setSaveNotes('');
    setSaveModalOpen(true);
  };

  useEffect(() => {
    if (recorder.pendingFinishPrompt && recorder.status !== 'idle') {
      recorder.setPendingFinishPrompt(false);
      openFinishModal();
    } else if (recorder.pendingFinishPrompt && recorder.status === 'idle') {
      recorder.setPendingFinishPrompt(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.pendingFinishPrompt, recorder.status]);

  const confirmDiscard = () => {
    Alert.alert('Discard this run?', 'Recorded GPS points and timer will be cleared.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: recorder.discard },
    ]);
  };

  const saveGpsRun = async () => {
    if (!saveTitle.trim()) {
      Alert.alert('Title required', 'Give your run a title before saving.');
      return;
    }
    if (recorder.distanceMeters < 2 && recorder.routePoints.length < 2) {
      Alert.alert(
        'No measurable GPS movement yet',
        'Walk or run outdoors so GPS records at least 2 meters, or use the manual run button for indoor workouts.',
      );
      return;
    }

    try {
      const created = await createActivity.mutateAsync({
        title: saveTitle.trim(),
        notes: saveNotes.trim() || null,
        source: 'gps',
        distance_meters: Math.round(recorder.distanceMeters * 100) / 100,
        moving_time_seconds: Math.max(1, recorder.movingSeconds),
        elapsed_time_seconds: Math.max(1, recorder.elapsedSeconds),
        elevation_gain_meters:
          recorder.elevationGain > 0 ? Math.round(recorder.elevationGain * 10) / 10 : null,
        starts_at: recorder.startedAt || new Date().toISOString(),
        timezone: deviceTimezone(),
        route_points: recorder.routePoints,
        community_id: selectedCommunityId,
        run_mode: recorder.runMode,
        ranked_tier: isRanked ? recorder.rankedTier : null,
        recommended_route_id: isRanked ? (recorder.activeRoute?.id ?? null) : null,
      });
      setSaveModalOpen(false);
      recorder.discard();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSavedActivity(created);
    } catch (err) {
      Alert.alert(
        'Could not save run',
        err instanceof ApiError ? err.firstError() : 'Upload failed. Check your connection.',
      );
    }
  };

  const saveManualRun = async () => {
    const km = Number(manualDistanceKm);
    const mins = Number(manualMinutes);
    if (!manualTitle.trim() || !Number.isFinite(km) || km <= 0 || !Number.isFinite(mins) || mins <= 0) {
      Alert.alert('Invalid details', 'Enter a title, distance (km), and duration (minutes).');
      return;
    }
    try {
      const secs = Math.round(mins * 60);
      const created = await createActivity.mutateAsync({
        title: manualTitle.trim(),
        notes: manualNotes.trim() || null,
        source: 'manual',
        distance_meters: Math.round(km * 1000),
        moving_time_seconds: secs,
        elapsed_time_seconds: secs,
        starts_at: new Date().toISOString(),
        timezone: deviceTimezone(),
        community_id: manualCommunityId,
        run_mode: 'classic',
      });
      setManualOpen(false);
      setSavedActivity(created);
    } catch (err) {
      Alert.alert('Could not save', err instanceof ApiError ? err.firstError() : 'Request failed.');
    }
  };

  const avgPaceSecPerKm =
    recorder.distanceMeters >= 10 && recorder.movingSeconds > 0
      ? recorder.movingSeconds / (recorder.distanceMeters / 1000)
      : null;

  const topScrim =
    mode === 'dark'
      ? (['rgba(11,12,15,0.8)', 'rgba(11,12,15,0.0)'] as const)
      : (['rgba(244,245,247,0.86)', 'rgba(244,245,247,0.0)'] as const);

  const bottomScrim =
    mode === 'dark'
      ? (['rgba(11,12,15,0.0)', 'rgba(11,12,15,0.88)'] as const)
      : (['rgba(244,245,247,0.0)', 'rgba(244,245,247,0.9)'] as const);

  const gpsColor =
    recorder.permissionState === 'denied'
      ? colors.danger
      : recorder.currentPos
        ? colors.volt
        : colors.warning;

  const gpsLabel =
    recorder.permissionState === 'denied'
      ? 'GPS OFF'
      : recorder.currentPos
        ? recorder.backgroundTrackingActive
          ? `BG ±${Math.round(recorder.gpsAccuracy ?? 0)}M`
          : recorder.gpsAccuracy
            ? `GPS ±${Math.round(recorder.gpsAccuracy)}M`
            : 'GPS LOCK'
        : 'LOCATING...';

  const rankedResult = savedActivity?.ranked_result ?? null;

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Full-Bleed Live Vector Map (+ Ghost Guide Track in Ranked Curated Mode) */}
      <RouteMap
        points={recorder.routePoints}
        guidePoints={guidePoints}
        currentPosition={recorder.currentPos}
        liveFollow
        edgeToEdge
        bottomPadding={isRanked ? 270 : 230}
      />

      {/* Subtle Top & Bottom Legibility Scrims */}
      <LinearGradient pointerEvents="none" colors={topScrim} style={styles.topScrim} />
      <LinearGradient pointerEvents="none" colors={bottomScrim} style={styles.bottomScrim} />

      {/* Floating Liquid Glass Top Chrome */}
      <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.topRow} pointerEvents="box-none">
          <View style={styles.topLeftGroup}>
            {recorder.status === 'idle' ? (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  navigation.goBack();
                }}
                accessibilityRole="button"
                accessibilityLabel="Back to mode selection"
              >
                <GlassSurface
                  interactive
                  style={styles.backCircle}
                  contentStyle={styles.backCircleInner}
                >
                  <Ionicons name="chevron-back" size={20} color={colors.ink} />
                </GlassSurface>
              </Pressable>
            ) : null}

            <GlassSurface
              interactive
              style={styles.gpsPill}
              contentStyle={styles.gpsPillContent}
            >
              <View style={[styles.gpsDot, { backgroundColor: gpsColor }]} />
              <Text style={[styles.gpsPillText, { color: colors.ink }]}>{gpsLabel}</Text>
            </GlassSurface>
          </View>

          {!isRanked ? (
            <Pressable
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setManualTitle(defaultRunTitle());
                setManualNotes('');
                setManualOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel="Log manual or treadmill run"
            >
              <GlassSurface
                interactive
                style={styles.iconGlassBtn}
                contentStyle={styles.iconGlassInner}
              >
                <Ionicons name="create-outline" size={18} color={colors.ink} />
                <Text style={[styles.manualBtnLabel, { color: colors.ink }]}>Manual</Text>
              </GlassSurface>
            </Pressable>
          ) : (
            <GlassSurface style={styles.modeTagPill} contentStyle={styles.modeTagInner}>
              <View style={[styles.gpsDot, { backgroundColor: tierMeta.accentColor }]} />
              <Text style={[styles.gpsPillText, { color: colors.ink }]}>
                {tierMeta.label.toUpperCase()}
              </Text>
            </GlassSurface>
          )}
        </View>

        {isOffRoute ? (
          <View style={styles.offRouteWrap}>
            <View style={[styles.offRoutePill, { backgroundColor: colors.danger }]}>
              <Ionicons name="alert-circle" size={14} color="#FFFFFF" />
              <Text style={styles.offRouteText}>Off route (&gt;80m from dashed track)</Text>
            </View>
          </View>
        ) : null}
      </SafeAreaView>

      {/* Floating Liquid Glass Telemetry Deck */}
      <View
        pointerEvents="box-none"
        style={[styles.hudOverlay, { bottom: Math.max(insets.bottom, 16) }]}
      >
        <GlassSurface
          glassStyle="regular"
          style={styles.hudGlass}
          contentStyle={styles.hudInner}
        >
          {/* Ranked Objective Strip */}
          {isRanked && targetDistanceMeters ? (
            <View style={styles.rankedStrip}>
              <View style={styles.rankedStripTop}>
                <Text numberOfLines={1} style={[styles.rankedTargetTitle, { color: colors.ink }]}>
                  {recorder.activeRoute
                    ? recorder.activeRoute.name
                    : `${tierMeta.label} Own Route`}
                </Text>
                <Text style={[styles.rankedTargetPct, { color: tierMeta.accentColor }]}>
                  {(recorder.distanceMeters / 1000).toFixed(2)} /{' '}
                  {(targetDistanceMeters / 1000).toFixed(1)} km
                </Text>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(progressRatio * 100)}%`,
                      backgroundColor: tierMeta.accentColor,
                    },
                  ]}
                />
              </View>
              {recorder.rankedTier === 'pace_willi' && !recorder.activeRoute ? (
                <Text style={[styles.bossHint, { color: colors.inkMuted }]}>
                  Boss gate: &lt;= 5:15/km OR +300m elev (now +{Math.round(recorder.elevationGain)}m) OR 21.1 km
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.hudTopRow}>
            <View>
              <Text style={[styles.hudEyebrow, { color: colors.inkMuted }]}>
                {isRanked ? `RANKED · ${formatTierLabel(recorder.rankedTier).toUpperCase()}` : 'CLASSIC · MOVING TIME'}
              </Text>
              <Text style={[styles.heroClock, { color: colors.ink }]}>
                {formatStopwatch(recorder.movingSeconds)}
              </Text>
            </View>
            <Badge
              label={
                recorder.status === 'recording'
                  ? 'LIVE'
                  : recorder.status === 'paused'
                    ? 'PAUSED'
                    : 'READY'
              }
              tone={
                recorder.status === 'recording'
                  ? 'accent'
                  : recorder.status === 'paused'
                    ? 'warning'
                    : 'volt'
              }
            />
          </View>

          <View style={[styles.metricsStrip, { borderColor: colors.glassBorder }]}>
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                {formatDistanceKm(recorder.distanceMeters)}
              </Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: colors.glassBorder }]} />
            <View style={styles.metricCol}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>AVG PACE</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                {formatPace(avgPaceSecPerKm)}
              </Text>
            </View>
            <View style={[styles.metricDivider, { backgroundColor: colors.glassBorder }]} />
            <View style={styles.metricColSmall}>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>ELEV</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                +{Math.round(recorder.elevationGain)}m
              </Text>
            </View>
          </View>

          {recorder.status === 'idle' ? (
            <Button
              label={isRanked ? `START ${tierMeta.label.toUpperCase()} RUN` : 'START GPS RUN'}
              icon="play"
              variant="primary"
              haptic="medium"
              onPress={() => void handleStart()}
            />
          ) : (
            <View style={{ gap: 8 }}>
              <View style={styles.controlRow}>
                {recorder.status === 'recording' ? (
                  <Button
                    label="Pause"
                    variant="glass"
                    icon="pause"
                    onPress={recorder.pause}
                    style={{ flex: 1 }}
                  />
                ) : (
                  <Button
                    label="Resume"
                    variant="primary"
                    icon="play"
                    onPress={recorder.resume}
                    style={{ flex: 1 }}
                  />
                )}
                <Button
                  label="Finish"
                  variant={recorder.status === 'paused' ? 'volt' : 'glass'}
                  icon="flag"
                  haptic="medium"
                  onPress={openFinishModal}
                  style={{ flex: 1 }}
                />
              </View>
              <Pressable onPress={confirmDiscard} style={styles.discardBtn}>
                <Text style={[styles.discardText, { color: colors.inkMuted }]}>Discard run</Text>
              </Pressable>
            </View>
          )}
        </GlassSurface>
      </View>

      {/* Save GPS Run Modal */}
      <Modal
        visible={saveModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSaveModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <GlassSurface style={styles.modalSheetShell} contentStyle={styles.modalSheet}>
            <Text style={[styles.modalTitle, { color: colors.ink }]}>
              {isRanked ? 'Finish Ranked run' : 'Save GPS run'}
            </Text>
            <Text style={[styles.modalSummary, { color: colors.accentSoftInk }]}>
              {formatDistanceKm(recorder.distanceMeters)} ·{' '}
              {formatStopwatch(recorder.movingSeconds)} · +{Math.round(recorder.elevationGain)}m elev
            </Text>

            <TextField
              label="Run title"
              value={saveTitle}
              onChangeText={setSaveTitle}
              placeholder="Morning 5K"
            />
            <TextField
              label="Notes (optional)"
              value={saveNotes}
              onChangeText={setSaveNotes}
              placeholder="How did the run feel?"
            />

            {memberships.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.pickerLabel, { color: colors.inkMuted }]}>
                  COMMUNITY LEADERBOARD
                </Text>
                <View style={styles.chipWrap}>
                  <Pressable
                    onPress={() => setSelectedCommunityId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          selectedCommunityId === null ? colors.accent : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: selectedCommunityId === null ? colors.accentFg : colors.ink,
                      }}
                    >
                      Personal only
                    </Text>
                  </Pressable>
                  {memberships.map((m) => {
                    const active = selectedCommunityId === m.community_id;
                    return (
                      <Pressable
                        key={m.community_id}
                        onPress={() => setSelectedCommunityId(m.community_id)}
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
              </View>
            ) : null}

            <View style={styles.modalBtns}>
              <Button
                label="Back"
                variant="secondary"
                onPress={() => setSaveModalOpen(false)}
                disabled={createActivity.isPending}
                style={{ flex: 1 }}
              />
              <Button
                label={createActivity.isPending ? 'Saving...' : 'Save run'}
                loading={createActivity.isPending}
                onPress={() => void saveGpsRun()}
                style={{ flex: 1 }}
              />
            </View>
          </GlassSurface>
        </View>
      </Modal>

      {/* Post-Run Celebration & Share Result Modal */}
      <Modal
        visible={savedActivity !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSavedActivity(null)}
      >
        <View style={styles.modalBackdrop}>
          <GlassSurface style={styles.modalSheetShell} contentStyle={styles.modalSheet}>
            {savedActivity ? (
              <>
                <View style={styles.resultHeader}>
                  <Badge
                    label={
                      rankedResult
                        ? rankedResult.ranked_completed
                          ? `RANKED CLEARED · +${rankedResult.xp_earned} XP`
                          : 'SAVED AS UNRANKED'
                        : 'RUN SAVED'
                    }
                    tone={
                      rankedResult
                        ? rankedResult.ranked_completed
                          ? 'volt'
                          : 'warning'
                        : 'accent'
                    }
                  />
                  {rankedResult?.leveled_up ? (
                    <Badge
                      label={`LEVEL UP! LVL ${rankedResult.new_level}`}
                      tone="accent"
                    />
                  ) : null}
                </View>

                <Text style={[styles.modalTitle, { color: colors.ink }]}>
                  {savedActivity.title}
                </Text>

                <Text style={[styles.modalSummary, { color: colors.accentSoftInk }]}>
                  {savedActivity.distance_km.toFixed(2)} km ·{' '}
                  {formatPace(savedActivity.average_pace_sec_per_km)} ·{' '}
                  {formatStopwatch(savedActivity.moving_time_seconds)}
                </Text>

                {rankedResult ? (
                  <View style={[styles.resultBox, { backgroundColor: colors.surfaceMuted }]}>
                    <Text style={[styles.resultReason, { color: colors.ink }]}>
                      {rankedResult.reason}
                    </Text>

                    {rankedResult.ranked_completed ? (
                      <View style={styles.xpBreakdown}>
                        <Text style={[styles.xpLine, { color: colors.inkMuted }]}>
                          Base +{rankedResult.base_xp} XP · Dist +{rankedResult.distance_bonus_xp} XP
                          {' · '}Elev +{rankedResult.elevation_bonus_xp} XP
                          {rankedResult.first_clear_bonus_xp > 0
                            ? ` · First-Clear +${rankedResult.first_clear_bonus_xp} XP`
                            : ''}
                        </Text>
                        <Text style={[styles.xpTotal, { color: colors.accentSoftInk }]}>
                          LVL {rankedResult.new_level} · {rankedResult.athlete_title} (
                          {rankedResult.total_xp} Total XP)
                        </Text>
                      </View>
                    ) : null}

                    {rankedResult.pace_willi_just_unlocked ? (
                      <View style={[styles.unlockBanner, { backgroundColor: colors.accentSoft }]}>
                        <Ionicons name="flame" size={16} color={colors.accentSoftInk} />
                        <Text style={[styles.unlockBannerText, { color: colors.accentSoftInk }]}>
                          Pace Willi Boss Tier is now UNLOCKED!
                        </Text>
                      </View>
                    ) : null}

                    {rankedResult.newly_earned_badges.length > 0 ? (
                      <View style={styles.badgeWrap}>
                        {rankedResult.newly_earned_badges.map((b) => (
                          <Badge key={b.badge_code} label={b.badge_name} tone="volt" />
                        ))}
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* Optional Post-Run Kalcer Check Card */}
                <View
                  style={[
                    styles.kalcerPromptBox,
                    { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.kalcerPromptRow}>
                    <View
                      style={[
                        styles.kalcerPromptIcon,
                        { backgroundColor: colors.accent },
                      ]}
                    >
                      <Ionicons name="camera-outline" size={18} color={colors.accentFg} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.kalcerPromptTitle, { color: colors.ink }]}>
                        Kalcer or No?
                      </Text>
                      <Text style={[styles.kalcerPromptBody, { color: colors.inkMuted }]}>
                        Snap a photo of your running outfit and let AI rate how kalcer it is.
                      </Text>
                    </View>
                  </View>
                  <Button
                    label="Start Kalcer Check"
                    icon="scan-outline"
                    variant="primary"
                    onPress={() => {
                      const act = savedActivity;
                      setSavedActivity(null);
                      navigation.replace('KalcerCamera', { activity: act });
                    }}
                  />
                </View>

                <View style={styles.modalBtns}>
                  <Button
                    label="Done"
                    variant="secondary"
                    onPress={() => {
                      setSavedActivity(null);
                      navigation.popToTop();
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Share Run Card"
                    icon="share-outline"
                    variant="secondary"
                    onPress={() => {
                      const act = savedActivity;
                      setSavedActivity(null);
                      navigation.replace('ShareActivity', { activity: act });
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              </>
            ) : null}
          </GlassSurface>
        </View>
      </Modal>

      {/* Manual Run Modal */}
      <Modal
        visible={manualOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setManualOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <GlassSurface style={styles.modalSheetShell} contentStyle={styles.modalSheet}>
            <Text style={[styles.modalTitle, { color: colors.ink }]}>Log manual run</Text>
            <TextField
              label="Run title"
              value={manualTitle}
              onChangeText={setManualTitle}
              placeholder="Treadmill 5K"
            />
            <View style={styles.controlRow}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Distance (km)"
                  value={manualDistanceKm}
                  onChangeText={setManualDistanceKm}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Duration (min)"
                  value={manualMinutes}
                  onChangeText={setManualMinutes}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <TextField
              label="Notes (optional)"
              value={manualNotes}
              onChangeText={setManualNotes}
              placeholder="Indoor pace session"
            />

            {memberships.length > 0 ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.pickerLabel, { color: colors.inkMuted }]}>COMMUNITY</Text>
                <View style={styles.chipWrap}>
                  <Pressable
                    onPress={() => setManualCommunityId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          manualCommunityId === null ? colors.accent : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: manualCommunityId === null ? colors.accentFg : colors.ink,
                      }}
                    >
                      Personal
                    </Text>
                  </Pressable>
                  {memberships.map((m) => {
                    const active = manualCommunityId === m.community_id;
                    return (
                      <Pressable
                        key={m.community_id}
                        onPress={() => setManualCommunityId(m.community_id)}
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
              </View>
            ) : null}

            <View style={styles.modalBtns}>
              <Button
                label="Cancel"
                variant="secondary"
                onPress={() => setManualOpen(false)}
                disabled={createActivity.isPending}
                style={{ flex: 1 }}
              />
              <Button
                label={createActivity.isPending ? 'Saving...' : 'Save run'}
                loading={createActivity.isPending}
                onPress={() => void saveManualRun()}
                style={{ flex: 1 }}
              />
            </View>
          </GlassSurface>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 130,
  },
  bottomScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 390,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
  },
  topRow: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backCircle: {
    borderRadius: 999,
  },
  backCircleInner: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsPill: {
    borderRadius: 999,
  },
  gpsPillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    minHeight: 42,
  },
  modeTagPill: {
    borderRadius: 999,
  },
  modeTagInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 42,
  },
  gpsDot: {
    width: 9,
    height: 9,
    borderRadius: 999,
  },
  gpsPillText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    fontVariant: ['tabular-nums'],
  },
  iconGlassBtn: {
    borderRadius: 999,
  },
  iconGlassInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 42,
  },
  manualBtnLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  offRouteWrap: {
    marginTop: 10,
    alignItems: 'center',
  },
  offRoutePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  offRouteText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  hudOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  hudGlass: {
    borderRadius: 28,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.34,
    shadowRadius: 24,
    elevation: 12,
  },
  hudInner: {
    padding: 18,
    gap: 12,
  },
  rankedStrip: {
    gap: 6,
  },
  rankedStripTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rankedTargetTitle: {
    fontSize: 13,
    fontWeight: '800',
    flex: 1,
  },
  rankedTargetPct: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  bossHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  hudEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroClock: {
    fontSize: 42,
    fontWeight: '900',
    letterSpacing: -1,
    lineHeight: 48,
    fontVariant: ['tabular-nums'],
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 11,
  },
  metricCol: {
    flex: 1,
  },
  metricColSmall: {
    width: 68,
    alignItems: 'flex-end',
  },
  metricDivider: {
    width: 1,
    height: 28,
    marginHorizontal: 10,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  metricVal: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  controlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  discardBtn: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 10, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheetShell: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomWidth: 0,
  },
  modalSheet: {
    padding: 20,
    gap: 14,
    paddingBottom: 36,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
  },
  modalSummary: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pickerLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    justifyContent: 'center',
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  kalcerPromptBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  kalcerPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kalcerPromptIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kalcerPromptTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  kalcerPromptBody: {
    fontSize: 12,
    lineHeight: 17,
  },
  resultHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  resultBox: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  resultReason: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  xpBreakdown: {
    gap: 4,
  },
  xpLine: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  xpTotal: {
    fontSize: 14,
    fontWeight: '800',
  },
  unlockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
  },
  unlockBannerText: {
    fontSize: 13,
    fontWeight: '800',
  },
  badgeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
