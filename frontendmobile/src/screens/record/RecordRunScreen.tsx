import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import {
  defaultRunTitle,
  deviceTimezone,
  formatDistanceKm,
  formatPace,
  formatStopwatch,
} from '../../utils/format';

export function RecordRunScreen() {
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
    setSaveTitle(defaultRunTitle());
    setSaveNotes('');
    setSaveModalOpen(true);
  };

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
      await createActivity.mutateAsync({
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
      });
      setSaveModalOpen(false);
      recorder.discard();
      Alert.alert('Run saved', 'Your GPS run and route have been synced to playon-app dev.');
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
      await createActivity.mutateAsync({
        title: manualTitle.trim(),
        notes: manualNotes.trim() || null,
        source: 'manual',
        distance_meters: Math.round(km * 1000),
        moving_time_seconds: secs,
        elapsed_time_seconds: secs,
        starts_at: new Date().toISOString(),
        timezone: deviceTimezone(),
        community_id: manualCommunityId,
      });
      setManualOpen(false);
      Alert.alert('Run logged', 'Manual workout saved to your activities and club leaderboard.');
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
      ? (['rgba(11,12,15,0.78)', 'rgba(11,12,15,0.0)'] as const)
      : (['rgba(244,245,247,0.82)', 'rgba(244,245,247,0.0)'] as const);

  const bottomScrim =
    mode === 'dark'
      ? (['rgba(11,12,15,0.0)', 'rgba(11,12,15,0.85)'] as const)
      : (['rgba(244,245,247,0.0)', 'rgba(244,245,247,0.88)'] as const);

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
          ? `BG GPS ±${Math.round(recorder.gpsAccuracy ?? 0)}M`
          : recorder.gpsAccuracy
            ? `GPS ±${Math.round(recorder.gpsAccuracy)}M`
            : 'GPS LOCK'
        : 'LOCATING...';

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {/* Full-Bleed Live Vector Map */}
      <RouteMap
        points={recorder.routePoints}
        currentPosition={recorder.currentPos}
        liveFollow
        edgeToEdge
        bottomPadding={300}
      />

      {/* Subtle Top & Bottom Legibility Scrims */}
      <LinearGradient pointerEvents="none" colors={topScrim} style={styles.topScrim} />
      <LinearGradient pointerEvents="none" colors={bottomScrim} style={styles.bottomScrim} />

      {/* Floating Liquid Glass Top Chrome */}
      <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.topOverlay}>
        <View style={styles.topRow} pointerEvents="box-none">
          <GlassSurface
            interactive
            style={styles.gpsPill}
            contentStyle={styles.gpsPillContent}
          >
            <View style={[styles.gpsDot, { backgroundColor: gpsColor }]} />
            <Text style={[styles.gpsPillText, { color: colors.ink }]}>{gpsLabel}</Text>
          </GlassSurface>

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
        </View>
      </SafeAreaView>

      {/* Floating Liquid Glass Telemetry Deck */}
      <View
        pointerEvents="box-none"
        style={[styles.hudOverlay, { bottom: Math.max(insets.bottom, 12) + 74 }]}
      >
        <GlassSurface
          glassStyle="regular"
          style={styles.hudGlass}
          contentStyle={styles.hudInner}
        >
          <View style={styles.hudTopRow}>
            <View>
              <Text style={[styles.hudEyebrow, { color: colors.inkMuted }]}>MOVING TIME</Text>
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
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>PTS</Text>
              <Text style={[styles.metricVal, { color: colors.ink }]}>
                {recorder.routePoints.length}
              </Text>
            </View>
          </View>

          {recorder.status === 'idle' ? (
            <Button
              label="START GPS RUN"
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
            <Text style={[styles.modalTitle, { color: colors.ink }]}>Save GPS run</Text>
            <Text style={[styles.modalSummary, { color: colors.accentSoftInk }]}>
              {formatDistanceKm(recorder.distanceMeters)} ·{' '}
              {formatStopwatch(recorder.movingSeconds)} · {recorder.routePoints.length} GPS pts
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
    height: 360,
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
    gap: 14,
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
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: -1,
    lineHeight: 50,
    fontVariant: ['tabular-nums'],
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 12,
  },
  metricCol: {
    flex: 1,
  },
  metricColSmall: {
    width: 58,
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
    backgroundColor: 'rgba(6, 7, 10, 0.7)',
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
    fontWeight: '800',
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
});
