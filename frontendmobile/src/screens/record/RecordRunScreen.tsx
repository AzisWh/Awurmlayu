import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../../api/client';
import { useCreateActivityMutation } from '../../hooks/useActivities';
import { useGpsRecorder } from '../../hooks/useGpsRecorder';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { Badge, Button, Card, TextField } from '../../components/UiPrimitives';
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
    const started = await recorder.start();
    if (!started) {
      Alert.alert(
        'Location permission required',
        'Enable "While Using the App" location access in iOS Settings to record GPS runs.',
      );
    }
  };

  const openFinishModal = () => {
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
        'Walk or run outdoors so GPS records at least 2 meters, or use "Log manual / treadmill run" for indoor workouts.',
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
      Alert.alert('Run saved', 'Your GPS run and route have been synced to Awurawurun.');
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

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.heading, { color: colors.ink }]}>Record run</Text>
            <Text style={[styles.subheading, { color: colors.inkMuted }]}>
              Live iPhone GPS tracking · $0 OpenStreetMap
            </Text>
          </View>
          <Badge
            label={
              recorder.permissionState === 'denied'
                ? 'GPS denied'
                : recorder.currentPos
                  ? recorder.gpsAccuracy
                    ? `GPS ±${Math.round(recorder.gpsAccuracy)}m`
                    : 'GPS ready'
                  : 'Locating...'
            }
            tone={
              recorder.permissionState === 'denied'
                ? 'danger'
                : recorder.currentPos
                  ? 'success'
                  : 'warning'
            }
          />
        </View>

        <RouteMap
          points={recorder.routePoints}
          currentPosition={recorder.currentPos}
          liveFollow
          height={290}
        />

        <Card style={{ gap: 14 }}>
          <View style={styles.hudGrid}>
            <View style={styles.hudCell}>
              <Text style={[styles.hudLabel, { color: colors.inkMuted }]}>Duration</Text>
              <Text style={[styles.hudValue, { color: colors.ink }]}>
                {formatStopwatch(recorder.movingSeconds)}
              </Text>
            </View>
            <View style={styles.hudCell}>
              <Text style={[styles.hudLabel, { color: colors.inkMuted }]}>Distance</Text>
              <Text style={[styles.hudValue, { color: colors.ink }]}>
                {formatDistanceKm(recorder.distanceMeters)}
              </Text>
            </View>
            <View style={styles.hudCell}>
              <Text style={[styles.hudLabel, { color: colors.inkMuted }]}>Avg pace</Text>
              <Text style={[styles.hudValue, { color: colors.ink }]}>
                {formatPace(avgPaceSecPerKm)}
              </Text>
            </View>
            <View style={styles.hudCell}>
              <Text style={[styles.hudLabel, { color: colors.inkMuted }]}>GPS points</Text>
              <Text style={[styles.hudValue, { color: colors.ink }]}>
                {recorder.routePoints.length}
              </Text>
            </View>
          </View>

          {recorder.status === 'idle' ? (
            <View style={{ gap: 10 }}>
              <Button label="Start GPS run" icon="play" onPress={() => void handleStart()} />
              <Button
                label="Log manual / treadmill run"
                variant="secondary"
                icon="create-outline"
                onPress={() => {
                  setManualTitle(defaultRunTitle());
                  setManualNotes('');
                  setManualOpen(true);
                }}
              />
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <View style={styles.controlRow}>
                {recorder.status === 'recording' ? (
                  <Button
                    label="Pause"
                    variant="secondary"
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
                  variant={recorder.status === 'paused' ? 'primary' : 'secondary'}
                  icon="flag-outline"
                  onPress={openFinishModal}
                  style={{ flex: 1 }}
                />
              </View>
              <Button label="Discard run" variant="ghost" onPress={confirmDiscard} compact />
            </View>
          )}
        </Card>

        <Text style={[styles.tipText, { color: colors.inkMuted }]}>
          Tip: Your screen stays awake during recording in Expo Go. Route points are stored on your
          phone while you run and uploaded when you tap Finish.
        </Text>
      </ScrollView>

      {/* Save GPS Run Modal */}
      <Modal
        visible={saveModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSaveModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.ink }]}>Save GPS run</Text>
            <Text style={[styles.modalSummary, { color: colors.inkMuted }]}>
              {formatDistanceKm(recorder.distanceMeters)} ·{' '}
              {formatStopwatch(recorder.movingSeconds)} · {recorder.routePoints.length} GPS points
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
              <View style={{ gap: 6 }}>
                <Text style={[styles.pickerLabel, { color: colors.ink }]}>
                  Count toward community leaderboard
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
                        fontWeight: '600',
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
                            fontWeight: '600',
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
          </View>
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
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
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
              <View style={{ gap: 6 }}>
                <Text style={[styles.pickerLabel, { color: colors.ink }]}>Community</Text>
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
                        fontWeight: '600',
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
                            fontWeight: '600',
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
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
  },
  subheading: {
    fontSize: 13,
    marginTop: 2,
  },
  hudGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
  },
  hudCell: {
    width: '50%',
  },
  hudLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  hudValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  controlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  tipText: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(19, 18, 16, 0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 20,
    gap: 14,
    paddingBottom: 34,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  modalSummary: {
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    justifyContent: 'center',
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
