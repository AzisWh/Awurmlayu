import React from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable, type GlassStyle } from 'expo-glass-effect';
import { useThemeStore } from '../stores/useThemeStore';

interface GlassSurfaceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  glassStyle?: GlassStyle;
  interactive?: boolean;
  tintColor?: string;
  intensity?: number;
}

const nativeGlassSupported = Platform.OS === 'ios' && isLiquidGlassAvailable();

export function GlassSurface({
  children,
  style,
  contentStyle,
  glassStyle = 'regular',
  interactive = false,
  tintColor,
  intensity = 45,
}: GlassSurfaceProps) {
  const mode = useThemeStore((s) => s.mode);
  const colors = useThemeStore((s) => s.colors);

  if (nativeGlassSupported) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        colorScheme={mode}
        isInteractive={interactive}
        tintColor={tintColor}
        style={[
          styles.base,
          { borderColor: colors.glassBorder },
          style,
        ]}
      >
        <View style={contentStyle}>{children}</View>
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.base,
        {
          borderColor: colors.glassBorder,
          backgroundColor: colors.glassFallbackBg,
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint={mode === 'dark' ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <View style={contentStyle}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: 'hidden',
  },
});
