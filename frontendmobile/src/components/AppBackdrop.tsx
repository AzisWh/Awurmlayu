import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useThemeStore } from '../stores/useThemeStore';

interface AppBackdropProps {
  children: React.ReactNode;
}

/**
 * PlayOn flat architectural canvas:
 * - Light mode: warm stone (#EFEEEA)
 * - Dark mode: deep charcoal ink (#181715)
 */
export function AppBackdrop({ children }: AppBackdropProps) {
  const colors = useThemeStore((s) => s.colors);

  return <View style={[styles.root, { backgroundColor: colors.bg }]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
