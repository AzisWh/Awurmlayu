import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from './src/api/queryClient';
import { useAuthStore } from './src/stores/useAuthStore';
import { useThemeStore } from './src/stores/useThemeStore';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  const mode = useThemeStore((s) => s.mode);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydrateAuth = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrateTheme();
    void hydrateAuth();
  }, [hydrateTheme, hydrateAuth]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <RootNavigator />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
