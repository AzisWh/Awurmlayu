import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeStore } from '../stores/useThemeStore';

interface AppBackdropProps {
  children: React.ReactNode;
}

/**
 * Atmospheric multi-stop gradient canvas with soft ambient color washes:
 * - Dark mode: obsidian sunset + midnight slate + subtle track ember/volt depth
 * - Light mode: chill sunrise peach-cream + airy sky mist + coastal mint breeze
 * Provides rich color depth behind iOS 26 Liquid Glass surfaces.
 */
export function AppBackdrop({ children }: AppBackdropProps) {
  const colors = useThemeStore((s) => s.colors);

  return (
    <LinearGradient
      colors={colors.bgGradient}
      locations={[0, 0.52, 1]}
      start={{ x: 0.05, y: 0 }}
      end={{ x: 0.95, y: 1 }}
      style={styles.root}
    >
      <View pointerEvents="none" style={styles.orbLayer}>
        <LinearGradient
          colors={[colors.orbWarm, 'transparent']}
          start={{ x: 0.5, y: 0.1 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.topRightOrb}
        />
        <LinearGradient
          colors={[colors.orbCool, 'transparent']}
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 0.8, y: 1 }}
          style={styles.midLeftOrb}
        />
        <LinearGradient
          colors={[colors.orbAccent, 'transparent']}
          start={{ x: 0.5, y: 0.5 }}
          end={{ x: 0.5, y: 0 }}
          style={styles.bottomRightOrb}
        />
      </View>
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  orbLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  topRightOrb: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 300,
    height: 300,
    borderRadius: 150,
  },
  midLeftOrb: {
    position: 'absolute',
    top: '34%',
    left: -110,
    width: 320,
    height: 320,
    borderRadius: 160,
  },
  bottomRightOrb: {
    position: 'absolute',
    bottom: -90,
    right: -60,
    width: 280,
    height: 280,
    borderRadius: 140,
  },
});
