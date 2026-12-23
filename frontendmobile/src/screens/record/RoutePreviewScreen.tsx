import React, { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useRankedRouteDetail } from '../../hooks/useRanked';
import { useRunRecorderStore } from '../../stores/useRunRecorderStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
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
          <Card>
            <StateBox
              kind="loading"
              title="Loading route track"
              description="Fetching road-snapped map coordinates for this Semarang course."
            />
          </Card>
        </View>
      </AppBackdrop>
    );
  }

  const item = detailQuery.data;
  if (detailQuery.error || !item) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <Card>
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
          </Card>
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
        {/* Interactive MapLibre Road-Snapped Track Preview */}
        <View style={styles.mapHero}>
          <RouteMap
            points={[]}
            guidePoints={item.route_points}
            pinLabel={item.start_location_name}
            edgeToEdge
            bottomPadding={92}
          />
          <View style={styles.mapOverlay}>
            <GlassSurface style={styles.overlayPill} contentStyle={styles.overlayContent}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.overlayLabel, { color: colors.inkMuted }]}>DISTANCE</Text>
                <Text style={[styles.overlayHero, { color: colors.ink }]}>
                  {item.distance_km.toFixed(2)} km
                </Text>
              </View>
              <View style={[styles.overlayDivider, { backgroundColor: colors.glassBorder }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.overlayLabel, { color: colors.inkMuted }]}>ELEV GAIN</Text>
                <Text style={[styles.overlayHero, { color: tierMeta.accentColor }]}>
                  +{item.estimated_elevation_meters}m
                </Text>
              </View>
              <View style={[styles.overlayDivider, { backgroundColor: colors.glassBorder }]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.overlayLabel, { color: colors.inkMuted }]}>BASE XP</Text>
                <Text style={[styles.overlayHero, { color: colors.accent }]}>
                  +{item.xp_reward}
                </Text>
              </View>
            </GlassSurface>
          </View>
        </View>

        <View style={styles.body}>
          <Card style={{ gap: 12 }}>
            <View style={styles.rowBetween}>
              <Badge label={`${tierMeta.label.toUpperCase()} TIER`} tone={tierMeta.badgeTone} />
              {item.is_completed ? (
                <Badge label="CLEARED" tone="volt" />
              ) : item.is_locked ? (
                <Badge label="LOCKED" tone="danger" />
              ) : (
                <Badge label={`+${firstClearBonus} FIRST-CLEAR XP`} tone="accent" />
              )}
            </View>

            <Text style={[styles.title, { color: colors.ink }]}>{item.name}</Text>
            <Text style={[styles.description, { color: colors.inkMuted }]}>
              {item.description}
            </Text>

            <View style={[styles.infoList, { borderTopColor: colors.border }]}>
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={16} color={colors.accentSoftInk} />
                <Text style={[styles.infoText, { color: colors.ink }]}>
                  Start: {item.start_location_name}, {item.city}
                </Text>
              </View>
              {item.target_pace_sec_per_km ? (
                <View style={styles.infoRow}>
                  <Ionicons name="speedometer-outline" size={16} color={tierMeta.accentColor} />
                  <Text style={[styles.infoText, { color: colors.ink }]}>
                    Suggested Boss Pace: {formatPace(item.target_pace_sec_per_km)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.infoRow}>
                <Ionicons name="checkmark-circle-outline" size={16} color={colors.voltSoftInk} />
                <Text style={[styles.infoText, { color: colors.inkMuted }]}>
                  Ranked clear requires &gt;= 90% route distance and &gt;= 75% checkpoint match
                  (within 80m of the dashed guide line).
                </Text>
              </View>
            </View>
          </Card>

          <Button
            label={item.is_locked ? 'Unlock Pace Willi to run' : 'START THIS ROUTE'}
            icon={item.is_locked ? 'lock-closed' : 'navigate'}
            variant={item.is_locked ? 'secondary' : 'primary'}
            onPress={handleStartRoute}
          />
        </View>
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 118,
  },
  mapHero: {
    height: 340,
    width: '100%',
    position: 'relative',
  },
  mapOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 14,
  },
  overlayPill: {
    borderRadius: 20,
  },
  overlayContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  overlayDivider: {
    width: 1,
    height: 28,
    marginHorizontal: 10,
  },
  overlayLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  overlayHero: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  body: {
    padding: 16,
    gap: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
  },
  infoList: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
});
