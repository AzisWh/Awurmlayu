import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useKalcerCheckMutation } from '../../hooks/useActivities';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { FONTS, TYPE } from '../../theme/typography';
import { Button } from '../../components/UiPrimitives';
import { toFriendlyKalcerError } from '../../utils/kalcer';
import { saveKalcerPhotoForActivity } from '../../utils/kalcerPhotoStore';
import type { KalcerResultDto, RunningActivityDto } from '../../types/api';

type TimerOption = 0 | 3 | 5 | 10;
const TIMER_OPTIONS: TimerOption[] = [0, 3, 5, 10];
const MAX_UPLOAD_WIDTH = 768;

interface KalcerCameraScreenProps {
  route: {
    params: {
      activity: RunningActivityDto;
    };
  };
  navigation: {
    goBack: () => void;
    replace: (
      screen: 'KalcerResult',
      params: {
        activity: RunningActivityDto;
        kalcerResult: KalcerResultDto;
        localPhotoUri?: string | null;
      },
    ) => void;
  };
}

interface RetryNotice {
  title: string;
  message: string;
}

function normalizeFileUri(uri: string): string {
  if (uri.startsWith('/')) {
    return `file://${uri}`;
  }
  return uri;
}

async function compressPhotoForUpload(
  rawUri: string,
  rawWidth?: number,
  fallbackBase64?: string | null,
): Promise<{ uri: string; base64: string | null }> {
  const safeInput = normalizeFileUri(rawUri);

  // 1. Try modern Expo SDK 58 ImageManipulator API (resize <= 768px + JPEG 0.7 + Base64)
  try {
    const ctx = ImageManipulator.manipulate(safeInput);
    try {
      if (!rawWidth || rawWidth > MAX_UPLOAD_WIDTH) {
        ctx.resize({ width: MAX_UPLOAD_WIDTH });
      }
      const rendered = await ctx.renderAsync();
      try {
        const saved = await rendered.saveAsync({
          compress: 0.7,
          format: SaveFormat.JPEG,
          base64: true,
        });
        return {
          uri: normalizeFileUri(saved.uri),
          base64: saved.base64 ?? fallbackBase64 ?? null,
        };
      } finally {
        rendered.release();
      }
    } finally {
      ctx.release();
    }
  } catch (err) {
    console.warn('[KalcerCheck] Modern ImageManipulator failed, trying fallback:', err);
  }

  // 2. Try legacy manipulateAsync fallback
  try {
    const actions =
      !rawWidth || rawWidth > MAX_UPLOAD_WIDTH ? [{ resize: { width: MAX_UPLOAD_WIDTH } }] : [];
    const saved = await manipulateAsync(safeInput, actions, {
      compress: 0.7,
      format: SaveFormat.JPEG,
      base64: true,
    });
    return {
      uri: normalizeFileUri(saved.uri),
      base64: saved.base64 ?? fallbackBase64 ?? null,
    };
  } catch (err) {
    console.warn('[KalcerCheck] manipulateAsync failed, using original photo:', err);
  }

  // 3. Final fallback: send captured/picked photo directly
  return {
    uri: safeInput,
    base64: fallbackBase64 ?? null,
  };
}

