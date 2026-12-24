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
import { RADIUS } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { AccentHeroCard, SharpChip } from '../../components/PlayOnPrimitives';
import { StateBox } from '../../components/UiPrimitives';
import {
  deviceTimezone,
  formatDateTime,
  formatPace,
  formatStopwatch,
} from '../../utils/format';
import { formatTierLabel } from '../../utils/ranked';
import type { ActivitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<ActivitiesStackParamList, 'ActivitiesList'>;

export function ActivitiesScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const defaultCommunityId = user?.community_memberships[0]?.community_id ?? null;

  const [source, setSource] = useState<ActivitySourceFilter>('');
  const { data: items = [], isLoading, isRefetching, error, refetch } = useActivities(source);
  const importGpx = useImportGpxMutation();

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
            <View style={{ gap: 16, marginBottom: 4 }}>
              <View style={styles.topRow}>
                <Text style={[TYPE.headingPage, { color: colors.ink }]}>My runs</Text>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    void handleImportGpx();
                  }}
                  disabled={importGpx.isPending}
                  style={({ pressed }) => [
                    styles.importBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: importGpx.isPending ? 0.55 : pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons name="cloud-upload-outline" size={16} color={colors.ink} />
                  <Text style={[TYPE.labelSmall, { color: colors.ink }]}>
                    {importGpx.isPending ? 'Importing...' : 'Import GPX'}
                  </Text>
                </Pressable>
              </View>

              {/* Orange Total Card */}
              <AccentHeroCard showArcs={false} style={styles.totalCard}>
                <View style={{ gap: 2 }}>
                  <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
                    Total distance
                  </Text>
                  <View style={styles.totalNumRow}>
                    <Text style={[TYPE.displayTotal, { color: colors.accentFg }]}>
                      {isLoading ? '--' : summary.totalKm}
                    </Text>
                    <Text style={[TYPE.captionUnit, { color: colors.accentFg, marginBottom: 8 }]}>
                      km
                    </Text>
                  </View>
                </View>

                <View style={styles.totalSubRow}>
                  <View style={styles.totalSubCol}>
                    <Text
                      style={[
                        TYPE.headingCard,
                        { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                      ]}
                    >
                      {isLoading ? '-' : summary.count}
                    </Text>
                    <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>runs</Text>
                  </View>
                  <View style={styles.totalSubCol}>
                    <Text
                      style={[
                        TYPE.headingCard,
                        { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                      ]}
                    >
                      {isLoading
                        ? '--:--'
                        : formatPace(summary.avgPace).replace(' /km', '')}
                    </Text>
                    <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>
                      average pace per km
                    </Text>
                  </View>
                </View>
              </AccentHeroCard>

              {/* Sharp Filter Chips */}
              <View style={styles.filterRow}>
                {(
                  [
                    { value: '', label: 'All' },
                    { value: 'gps', label: 'GPS' },
                    { value: 'gpx', label: 'GPX' },
                    { value: 'manual', label: 'Manual' },
                  ] as { value: ActivitySourceFilter; label: string }[]
                ).map((opt) => (
                  <SharpChip
                    key={opt.value || 'all'}
                    label={opt.label}
                    active={source === opt.value}
                    onPress={() => setSource(opt.value)}
                  />
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <StateBox
                kind="loading"
                title="Loading runs"
                description="Fetching your recorded running activities."
              />
            ) : error ? (
              <StateBox
                kind="error"
                title="Could not load runs"
                description={
                  error instanceof ApiError
                    ? error.firstError()
                    : error.message || 'Could not load activities.'
                }
                actionLabel="Retry"
                onAction={() => void refetch()}
              />
            ) : (
              <StateBox
                kind="empty"
                title="No runs yet"
                description="Tap Record to track your first live GPS run or import a .gpx file."
                showWatermark
              />
            )
          }
          renderItem={({ item }) => {
            const paceShort = formatPace(item.average_pace_sec_per_km).replace(' /km', '');
            return (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  navigation.navigate('ActivityDetail', {
                    activityId: item.id,
                    activityTitle: item.title,
                  });
                }}
                style={({ pressed }) => [
                  styles.runRow,
                  {
                    borderBottomColor: colors.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text numberOfLines={1} style={[TYPE.headingItem, { color: colors.ink, flex: 1 }]}>
                    {item.title}
                  </Text>
                  <View style={styles.sourceTagRow}>
                    {item.run_mode === 'ranked' && item.ranked_completed ? (
                      <Text style={[TYPE.captionStrong, { color: colors.accentText }]}>
                        {formatTierLabel(item.ranked_tier)} +{item.xp_earned ?? 0} XP
                      </Text>
                    ) : null}
                    <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>
                      {item.source.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.rowBetween}>
                  <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                    {formatDateTime(item.starts_at, item.timezone)}
                  </Text>
                  {item.community_name ? (
                    <Text numberOfLines={1} style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                      {item.community_name}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.runMetricsRow}>
                  <Text
                    style={[
                      TYPE.headingItem,
                      { color: colors.ink, flex: 1, fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    {item.distance_km.toFixed(2)}{' '}
                    <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>km</Text>
                  </Text>
                  <Text
                    style={[
                      TYPE.headingItem,
                      { color: colors.ink, flex: 1, fontVariant: ['tabular-nums'] },
                    ]}
                  >
                    {formatStopwatch(item.moving_time_seconds)}
                  </Text>
                  <Text
                    style={[
                      TYPE.headingItem,
                      {
                        color: colors.ink,
                        flex: 1,
                        textAlign: 'right',
                        fontVariant: ['tabular-nums'],
                      },
                    ]}
                  >
                    {paceShort}{' '}
                    <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>/km</Text>
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  importBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  totalCard: {
    gap: 14,
  },
  totalNumRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
  },
  totalSubRow: {
    flexDirection: 'row',
    gap: 28,
  },
  totalSubCol: {
    gap: 1,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  runRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sourceTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  runMetricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 6,
  },
});
