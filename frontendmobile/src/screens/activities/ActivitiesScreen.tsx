import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useActivities, useImportGpxMutation } from '../../hooks/useActivities';
import type { ActivitySourceFilter } from '../../services/activityService';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import {
  deviceTimezone,
  formatDateTime,
  formatDurationLabel,
  formatPace,
} from '../../utils/format';
import { formatTierLabel, getTierMeta } from '../../utils/ranked';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'ActivitiesList'>;

export function ActivitiesScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const defaultCommunityId = user?.community_memberships[0]?.community_id ?? null;

  const [source, setSource] = useState<ActivitySourceFilter>('');
  const { data: items = [], isLoading, isRefetching, error, refetch } = useActivities(source);
  const importGpx = useImportGpxMutation();

  // Strictly derived from real fetched runs (zero fabricated stats)
  const summary = useMemo(() => {
    const totalMeters = items.reduce((acc, a) => acc + a.distance_meters, 0);
    const totalMoving = items.reduce((acc, a) => acc + a.moving_time_seconds, 0);
    const avgPace =
      totalMeters >= 10 && totalMoving > 0 ? totalMoving / (totalMeters / 1000) : null;
    return {
      count: items.length,
      totalKm: (totalMeters / 1000).toFixed(2),
      avgPace,
    };
  }, [items]);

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
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    <AppBackdrop>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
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
            <View style={{ gap: 14, marginBottom: 4 }}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>
                    ACTIVITY LOG
                  </Text>
                  <Text style={[styles.heading, { color: colors.ink }]}>My runs</Text>
                </View>
                <Button
                  label="Import GPX"
                  icon="cloud-upload-outline"
                  variant="glass"
                  compact
                  loading={importGpx.isPending}
                  onPress={() => void handleImportGpx()}
                />
              </View>

              <GlassSurface style={styles.summaryGlass} contentStyle={styles.summaryRow}>
                <View style={styles.summaryCol}>
                  <Text style={[styles.summaryLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
                  <Text style={[styles.summaryVal, { color: colors.ink }]}>
                    {summary.totalKm} <Text style={styles.summaryUnit}>km</Text>
                  </Text>
                </View>
                <View style={[styles.summaryDivider, { backgroundColor: colors.glassBorder }]} />
                <View style={styles.summaryColSmall}>
                  <Text style={[styles.summaryLabel, { color: colors.inkMuted }]}>RUNS</Text>
                  <Text style={[styles.summaryVal, { color: colors.accent }]}>
                    {summary.count}
                  </Text>
                </View>
                <View style={[styles.summaryDivider, { backgroundColor: colors.glassBorder }]} />
                <View style={styles.summaryCol}>
                  <Text style={[styles.summaryLabel, { color: colors.inkMuted }]}>AVG PACE</Text>
                  <Text style={[styles.summaryVal, { color: colors.ink }]}>
                    {formatPace(summary.avgPace)}
                  </Text>
                </View>
              </GlassSurface>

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
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setSource(opt.value);
                      }}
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
                          fontWeight: '800',
                          color: active ? colors.accentFg : colors.inkMuted,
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
                  description="Tap Record to track your first live GPS run or import a .gpx file."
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
              style={({ pressed }) => ({ opacity: pressed ? 0.86 : 1 })}
            >
              <Card style={{ gap: 12 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={[styles.itemTitle, { color: colors.ink }]}>{item.title}</Text>
                    <Text style={[styles.dateText, { color: colors.inkMuted }]}>
                      {formatDateTime(item.starts_at, item.timezone)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    {item.run_mode === 'ranked' && item.ranked_completed ? (
                      <Badge
                        label={`${formatTierLabel(item.ranked_tier).toUpperCase()} +${item.xp_earned ?? 0} XP`}
                        tone={getTierMeta(item.ranked_tier).badgeTone}
                      />
                    ) : null}
                    <Badge
                      label={item.source.toUpperCase()}
                      tone={
                        item.source === 'gps' ? 'volt' : item.source === 'gpx' ? 'accent' : 'neutral'
                      }
                    />
                  </View>
                </View>

                <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
                  <View style={styles.statCol}>
                    <Text style={[styles.statLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
                    <Text style={[styles.statHero, { color: colors.ink }]}>
                      {item.distance_km.toFixed(2)} <Text style={styles.statUnit}>km</Text>
                    </Text>
                  </View>
                  <View style={styles.statCol}>
                    <Text style={[styles.statLabel, { color: colors.inkMuted }]}>TIME</Text>
                    <Text style={[styles.statVal, { color: colors.ink }]}>
                      {formatDurationLabel(item.moving_time_seconds)}
                    </Text>
                  </View>
                  <View style={styles.statCol}>
                    <Text style={[styles.statLabel, { color: colors.inkMuted }]}>PACE</Text>
                    <Text style={[styles.statVal, { color: colors.accentSoftInk }]}>
                      {formatPace(item.average_pace_sec_per_km)}
                    </Text>
                  </View>
                </View>

                {item.community_name ? (
                  <View style={styles.clubLine}>
                    <Ionicons name="people" size={13} color={colors.voltSoftInk} />
                    <Text style={[styles.clubText, { color: colors.voltSoftInk }]}>
                      {item.community_name}
                    </Text>
                  </View>
                ) : null}
              </Card>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 118,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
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
  summaryGlass: {
    borderRadius: 22,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  summaryCol: {
    flex: 1,
  },
  summaryColSmall: {
    width: 62,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 30,
    marginHorizontal: 10,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryVal: {
    fontSize: 18,
    fontWeight: '900',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
  summaryUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    minHeight: 38,
    paddingHorizontal: 15,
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
    fontSize: 17,
    fontWeight: '800',
  },
  dateText: {
    fontSize: 12,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 8,
  },
  statCol: { flex: 1 },
  statLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  statHero: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    fontSize: 12,
    fontWeight: '700',
  },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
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