export function KalcerCameraScreen({ route, navigation }: KalcerCameraScreenProps) {
  const { activity } = route.params;
  const colors = useThemeStore((s) => s.colors);
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const kalcerMutation = useKalcerCheckMutation(activity.id);

  const cameraRef = useRef<CameraView | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanAnim = useRef(new Animated.Value(0)).current;

  const [facing, setFacing] = useState<CameraType>('back');
  const [cameraReady, setCameraReady] = useState(false);
  const [timerSec, setTimerSec] = useState<TimerOption>(0);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [retryNotice, setRetryNotice] = useState<RetryNotice | null>(null);

  useEffect(() => {
    return () => {
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!scanning) {
      scanAnim.stopAnimation();
      scanAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, scanAnim]);

  const cancelCountdown = useCallback(() => {
    if (countdownRef.current) {
      clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setCountdown(null);
  }, []);

  const uploadAndAnalyze = useCallback(
    async (rawUri: string, rawWidth?: number, rawBase64?: string | null) => {
      setRetryNotice(null);
      setCapturedUri(rawUri);
      setScanning(true);

      try {
        const prepared = await compressPhotoForUpload(rawUri, rawWidth, rawBase64);
        setCapturedUri(prepared.uri);

        const response = await kalcerMutation.mutateAsync(prepared);

        if (!response.is_valid || !response.result) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          const title =
            response.invalid_reason === 'no_person' || response.invalid_reason === 'no_outfit'
              ? 'Outfit not visible'
              : 'Try another photo';

          setRetryNotice({
            title,
            message:
              response.framing_feedback ||
              "We couldn't spot your running outfit in that photo. Point the camera at your running top or outfit and try again.",
          });
          return;
        }

        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        const persistedUri = await saveKalcerPhotoForActivity(activity.id, prepared.uri);
        const updatedActivity: RunningActivityDto = {
          ...activity,
          kalcer: response.result,
          kalcer_check_count: response.checks_used_on_activity,
        };
        navigation.replace('KalcerResult', {
          activity: updatedActivity,
          kalcerResult: response.result,
          localPhotoUri: persistedUri,
        });
      } catch (err) {
        console.warn('[KalcerCheck] Scan failed:', err);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setRetryNotice({
          title: 'Could not scan photo',
          message: toFriendlyKalcerError(err),
        });
      } finally {
        setScanning(false);
      }
    },
    [activity, kalcerMutation, navigation],
  );

  const snapNow = useCallback(async () => {
    if (!cameraRef.current || !cameraReady || scanning) return;
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.7,
        base64: true,
      });
      if (!photo?.uri) {
        setRetryNotice({
          title: 'Photo capture failed',
          message: 'Your camera did not save that shot. Please tap Retake Photo and try again.',
        });
        return;
      }
      await uploadAndAnalyze(photo.uri, photo.width, photo.base64 ?? null);
    } catch {
      setRetryNotice({
        title: 'Camera issue',
        message: 'We could not take the photo right now. Please try again or pick a photo from your Gallery.',
      });
    }
  }, [cameraReady, scanning, uploadAndAnalyze]);

  const handleShutterPress = () => {
    if (countdown !== null) {
      cancelCountdown();
      return;
    }
    if (timerSec === 0) {
      void snapNow();
      return;
    }

    void Haptics.selectionAsync();
    let remaining = timerSec;
    setCountdown(remaining);
    countdownRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        cancelCountdown();
        void snapNow();
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setCountdown(remaining);
      }
    }, 1000);
  };

  const handlePickFromGallery = async () => {
    cancelCountdown();
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setRetryNotice({
          title: 'Gallery access needed',
          message:
            'Please allow PlayOn to view your Photos in your phone Settings so you can pick an outfit photo.',
        });
        return;
      }

      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.7,
        base64: true,
      });

      if (!picked.canceled && picked.assets[0]?.uri) {
        await uploadAndAnalyze(
          picked.assets[0].uri,
          picked.assets[0].width,
          picked.assets[0].base64 ?? null,
        );
      }
    } catch {
      setRetryNotice({
        title: 'Could not open Gallery',
        message: 'We could not open your photo library right now. Please try using the camera instead.',
      });
    }
  };

  const handleCycleTimer = () => {
    cancelCountdown();
    void Haptics.selectionAsync();
    const idx = TIMER_OPTIONS.indexOf(timerSec);
    setTimerSec(TIMER_OPTIONS[(idx + 1) % TIMER_OPTIONS.length]);
  };

  const handleRetake = () => {
    void Haptics.selectionAsync();
    setCapturedUri(null);
    setRetryNotice(null);
    setScanning(false);
  };

  const scanTranslateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [110, 520],
  });

  // Loading permission check
  if (!permission) {
    return (
      <View style={styles.permRoot}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  // Permission not yet granted
  if (!permission.granted && !capturedUri) {
    return (
      <SafeAreaView style={[styles.permRoot, { backgroundColor: colors.bg }]}>
        <StatusBar style="auto" />
        <View style={styles.permTopRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="Close Kalcer Camera"
            style={[styles.closeSolidBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="close" size={22} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.permBody}>
          <View style={[styles.permIconBox, { backgroundColor: colors.accent }]}>
            <Ionicons name="camera-outline" size={32} color={colors.accentFg} />
          </View>
          <Text style={[TYPE.headingPage, { color: colors.ink, textAlign: 'center' }]}>
            Camera access for Kalcer Check
          </Text>
          <Text style={[TYPE.body, { color: colors.inkMuted, textAlign: 'center', maxWidth: 300 }]}>
            Allow camera access to snap your running outfit photo, or pick a photo you already took from your Gallery.
          </Text>
          <View style={{ width: '100%', gap: 10, marginTop: 8 }}>
            <Button
              label="Allow Camera"
              variant="primary"
              onPress={() => void requestPermission()}
            />
            <Button
              label="Pick from Gallery"
              variant="secondary"
              onPress={() => void handlePickFromGallery()}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Live Camera OR Captured Photo Preview */}
      {capturedUri ? (
        <Image source={{ uri: capturedUri }} style={styles.fullFill} resizeMode="cover" />
      ) : (
        <CameraView
          ref={cameraRef}
          style={styles.fullFill}
          facing={facing}
          onCameraReady={() => setCameraReady(true)}
        />
      )}

      {/* Top Controls */}
      <SafeAreaView edges={['top']} style={styles.topOverlay}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              cancelCountdown();
              navigation.goBack();
            }}
            accessibilityRole="button"
            accessibilityLabel="Close Kalcer Camera"
            style={styles.camIconBtn}
          >
            <Ionicons name="close" size={22} color="#F4EFE4" />
          </Pressable>

          {!capturedUri ? (
            <Pressable
              onPress={handleCycleTimer}
              accessibilityRole="button"
              accessibilityLabel={`Self timer ${timerSec === 0 ? 'off' : `${timerSec} seconds`}`}
              style={[
                styles.timerPill,
                timerSec > 0 && { backgroundColor: '#FF5A1F', borderColor: '#FF5A1F' },
              ]}
            >
              <Ionicons
                name="timer-outline"
                size={18}
                color={timerSec > 0 ? '#181715' : '#F4EFE4'}
              />
              <Text
                style={[
                  TYPE.captionStrong,
                  { color: timerSec > 0 ? '#181715' : '#F4EFE4', fontVariant: ['tabular-nums'] },
                ]}
              >
                {timerSec === 0 ? 'Timer Off' : `${timerSec}s Timer`}
              </Text>
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
      </SafeAreaView>

      {/* Large Self-Timer Countdown */}
      {countdown !== null ? (
        <View style={styles.countdownOverlay}>
          <Text style={styles.countdownNumber}>{countdown}</Text>
          <Text style={styles.countdownSub}>Get ready for your shot</Text>
          <Pressable onPress={cancelCountdown} style={styles.cancelTimerBtn}>
            <Text style={[TYPE.captionStrong, { color: '#F4EFE4' }]}>Cancel</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Scanning Overlay */}
      {scanning ? (
        <View style={styles.scanningBackdrop}>
          <Animated.View
            style={[styles.scanBar, { transform: [{ translateY: scanTranslateY }] }]}
          />
          <View style={styles.scanningCard}>
            <ActivityIndicator size="small" color="#FF5A1F" />
            <Text style={[TYPE.headingCard, { color: '#F4EFE4' }]}>Scanning your fit...</Text>
            <Text style={[TYPE.bodySmall, { color: '#B3AC9D', textAlign: 'center' }]}>
              Checking your running outfit and gear. Your photo is never saved on our server.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Friendly Framing / Error Retry Card */}
      {retryNotice && !scanning ? (
        <View style={styles.retryBackdrop}>
          <View style={styles.retryCard}>
            <View style={styles.retryIconBox}>
              <Ionicons name="alert-circle-outline" size={24} color="#181715" />
            </View>
            <Text style={[TYPE.headingScreen, { color: '#F4EFE4', textAlign: 'center' }]}>
              {retryNotice.title}
            </Text>
            <Text style={[TYPE.body, { color: '#B3AC9D', textAlign: 'center' }]}>
              {retryNotice.message}
            </Text>
            <View style={styles.retryBtns}>
              <Button label="Retake Photo" variant="primary" onPress={handleRetake} />
              <Button
                label="Pick from Gallery"
                variant="secondary"
                onPress={() => void handlePickFromGallery()}
              />
              <Button
                label="Back to Run"
                variant="quiet"
                onPress={() => navigation.goBack()}
              />
            </View>
          </View>
        </View>
      ) : null}

      {/* Bottom Camera Controls Bar */}
      {!capturedUri ? (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <Pressable
            onPress={() => void handlePickFromGallery()}
            accessibilityRole="button"
            accessibilityLabel="Pick outfit photo from gallery"
            style={styles.sideActionBtn}
          >
            <Ionicons name="images-outline" size={22} color="#F4EFE4" />
            <Text style={styles.sideActionLabel}>Gallery</Text>
          </Pressable>

          <Pressable
            onPress={handleShutterPress}
            disabled={!cameraReady && countdown === null}
            accessibilityRole="button"
            accessibilityLabel={countdown !== null ? 'Cancel timer' : 'Take photo'}
            style={({ pressed }) => [
              styles.shutterOuter,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View
              style={[
                styles.shutterInner,
                countdown !== null && { backgroundColor: '#B3261E' },
              ]}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
            }}
            accessibilityRole="button"
            accessibilityLabel="Flip front or back camera"
            style={styles.sideActionBtn}
          >
            <Ionicons name="camera-reverse-outline" size={24} color="#F4EFE4" />
            <Text style={styles.sideActionLabel}>Flip</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0C0B0A',
  },
  fullFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  permRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  permTopRow: {
    position: 'absolute',
    top: 56,
    left: 20,
  },
  closeSolidBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBody: {
    alignItems: 'center',
    gap: 14,
  },
  permIconBox: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  camIconBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(24, 23, 21, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 228, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(24, 23, 21, 0.76)',
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 228, 0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 11, 10, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  countdownNumber: {
    fontFamily: FONTS.displayBlack,
    fontSize: 132,
    lineHeight: 132,
    color: '#FF5A1F',
    fontVariant: ['tabular-nums'],
  },
  countdownSub: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 15,
    color: '#F4EFE4',
  },
  cancelTimerBtn: {
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(24, 23, 21, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 228, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  scanningBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 11, 10, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  scanBar: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 3,
    backgroundColor: '#FF5A1F',
    shadowColor: '#FF5A1F',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 12,
  },
  scanningCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: 'rgba(24, 23, 21, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 228, 0.16)',
    borderRadius: RADIUS.xl,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  retryBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    backgroundColor: 'rgba(12, 11, 10, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  retryCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#181715',
    borderWidth: 1,
    borderColor: '#3A372F',
    borderRadius: RADIUS.xl,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  retryIconBox: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.lg,
    backgroundColor: '#FF5A1F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryBtns: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 18,
    paddingHorizontal: 28,
    backgroundColor: 'rgba(12, 11, 10, 0.78)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideActionBtn: {
    minWidth: 64,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  sideActionLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    color: '#F4EFE4',
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: '#F4EFE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FF5A1F',
  },
});
