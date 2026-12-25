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
import {
  Asset,
  requestPermissionsAsync as requestMediaLibraryPermissionsAsync,
} from 'expo-media-library';
import * as Haptics from 'expo-haptics';
import { captureRef } from 'react-native-view-shot';
import { Ionicons } from '@expo/vector-icons';
import type { RunningActivityDto } from '../../types/api';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { FONTS, TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { SegmentedBar, SettingRow } from '../../components/PlayOnPrimitives';
import { Button } from '../../components/UiPrimitives';
import { RouteSvgPath } from '../../components/RouteSvgPath';
import { formatDateTime, formatPace, formatStopwatch } from '../../utils/format';
import { formatKalcerStamp, getKalcerVerdictPresentation } from '../../utils/kalcer';
import { formatTierLabel } from '../../utils/ranked';

type TemplateId = 'dark' | 'photo' | 'sticker';
type AspectId = 'story' | 'square';
type TextTone = 'light' | 'dark';

interface ShareActivityScreenProps {
  route: {
    params: {
      activity: RunningActivityDto;
      initialPhotoUri?: string | null;
      initialShowKalcerStamp?: boolean;
    };
  };
}

const SCREEN_WIDTH = Dimensions.get('window').width;

export function ShareActivityScreen({ route }: ShareActivityScreenProps) {
  const {
    activity,
    initialPhotoUri = null,
    initialShowKalcerStamp,
  } = route.params;
  const colors = useThemeStore((s) => s.colors);

  const hasKalcer = !!activity.kalcer;
  const [template, setTemplate] = useState<TemplateId>(initialPhotoUri ? 'photo' : 'dark');
  const [aspect, setAspect] = useState<AspectId>('story');
  const [photoUri, setPhotoUri] = useState<string | null>(initialPhotoUri);
  const [showRoute, setShowRoute] = useState(true);
  const [showKalcerStamp, setShowKalcerStamp] = useState<boolean>(
    initialShowKalcerStamp ?? hasKalcer,
  );
  const [textTone, setTextTone] = useState<TextTone>('light');
  const [exporting, setExporting] = useState<'share' | 'save' | null>(null);

  const captureContainerRef = useRef<React.ComponentRef<typeof View> | null>(null);

  const points = activity.route_points ?? [];
  const hasRoute = points.length >= 2;
  const isRankedCompleted = activity.run_mode === 'ranked' && !!activity.ranked_completed;

  const previewWidth = Math.min(SCREEN_WIDTH - 96, 250);
  const previewHeight =
    aspect === 'story' ? Math.round(previewWidth * 1.48) : previewWidth;

  const fgPrimary =
    template === 'dark' ? '#F4EFE4' : textTone === 'light' ? '#F4EFE4' : '#181715';
  const fgMuted =
    template === 'dark'
      ? 'rgba(244, 239, 228, 0.72)'
      : textTone === 'light'
        ? 'rgba(244, 239, 228, 0.78)'
        : 'rgba(24, 23, 21, 0.72)';
  const routeStroke =
    template === 'sticker'
      ? '#FF5A1F'
      : '#FF5A1F';

  const paceShort = formatPace(activity.average_pace_sec_per_km).replace(' /km', '');
  const elevationShort = useMemo(() => {
    if (activity.elevation_gain_meters === null || activity.elevation_gain_meters === undefined) {
      return '+0';
    }
    return `+${Math.round(activity.elevation_gain_meters)}`;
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
          : 'Your PlayOn activity card was saved to your photo library.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save directly to Photos.';
      if (capturedUri) {
        const fallbackUri = capturedUri;
        Alert.alert(
          'Could not save directly',
          `${msg}\n\nYou can still tap "Save Image" in the iOS Share Sheet.`,
          [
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
          ],
        );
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
        {/* 3-way Template Segmented Bar */}
        <SegmentedBar<TemplateId>
          value={template}
          onChange={setTemplate}
          options={[
            { value: 'dark', label: 'Dark card' },
            { value: 'photo', label: 'Photo poster' },
            { value: 'sticker', label: 'Transparent' },
          ]}
        />

        {/* Share Card Stage */}
        <View style={styles.previewStage}>
          <View
            style={[
              styles.previewFrame,
              {
                width: previewWidth,
                height: previewHeight,
                borderColor: colors.border,
                backgroundColor: template === 'sticker' ? '#2B2925' : colors.shareCardBg,
              },
            ]}
          >
            {template === 'sticker' ? (
              <View pointerEvents="none" style={styles.checkerBackdrop}>
                <Text style={styles.checkerHint}>TRANSPARENT PNG</Text>
              </View>
            ) : null}

            {/* Captured View */}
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
                      : colors.shareCardBg,
                },
              ]}
            >
              {template === 'photo' ? (
                <>
                  {photoUri ? (
                    <Image source={{ uri: photoUri }} style={styles.fillLayer} resizeMode="cover" />
                  ) : (
                    <View style={[styles.fillLayer, { backgroundColor: '#1E1D1A' }]} />
                  )}
                  <LinearGradient
                    colors={[
                      'rgba(12, 11, 10, 0.56)',
                      'rgba(12, 11, 10, 0.16)',
                      'rgba(12, 11, 10, 0.84)',
                    ]}
                    locations={[0, 0.45, 1]}
                    style={styles.fillLayer}
                  />
                </>
              ) : null}

              <View style={styles.cardInner}>
                {/* Header */}
                <View style={styles.cardHeader}>
                  <Text style={[styles.brandWord, { color: fgPrimary }]}>PLAYON</Text>
                  <Text style={[TYPE.captionTiny, { color: fgMuted }]}>
                    {isRankedCompleted
                      ? `${formatTierLabel(activity.ranked_tier).toUpperCase()} +${activity.xp_earned ?? 0} XP`
                      : formatDateTime(activity.starts_at, activity.timezone).split(',')[0]}
                  </Text>
                </View>

                {hasKalcer && showKalcerStamp && activity.kalcer ? (
                  <View style={styles.kalcerStampRow}>
                    <View style={styles.kalcerStampPill}>
                      <Ionicons
                        name={getKalcerVerdictPresentation(activity.kalcer.verdict).icon}
                        size={11}
                        color="#181715"
                      />
                      <Text style={styles.kalcerStampText}>
                        {formatKalcerStamp(activity.kalcer)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {/* SVG Route Track */}
                <View style={styles.routeStage}>
                  {showRoute && hasRoute ? (
                    <RouteSvgPath
                      points={points}
                      width={previewWidth - 36}
                      height={
                        aspect === 'story'
                          ? Math.round(previewHeight * 0.42)
                          : Math.round(previewHeight * 0.34)
                      }
                      strokeColor={routeStroke}
                      strokeWidth={3.5}
                      padding={12}
                      showEndpoints
                      startDotColor="#F4EFE4"
                      endDotColor="#FF5A1F"
                    />
                  ) : template === 'photo' && !photoUri ? (
                    <View style={styles.emptyPhotoHint}>
                      <Ionicons name="camera-outline" size={24} color="rgba(244,239,228,0.65)" />
                      <Text style={[TYPE.captionTiny, { color: 'rgba(244,239,228,0.75)', textAlign: 'center' }]}>
                        Pick Camera or Gallery below
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Editorial Athletic Stats Footer */}
                <View style={styles.cardFooter}>
                  <Text numberOfLines={1} style={[TYPE.bodySmall, { color: fgMuted }]}>
                    {activity.title}
                  </Text>

                  <View style={styles.heroKmRow}>
                    <Text style={[styles.heroKmVal, { color: fgPrimary }]}>
                      {activity.distance_km.toFixed(2)}
                    </Text>
                    <Text style={[TYPE.captionUnit, { color: fgMuted, marginBottom: 6 }]}>km</Text>
                  </View>

                  <View style={styles.miniStatsRow}>
                    <View style={styles.miniStatCol}>
                      <Text style={[styles.miniStatVal, { color: fgPrimary }]}>{paceShort}</Text>
                      <Text style={[TYPE.captionTiny, { color: fgMuted }]}>/km</Text>
                    </View>
                    <View style={styles.miniStatCol}>
                      <Text style={[styles.miniStatVal, { color: fgPrimary }]}>
                        {formatStopwatch(activity.moving_time_seconds)}
                      </Text>
                      <Text style={[TYPE.captionTiny, { color: fgMuted }]}>time</Text>
                    </View>
                    <View style={styles.miniStatCol}>
                      <Text style={[styles.miniStatVal, { color: fgPrimary }]}>
                        {elevationShort}
                      </Text>
                      <Text style={[TYPE.captionTiny, { color: fgMuted }]}>m</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Flat Hairline Setting Rows */}
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
          <SettingRow
            label="Photo"
            right={
              <View style={styles.inlineBtns}>
                <Pressable
                  onPress={() => void takePhotoWithCamera()}
                  style={[
                    styles.inlineActionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[TYPE.labelSmall, { color: colors.ink }]}>Camera</Text>
                </Pressable>
                <Pressable
                  onPress={() => void pickPhotoFromLibrary()}
                  style={[
                    styles.inlineActionBtn,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <Text style={[TYPE.labelSmall, { color: colors.ink }]}>Gallery</Text>
                </Pressable>
                {photoUri ? (
                  <Pressable
                    onPress={() => setPhotoUri(null)}
                    style={[
                      styles.inlineActionBtn,
                      { backgroundColor: colors.quietBg, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[TYPE.labelSmall, { color: colors.ink }]}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
            }
          />

          <SettingRow
            label="Size"
            right={
              <View style={{ width: 190 }}>
                <SegmentedBar<AspectId>
                  compact
                  value={aspect}
                  onChange={setAspect}
                  options={[
                    { value: 'story', label: '9:16 Story' },
                    { value: 'square', label: '1:1 Square' },
                  ]}
                />
              </View>
            }
          />

          {hasKalcer ? (
            <SettingRow
              label="Kalcer stamp"
              right={
                <View style={{ width: 170 }}>
                  <SegmentedBar<'visible' | 'hidden'>
                    compact
                    value={showKalcerStamp ? 'visible' : 'hidden'}
                    onChange={(v) => setShowKalcerStamp(v === 'visible')}
                    options={[
                      { value: 'visible', label: 'Visible' },
                      { value: 'hidden', label: 'Hidden' },
                    ]}
                  />
                </View>
              }
            />
          ) : null}

          {hasRoute ? (
            <SettingRow
              label="Route line"
              right={
                <View style={{ width: 170 }}>
                  <SegmentedBar<'visible' | 'hidden'>
                    compact
                    value={showRoute ? 'visible' : 'hidden'}
                    onChange={(v) => setShowRoute(v === 'visible')}
                    options={[
                      { value: 'visible', label: 'Visible' },
                      { value: 'hidden', label: 'Hidden' },
                    ]}
                  />
                </View>
              }
            />
          ) : null}

          {template !== 'dark' ? (
            <SettingRow
              label="Text"
              isLast
              right={
                <View style={{ width: 160 }}>
                  <SegmentedBar<TextTone>
                    compact
                    value={textTone}
                    onChange={setTextTone}
                    options={[
                      { value: 'light', label: 'Light' },
                      { value: 'dark', label: 'Dark' },
                    ]}
                  />
                </View>
              }
            />
          ) : null}
        </View>

        {/* Bottom Actions */}
        <View style={styles.exportRow}>
          <Button
            label={exporting === 'save' ? 'Saving...' : 'Save to Photos'}
            variant="quiet"
            loading={exporting === 'save'}
            disabled={exporting !== null}
            onPress={() => void handleSaveToPhotos()}
            style={{ flex: 1 }}
          />
          <Button
            label={exporting === 'share' ? 'Sharing...' : 'Share run'}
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
    gap: 16,
    paddingBottom: 120,
  },
  previewStage: {
    alignItems: 'center',
  },
  previewFrame: {
    borderRadius: RADIUS.md,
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
    fontFamily: FONTS.bodySemiBold,
    letterSpacing: 1.2,
    color: 'rgba(244, 239, 228, 0.22)',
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
    padding: 16,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandWord: {
    fontFamily: FONTS.displayBlack,
    fontSize: 17,
    letterSpacing: 0.4,
    paddingRight: 2,
  },
  kalcerStampRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  kalcerStampPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FF5A1F',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  kalcerStampText: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 10,
    letterSpacing: 0.4,
    color: '#181715',
    fontVariant: ['tabular-nums'],
  },
  routeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyPhotoHint: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
  },
  cardFooter: {
    gap: 4,
  },
  heroKmRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  heroKmVal: {
    fontFamily: FONTS.displayBlack,
    fontSize: 44,
    lineHeight: 42,
    fontVariant: ['tabular-nums'],
    paddingRight: 2,
  },
  miniStatsRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  miniStatCol: {
    gap: 1,
  },
  miniStatVal: {
    fontFamily: FONTS.displayBold,
    fontSize: 18,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    paddingRight: 2,
  },
  inlineBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  inlineActionBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exportRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
