import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/useThemeStore';
import { RADIUS } from '../theme/tokens';
import { FONTS, TYPE } from '../theme/typography';
import { SlantedProgressBar, TrackArcsSvg } from './PlayOnPrimitives';

interface SplashOverlayProps {
  ready: boolean;
  fontsReady?: boolean;
}

const MIN_DISPLAY_MS = 1050;

export function SplashOverlay({ ready, fontsReady = false }: SplashOverlayProps) {
  const colors = useThemeStore((s) => s.colors);
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);
  const [progress, setProgress] = useState(0.18);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslateY = useRef(new Animated.Value(14)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {
      // Ignore if already hidden in Expo Go
    });

    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const step1 = setTimeout(() => setProgress(0.55), 300);
    const step2 = setTimeout(() => setProgress(0.86), 650);
    const step3 = setTimeout(() => {
      setProgress(1);
      setMinElapsed(true);
    }, MIN_DISPLAY_MS);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
    };
  }, [contentOpacity, contentTranslateY]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setVisible(false);
    });
  }, [ready, minElapsed, containerOpacity]);

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.overlay,
        {
          backgroundColor: colors.splashBg,
          opacity: containerOpacity,
        },
      ]}
    >
      <TrackArcsSvg color={colors.splashLine} size={240} position="topRight" />
      <TrackArcsSvg color={colors.splashLine} size={220} position="bottomRight" />

      <Animated.View
        style={[
          styles.center,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          },
        ]}
      >
        <View style={[styles.iconBadge, { backgroundColor: colors.splashIconBg }]}>
          <Ionicons name="flash" size={30} color={colors.splashIcon} />
        </View>

        <Text
          style={[
            fontsReady ? TYPE.displayWordmark : styles.fallbackWordmark,
            { color: colors.splashWordmark },
          ]}
        >
          PLAYON
        </Text>

        <Text
          style={[
            fontsReady ? TYPE.bodyLarge : styles.fallbackTagline,
            { color: colors.splashText },
          ]}
        >
          Track every stride. Run with your club.
        </Text>
      </Animated.View>

      <View style={styles.bottomWrap}>
        <SlantedProgressBar progress={progress} segments={28} variant="splash" height={8} />
        <Text
          style={[
            fontsReady ? TYPE.captionStrong : styles.fallbackMeta,
            { color: colors.splashText, opacity: 0.78 },
          ]}
        >
          playon-app dev
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 999,
    overflow: 'hidden',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 14,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackWordmark: {
    fontSize: 64,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1,
  },
  fallbackTagline: {
    fontSize: 15,
    fontWeight: '500',
  },
  fallbackMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  bottomWrap: {
    paddingHorizontal: 24,
    paddingBottom: 56,
    gap: 12,
  },
});
