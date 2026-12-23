import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/useThemeStore';
import { AppBackdrop } from './AppBackdrop';

interface SplashOverlayProps {
  ready: boolean;
}

const MIN_DISPLAY_MS = 1050;

export function SplashOverlay({ ready }: SplashOverlayProps) {
  const colors = useThemeStore((s) => s.colors);
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const logoScale = useRef(new Animated.Value(0.86)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(14)).current;
  const barProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {
      // Ignore if already hidden in Expo Go
    });

    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 65,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textTranslateY, {
        toValue: 0,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(barProgress, {
        toValue: 1,
        duration: MIN_DISPLAY_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(() => setMinElapsed(true), MIN_DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [logoScale, logoOpacity, textTranslateY, barProgress]);

  useEffect(() => {
    if (!ready || !minElapsed) return;
    Animated.timing(containerOpacity, {
      toValue: 0,
      duration: 280,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setVisible(false);
    });
  }, [ready, minElapsed, containerOpacity]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overlay, { opacity: containerOpacity }]}>
      <AppBackdrop>
        <View style={styles.center}>
          <Animated.View
            style={[
              styles.emblemWrap,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View
              style={[
                styles.outerRing,
                { borderColor: colors.glassBorder, backgroundColor: colors.surfaceMuted },
              ]}
            >
              <View style={[styles.logoTile, { backgroundColor: colors.accent }]}>
                <Ionicons name="flash" size={40} color={colors.accentFg} />
              </View>
            </View>
          </Animated.View>

          <Animated.View
            style={[
              styles.wordmarkBlock,
              {
                opacity: logoOpacity,
                transform: [{ translateY: textTranslateY }],
              },
            ]}
          >
            <View style={styles.titleRow}>
              <Text style={[styles.brand, { color: colors.ink }]}>PLAYON</Text>
              <View style={[styles.devPill, { backgroundColor: colors.voltSoft }]}>
                <Text style={[styles.devPillText, { color: colors.voltSoftInk }]}>DEV</Text>
              </View>
            </View>
            <Text style={[styles.tagline, { color: colors.inkMuted }]}>
              TRACK EVERY STRIDE · RUN WITH YOUR CLUB
            </Text>
          </Animated.View>
        </View>

        <View style={styles.bottomWrap}>
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.accent,
                  transform: [{ scaleX: barProgress }],
                },
              ]}
            />
          </View>
          <Text style={[styles.footerMeta, { color: colors.inkMuted }]}>playon-app dev</Text>
        </View>
      </AppBackdrop>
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
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 24,
  },
  emblemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerRing: {
    width: 112,
    height: 112,
    borderRadius: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF5A1F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 24,
    elevation: 10,
  },
  logoTile: {
    width: 84,
    height: 84,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkBlock: {
    alignItems: 'center',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brand: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 3,
  },
  devPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  devPillText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  tagline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.3,
    textAlign: 'center',
  },
  bottomWrap: {
    paddingBottom: 56,
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    width: 150,
    height: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  footerMeta: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
