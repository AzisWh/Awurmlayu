import React, { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { ApiError } from '../../api/client';
import { useRankedRouteDetail } from '../../hooks/useRanked';
import { useRunRecorderStore } from '../../stores/useRunRecorderStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { RuleRow } from '../../components/PlayOnPrimitives';
import { Badge, Button, StateBox } from '../../components/UiPrimitives';
import { RouteMap } from '../../components/RouteMap';
import { formatPace } from '../../utils/format';
import { getTierMeta } from '../../utils/ranked';
import type { RecordStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RecordStackParamList, 'RoutePreview'>;

export function RoutePreviewScreen({ route, navigation }: Props) {
  const { routeId, routeName } = route.params;
  const colors = useThemeStore((s) => s.colors);
  const configureSession = useRunRecorderStore((s) => s.configureSession);

  const detailQuery = useRankedRouteDetail(routeId);

  useEffect(() => {
    navigation.setOptions({ title: routeName });
  }, [navigation, routeName]);

  if (detailQuery.isLoading) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <StateBox
            kind="loading"
            title="Loading route track"
            description="Fetching road-snapped map coordinates for this Semarang course."
          />
        </View>
      </AppBackdrop>
    );
  }

  const item = detailQuery.data;
  if (detailQuery.error || !item) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <StateBox
            kind="error"
            title="Could not load route"
            description={
              detailQuery.error instanceof ApiError
                ? detailQuery.error.firstError()
                : detailQuery.error?.message || 'Route not found.'
            }
            actionLabel="Retry"
            onAction={() => void detailQuery.refetch()}
          />
        </View>
      </AppBackdrop>
    );
  }

  const tierMeta = getTierMeta(item.tier);
  const firstClearBonus = Math.round(item.xp_reward * 0.5);

  const handleStartRoute = () => {
    if (item.is_locked) {
      Alert.alert(
        'Pace Willi Locked',
        'Complete 1 Hard Ranked run or reach Level 5 (1,200 XP) to unlock Pace Willi routes.',
      );
      return;
    }

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    configureSession({
      runMode: 'ranked',
      rankedTier: item.tier,
      activeRoute: item,
    });
    navigation.navigate('RecordRun');
  };

  return (
    <AppBackdrop>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Keep our real OpenFreeMap / MapLibre road-snapped map untouched */}
        <View style={styles.mapHero}>
          <RouteMap
            points={[]}
            guidePoints={item.route_points}
            pinLabel={item.start_location_name}
            edgeToEdge
            bottomPadding={24}
          />
        </View>

        <View style={styles.body}>
          <View style={{ gap: 4 }}>
            <View style={styles.rowBetween}>
              <Text style={[TYPE.captionStrong, { color: colors.accentText }]}>
                {tierMeta.label} tier · {item.city}
              </Text>
              {item.is_completed ? (
                <Badge label="Cleared" tone="inverse" />
              ) : item.is_locked ? (
                <Badge label="Locked" tone="danger" />
              ) : null}
            </View>
            <Text style={[TYPE.headingScreen, { color: colors.ink }]}>{item.name}</Text>
            <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
              Start at {item.start_location_name}
            </Text>
          </View>

          {/* 3-Column Editorial Stat Row */}
          <View style={[styles.statsRow, { borderColor: colors.border }]}>
            <View style={styles.statCol}>
              <Text
                style={[
                  TYPE.headingSection,
                  { color: colors.ink, fontVariant: ['tabular-nums'] },
                ]}
              >
                {item.distance_km.toFixed(1)}
              </Text>
              <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>km</Text>
            </View>
            <View style={styles.statCol}>
              <Text
                style={[
                  TYPE.headingSection,
                  { color: colors.ink, fontVariant: ['tabular-nums'] },
                ]}
              >
                +{item.estimated_elevation_meters}
              </Text>
              <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>m elev</Text>
            </View>
            <View style={styles.statCol}>
              <Text
                style={[
                  TYPE.headingSection,
                  { color: colors.accentText, fontVariant: ['tabular-nums'] },
                ]}
              >
                +{item.xp_reward}
              </Text>
              <Text style={[TYPE.captionUnit, { color: colors.inkMuted }]}>
                {item.is_completed ? 'base XP' : `base XP, +${firstClearBonus} first`}
              </Text>
            </View>
          </View>

          <Text style={[TYPE.body, { color: colors.inkMuted }]}>{item.description}</Text>

          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            <RuleRow value="90%" description="of route distance covered via live GPS" />
            <RuleRow
              value="75%"
              description="of checkpoints passed within 80 m of the guide line"
              isLast={!item.target_pace_sec_per_km}
            />
            {item.target_pace_sec_per_km ? (
              <RuleRow
                value={formatPace(item.target_pace_sec_per_km)}
                description="suggested boss pace target for this course"
                isLast
              />
            ) : null}
          </View>

          <Button
            label={item.is_locked ? 'Unlock Pace Willi to run' : 'Start this route'}
            arrow={!item.is_locked}
            variant={item.is_locked ? 'quiet' : 'primary'}
            onPress={handleStartRoute}
          />
        </View>
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 120,
  },
  mapHero: {
    height: 300,
    width: '100%',
    position: 'relative',
  },
  body: {
    padding: 16,
    gap: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 14,
    gap: 10,
  },
  statCol: {
    flex: 1,
    gap: 2,
  },
});
