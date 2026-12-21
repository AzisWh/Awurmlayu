import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useActivities, useImportGpxMutation } from '../../hooks/useActivities';
import type { ActivitySourceFilter } from '../../services/activityService';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import {
  deviceTimezone,
  formatDateTime,
  formatDurationLabel,
  formatPace,
} from '../../utils/format';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'ActivitiesList'>;

export function ActivitiesScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const defaultCommunityId = user?.community_memberships[0]?.community_id ?? null;

  const [source, setSource] = useState<ActivitySourceFilter>('');
  const { data: items = [], isLoading, isRefetching, error, refetch } = useActivities(source);
  const importGpx = useImportGpxMutation();

  const handleImportGpx = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['application/gpx+xml', 'application/xml', 'text/xml', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets?.length) return;

      const asset = picked.assets[0];
      if (!asset.name.toLowerCase().endsWith('.gpx')) {
        Alert.alert('GPX file required', 'Select a file ending in .gpx.');
        return;
      }

      const imported = await importGpx.mutateAsync({
        uri: asset.uri,
        name: asset.name,
        timezone: deviceTimezone(),
        communityId: defaultCommunityId,
      });
      Alert.alert(
        'GPX imported',
        `${imported.title} (${imported.distance_km.toFixed(2)} km) added to your activities.`,
      );
    } catch (err) {
      Alert.alert(
        'GPX import failed',
        err instanceof ApiError ? err.firstError() : 'Could not import GPX file.',
      );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.accent}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <View style={styles.topRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heading, { color: colors.ink }]}>My runs</Text>
                <Text style={[styles.sub, { color: colors.inkMuted }]}>
                  GPS recordings, GPX imports, and manual logs
                </Text>
              </View>
              <Button
                label="Import GPX"
                icon="cloud-upload-outline"
                variant="secondary"
                compact
                loading={importGpx.isPending}
                onPress={() => void handleImportGpx()}
              />
            </View>

            <View style={styles.filterRow}>
              {(
                [
                  { value: '', label: 'All' },
                  { value: 'gps', label: 'GPS' },
                  { value: 'gpx', label: 'GPX' },
                  { value: 'manual', label: 'Manual' },
                ] as { value: ActivitySourceFilter; label: string }[]
              ).map((opt) => {
                const active = source === opt.value;
                return (
                  <Pressable
                    key={opt.value || 'all'}
                    onPress={() => setSource(opt.value)}
                    style={[
                      styles.filterPill,
                      {
                        backgroundColor: active ? colors.accent : colors.surface,
                        borderColor: active ? colors.accent : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: active ? colors.accentFg : colors.ink,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <Card>
              <StateBox
                kind="loading"
                title="Loading runs"
                description="Fetching your recorded running activities."
              />
            </Card>
          ) : error ? (
            <Card>
              <StateBox
                kind="error"
                title="Could not load activities"
                description={
                  error instanceof ApiError
                    ? error.firstError()
                    : error.message || 'Could not load activities.'
                }
                actionLabel="Retry"
                onAction={() => void refetch()}
              />
            </Card>
          ) : (
            <Card>
              <StateBox
                kind="empty"
                title="No running activities yet"
                description="Record your first GPS run from the Record tab or import a .gpx file from your watch."
              />
            </Card>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate('ActivityDetail', {
                activityId: item.id,
                activityTitle: item.title,
              })
            }
            style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
          >
            <Card style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.itemTitle, { color: colors.ink }]}>{item.title}</Text>
                  <Text style={[styles.dateText, { color: colors.inkMuted }]}>
                    {formatDateTime(item.starts_at, item.timezone)}
                  </Text>
                </View>
                <Badge
                  label={item.source.toUpperCase()}
                  tone={
                    item.source === 'gps' ? 'accent' : item.source === 'gpx' ? 'success' : 'neutral'
                  }
                />
              </View>

              <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
                <View style={styles.statCol}>
                  <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Distance</Text>
                  <Text style={[styles.statVal, { color: colors.ink }]}>
                    {item.distance_km.toFixed(2)} km
                  </Text>
                </View>
                <View style={styles.statCol}>
                  <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Time</Text>
                  <Text style={[styles.statVal, { color: colors.ink }]}>
                    {formatDurationLabel(item.moving_time_seconds)}
                  </Text>
                </View>
                <View style={styles.statCol}>
                  <Text style={[styles.statLabel, { color: colors.inkMuted }]}>Pace</Text>
                  <Text style={[styles.statVal, { color: colors.ink }]}>
                    {formatPace(item.average_pace_sec_per_km)}
                  </Text>
                </View>
              </View>

              {item.community_name ? (
                <View style={styles.clubLine}>
                  <Ionicons name="people-outline" size={14} color={colors.accentSoftInk} />
                  <Text style={[styles.clubText, { color: colors.accentSoftInk }]}>
                    {item.community_name}
                  </Text>
                </View>
              ) : null}
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
  },
  sub: {
    fontSize: 13,
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 12,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 10,
    gap: 8,
  },
  statCol: { flex: 1 },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  clubLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clubText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
