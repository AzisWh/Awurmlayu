import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from './src/api/queryClient';
import { useAuthStore } from './src/stores/useAuthStore';
import { useThemeStore } from './src/stores/useThemeStore';
import { SplashOverlay } from './src/components/SplashOverlay';
import { RootNavigator } from './src/navigation/RootNavigator';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if called after native splash already hid
});

export default function App() {
  const mode = useThemeStore((s) => s.mode);
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydrateAuth = useAuthStore((s) => s.hydrate);
  const hydrated = useAuthStore((s) => s.hydrated);

  const [fontsLoaded, fontError] = useFonts({
    'ArchivoExtraCondensed-ExtraBoldItalic': require('./assets/fonts/ArchivoExtraCondensed-ExtraBoldItalic.ttf'),
    'ArchivoExtraCondensed-BlackItalic': require('./assets/fonts/ArchivoExtraCondensed-BlackItalic.ttf'),
    'Archivo-Regular': require('./assets/fonts/Archivo-Regular.ttf'),
    'Archivo-Medium': require('./assets/fonts/Archivo-Medium.ttf'),
    'Archivo-SemiBold': require('./assets/fonts/Archivo-SemiBold.ttf'),
  });

  useEffect(() => {
    void hydrateTheme();
    void hydrateAuth();
  }, [hydrateTheme, hydrateAuth]);

  const appReady = hydrated && (fontsLoaded || Boolean(fontError));

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <View style={styles.root}>
          {fontsLoaded || fontError ? <RootNavigator /> : null}
          <SplashOverlay ready={appReady} fontsReady={fontsLoaded} />
        </View>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
