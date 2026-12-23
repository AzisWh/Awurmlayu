import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync as requestMediaLibraryPermissionsAsync } from 'expo-media-library';
import * as Haptics from 'expo-haptics';
import { captureRef } from 'react-native-view-shot';
import { Ionicons } from '@expo/vector-icons';
import type { RunningActivityDto } from '../../types/api';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { Button, Card } from '../../components/UiPrimitives';
import { RouteSvgPath } from '../../components/RouteSvgPath';
import { formatDateTime, formatDurationLabel, formatPace } from '../../utils/format';
import { formatTierLabel, getTierMeta } from '../../utils/ranked';

type TemplateId = 'photo' | 'sticker' | 'dark';
type AspectId = 'story' | 'square';
type TextTone = 'light' | 'dark';

interface ShareActivityScreenProps {
  route: {
    params: {
      activity: RunningActivityDto;
    };
  };
}

const SCREEN_WIDTH = Dimensions.get('window').width;

export function ShareActivityScreen({ route }: ShareActivityScreenProps) {
  const { activity } = route.params;
  const colors = useThemeStore((s) => s.colors);

  const [template, setTemplate] = useState<TemplateId>('dark');
  const [aspect, setAspect] = useState<AspectId>('story');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [showRoute, setShowRoute] = useState(true);
  const [textTone, setTextTone] = useState<TextTone>('light');
  const [exporting, setExporting] = useState<'share' | 'save' | null>(null);

  const captureContainerRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const points = activity.route_points ?? [];
  const hasRoute = points.length >= 2;
  const isRankedCompleted = activity.run_mode === 'ranked' && !!activity.ranked_completed;
  const tierMeta = getTierMeta(activity.ranked_tier);

  const previewWidth = Math.min(SCREEN_WIDTH - 48, 320);
  const previewHeight = aspect === 'story' ? Math.round(previewWidth * (16 / 9) * 0.78) : previewWidth;

  const fgPrimary = template === 'dark' ? '#F8FAFC' : textTone === 'light' ? '#FFFFFF' : '#111827';
  const fgMuted =
    template === 'dark'
      ? 'rgba(248, 250, 252, 0.72)'
      : textTone === 'light'
        ? 'rgba(255, 255, 255, 0.78)'
        : 'rgba(17, 24, 39, 0.72)';
  const routeStroke =
    template === 'sticker'
      ? textTone === 'light'
        ? '#FFFFFF'
        : '#111827'
      : '#FF5A1F';

  const elevationLabel = useMemo(() => {
    if (activity.elevation_gain_meters === null || activity.elevation_gain_meters === undefined) {
      return '0 m';
    }
    return `+${Math.round(activity.elevation_gain_meters)} m`;
  }, [activity.elevation_gain_meters]);

  const pickPhotoFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photo access required', 'Allow Photos access to pick a background photo.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: aspect === 'story' ? [9, 16] : [1, 1],
      quality: 0.92,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setPhotoUri(result.assets[0].uri);
      setTemplate('photo');
    }
  };

  const takePhotoWithCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access required', 'Allow Camera access to take a post-run photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: aspect === 'story' ? [9, 16] : [1, 1],
      quality: 0.92,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      setPhotoUri(result.assets[0].uri);
      setTemplate('photo');
    }
  };

  const captureCardPng = async (): Promise<string> => {
    if (!captureContainerRef.current) {
      throw new Error('Preview is not ready yet.');
    }
    const rawUri = await captureRef(captureContainerRef as Parameters<typeof captureRef>[0], {
      format: 'png',
      quality: 1,
      result: 'tmpfile',
    });
    return rawUri.startsWith('file://') ? rawUri : `file://${rawUri}`;
  };

  const handleShare = async () => {
    try {
      setExporting('share');
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const uri = await captureCardPng();
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert('Sharing unavailable', 'System share sheet is not available on this device.');
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: `Share ${activity.title}`,
        UTI: 'public.png',
      });
    } catch (err) {
      Alert.alert('Share failed', err instanceof Error ? err.message : 'Could not export share card.');
    } finally {
      setExporting(null);
    }
  };

  const handleSaveToPhotos = async () => {
    let capturedUri: string | null = null;
    try {
      setExporting('save');
      const perm = await requestMediaLibraryPermissionsAsync(true);
      if (!perm.granted) {
        Alert.alert('Photos permission required', 'Allow adding to Photos to save your run card.');
        return;
      }
      capturedUri = await captureCardPng();
      await Asset.create(capturedUri);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        'Saved to Photos',
        template === 'sticker'
          ? 'Transparent PNG sticker saved. Paste it over any Instagram Story or video.'
          : 'Your Playon activity card was saved to your photo library.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save directly to Photos.';
      if (capturedUri) {
        const fallbackUri = capturedUri;
        Alert.alert('Could not save directly', `${msg}\n\nYou can still tap "Save Image" in the iOS Share Sheet.`, [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Share Sheet',
            onPress: () => {
              void Sharing.shareAsync(fallbackUri, {
                mimeType: 'image/png',
                UTI: 'public.png',
              });
            },
          },
        ]);
      } else {
        Alert.alert('Save failed', msg);
      }
    } finally {
      setExporting(null);
    }
  };

  return (
    <AppBackdrop>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Template Selector */}
        <View style={styles.segmentRow}>
          {(
            [
              { id: 'dark', label: 'Dark Card', icon: 'contrast-outline' },
              { id: 'photo', label: 'Photo Poster', icon: 'image-outline' },
              { id: 'sticker', label: 'Transparent', icon: 'sparkles-outline' },
            ] as const
          ).map((item) => {
            const active = template === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  void Haptics.selectionAsync();
                  setTemplate(item.id);
                }}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={16}
                  color={active ? colors.accentFg : colors.inkMuted}
                />
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? colors.accentFg : colors.ink },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Live Share Card Canvas */}
        <View style={styles.previewStage}>
          <View
            style={[
              styles.previewFrame,
              {
                width: previewWidth,
                height: previewHeight,
                borderColor: colors.border,
                backgroundColor: template === 'sticker' ? '#1E2430' : '#0B0C0F',
              },
            ]}
          >
            {/* Visual checkerboard behind Transparent Sticker so alpha is obvious, excluded from captureRef */}
            {template === 'sticker' ? (
              <View pointerEvents="none" style={styles.checkerBackdrop}>
                <Text style={styles.checkerHint}>TRANSPARENT PNG PREVIEW</Text>
              </View>
            ) : null}

            {/* Captured View (transparent background when template === 'sticker') */}
            <View
              ref={captureContainerRef}
              collapsable={false}
              style={[
                styles.captureSurface,
                {
                  width: previewWidth,
                  height: previewHeight,
                  backgroundColor:
                    template === 'sticker'
                      ? 'transparent'
                      : template === 'photo'
                        ? '#0E1117'
                        : '#0B0D14',
                },
              ]}
            >
              {/* Background Layer */}
              {template === 'dark' ? (
                <LinearGradient
                  colors={['#111827', '#0B0D14', '#1F1410']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.fillLayer}
                />
              ) : null}

              {template === 'photo' ? (
                <>
                  {photoUri ? (
                    <Image source={{ uri: photoUri }} style={styles.fillLayer} resizeMode="cover" />
                  ) : (
                    <LinearGradient
                      colors={['#1E293B', '#0F172A']}
                      style={styles.fillLayer}
                    />
                  )}
                  <LinearGradient
                    colors={[
                      'rgba(8, 10, 14, 0.56)',
                      'rgba(8, 10, 14, 0.16)',
                      'rgba(8, 10, 14, 0.82)',
                    ]}
                    locations={[0, 0.45, 1]}
                    style={styles.fillLayer}
                  />
                </>
              ) : null}

              {/* Foreground Content */}
              <View style={styles.cardInner}>
                {/* Header: Playon brand + optional Ranked badge */}
                <View style={styles.cardHeader}>
                  <View style={styles.brandRow}>
                    <View style={styles.brandDot} />
                    <Text style={[styles.brandWord, { color: fgPrimary }]}>PLAYON</Text>
                  </View>
                  {isRankedCompleted ? (
                    <View
                      style={[
                        styles.rankedPill,
                        { backgroundColor: tierMeta.accentColor },
                      ]}
                    >
                      <Text style={styles.rankedPillText}>
                        RANKED · {formatTierLabel(activity.ranked_tier).toUpperCase()}
                        {activity.xp_earned ? ` +${activity.xp_earned} XP` : ''}
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.dateChip, { color: fgMuted }]}>
                      {formatDateTime(activity.starts_at, activity.timezone)}
                    </Text>
                  )}
                </View>

                {/* Middle: Crisp SVG Vector Route Track */}
                <View style={styles.routeStage}>
                  {showRoute && hasRoute ? (
                    <RouteSvgPath
                      points={points}
                      width={previewWidth - 44}
                      height={aspect === 'story' ? Math.round(previewHeight * 0.42) : Math.round(previewHeight * 0.36)}
                      strokeColor={routeStroke}
                      glowColor={template === 'sticker' ? undefined : '#FF5A1F'}
                      strokeWidth={template === 'dark' ? 4.5 : 4}
                      padding={14}
                      showEndpoints={template !== 'sticker'}
                    />
                  ) : template === 'photo' && !photoUri ? (
                    <View style={styles.emptyPhotoHint}>
                      <Ionicons name="camera-outline" size={28} color="rgba(255,255,255,0.65)" />
                      <Text style={styles.emptyPhotoHintText}>
                        Tap Camera or Gallery below to add your run photo
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Footer: Title + Strava/Garmin 4-metric telemetry block */}
                <View style={styles.cardFooter}>
                  <View style={{ gap: 2 }}>
                    <Text numberOfLines={1} style={[styles.runTitle, { color: fgPrimary }]}>
                      {activity.title}
                    </Text>
                    {activity.recommended_route_name ? (
                      <Text numberOfLines={1} style={[styles.routeSub, { color: fgMuted }]}>
                        {activity.recommended_route_name}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.statsGrid}>
                    <View style={styles.statCell}>
                      <Text style={[styles.statLabel, { color: fgMuted }]}>DISTANCE</Text>
                      <Text style={[styles.statHero, { color: fgPrimary }]}>
                        {activity.distance_km.toFixed(2)}{' '}
                        <Text style={styles.statUnit}>km</Text>
                      </Text>
                    </View>
                    <View style={styles.statCell}>
                      <Text style={[styles.statLabel, { color: fgMuted }]}>AVG PACE</Text>
                      <Text style={[styles.statHero, { color: fgPrimary }]}>
                        {formatPace(activity.average_pace_sec_per_km)}
                      </Text>
                    </View>
                    <View style={styles.statCell}>
                      <Text style={[styles.statLabel, { color: fgMuted }]}>TIME</Text>
                      <Text style={[styles.statSecondary, { color: fgPrimary }]}>
                        {formatDurationLabel(activity.moving_time_seconds)}
                      </Text>
                    </View>
                    <View style={styles.statCell}>
                      <Text style={[styles.statLabel, { color: fgMuted }]}>ELEV GAIN</Text>
                      <Text style={[styles.statSecondary, { color: fgPrimary }]}>
                        {elevationLabel}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Photo Actions (shown for Photo Poster or quick switch) */}
        <Card style={{ gap: 12 }}>
          <Text style={[styles.sectionTitle, { color: colors.inkMuted }]}>BACKGROUND PHOTO</Text>
          <View style={styles.actionRow}>
            <Button
              label="Camera"
              icon="camera-outline"
              variant="secondary"
              compact
              onPress={() => void takePhotoWithCamera()}
              style={{ flex: 1 }}
            />
            <Button
              label="Gallery"
              icon="images-outline"
              variant="secondary"
              compact
              onPress={() => void pickPhotoFromLibrary()}
              style={{ flex: 1 }}
            />
            {photoUri ? (
              <Button
                label="Clear"
                icon="close-outline"
                variant="ghost"
                compact
                onPress={() => setPhotoUri(null)}
              />
            ) : null}
          </View>
        </Card>

        {/* Layout & Element Toggles */}
        <Card style={{ gap: 12 }}>
          <Text style={[styles.sectionTitle, { color: colors.inkMuted }]}>CUSTOMIZE CARD</Text>

          <View style={styles.toggleRow}>
            <Text style={[styles.toggleLabel, { color: colors.ink }]}>Aspect ratio</Text>
            <View style={styles.pillPair}>
              {(['story', 'square'] as const).map((a) => {
                const active = aspect === a;
                return (
                  <Pressable
                    key={a}
                    onPress={() => setAspect(a)}
                    style={[
                      styles.miniPill,
                      {
                        backgroundColor: active ? colors.accent : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: active ? colors.accentFg : colors.ink,
                      }}
                    >
                      {a === 'story' ? '9:16 Story' : '1:1 Square'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {hasRoute ? (
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: colors.ink }]}>Route map track</Text>
              <Pressable
                onPress={() => setShowRoute((v) => !v)}
                style={[
                  styles.miniPill,
                  { backgroundColor: showRoute ? colors.accent : colors.surfaceMuted },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '800',
                    color: showRoute ? colors.accentFg : colors.ink,
                  }}
                >
                  {showRoute ? 'Visible' : 'Hidden'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {template !== 'dark' ? (
            <View style={styles.toggleRow}>
              <Text style={[styles.toggleLabel, { color: colors.ink }]}>Overlay ink</Text>
              <View style={styles.pillPair}>
                {(['light', 'dark'] as const).map((tone) => {
                  const active = textTone === tone;
                  return (
                    <Pressable
                      key={tone}
                      onPress={() => setTextTone(tone)}
                      style={[
                        styles.miniPill,
                        { backgroundColor: active ? colors.accent : colors.surfaceMuted },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '800',
                          color: active ? colors.accentFg : colors.ink,
                        }}
                      >
                        {tone === 'light' ? 'Light text' : 'Dark text'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </Card>

        {/* Export Actions */}
        <View style={styles.exportRow}>
          <Button
            label={exporting === 'save' ? 'Saving...' : 'Save to Photos'}
            icon="download-outline"
            variant="secondary"
            loading={exporting === 'save'}
            disabled={exporting !== null}
            onPress={() => void handleSaveToPhotos()}
            style={{ flex: 1 }}
          />
          <Button
            label={exporting === 'share' ? 'Preparing...' : 'Share Run'}
            icon="share-outline"
            variant="primary"
            loading={exporting === 'share'}
            disabled={exporting !== null}
            onPress={() => void handleShare()}
            style={{ flex: 1 }}
          />
        </View>
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 118,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  segmentLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  previewStage: {
    alignItems: 'center',
  },
  previewFrame: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  checkerBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkerHint: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.2)',
  },
  captureSurface: {
    position: 'relative',
    overflow: 'hidden',
  },
  fillLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cardInner: {
    flex: 1,
    padding: 20,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#FF5A1F',
  },
  brandWord: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  dateChip: {
    fontSize: 10,
    fontWeight: '700',
  },
  rankedPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rankedPillText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  routeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPhotoHint: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  emptyPhotoHintText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  cardFooter: {
    gap: 12,
  },
  runTitle: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  routeSub: {
    fontSize: 11,
    fontWeight: '700',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  statCell: {
    width: '50%',
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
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
  statSecondary: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  pillPair: {
    flexDirection: 'row',
    gap: 6,
  },
  miniPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
  },
});
