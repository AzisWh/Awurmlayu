import React, { useEffect } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  createNavigationContainerRef,
  getFocusedRouteNameFromRoute,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../stores/useAuthStore';
import { useThemeStore } from '../stores/useThemeStore';
import { buildLiveRunPayload, useRunRecorderStore } from '../stores/useRunRecorderStore';
import { loadActiveRunDraft } from '../utils/activeRunDraft';
import {
  endRunActivity,
  subscribeRunActivityActions,
  updateRunActivity,
} from '../services/liveRunActivity';
import { RADIUS } from '../theme/tokens';
import { FONTS, TYPE } from '../theme/typography';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { CommunitiesScreen } from '../screens/communities/CommunitiesScreen';
import { CommunityDetailScreen } from '../screens/communities/CommunityDetailScreen';
import { EventDetailScreen } from '../screens/communities/EventDetailScreen';
import { RunModeSelectScreen } from '../screens/record/RunModeSelectScreen';
import { RankedScreen } from '../screens/record/RankedScreen';
import { RoutePreviewScreen } from '../screens/record/RoutePreviewScreen';
import { RecordRunScreen } from '../screens/record/RecordRunScreen';
import { ActivitiesScreen } from '../screens/activities/ActivitiesScreen';
import { ActivityDetailScreen } from '../screens/activities/ActivityDetailScreen';
import { RouteFlyoverScreen } from '../screens/activities/RouteFlyoverScreen';
import { KalcerCameraScreen } from '../screens/activities/KalcerCameraScreen';
import { KalcerResultScreen } from '../screens/activities/KalcerResultScreen';
import { ShareActivityScreen } from '../screens/activities/ShareActivityScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import type {
  ActivitiesStackParamList,
  AuthStackParamList,
  CommunitiesStackParamList,
  MainTabParamList,
  RecordStackParamList,
} from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const CommunitiesStack = createNativeStackNavigator<CommunitiesStackParamList>();
const RecordStack = createNativeStackNavigator<RecordStackParamList>();
const ActivitiesStack = createNativeStackNavigator<ActivitiesStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();
const navigationRef = createNavigationContainerRef<MainTabParamList>();

function navigateToActiveRun(openFinishPrompt: boolean): void {
  if (openFinishPrompt) {
    useRunRecorderStore.getState().setPendingFinishPrompt(true);
  }
  if (!navigationRef.isReady()) return;
  (navigationRef.navigate as unknown as (tab: string, params?: object) => void)('RecordTab', {
    screen: 'RecordRun',
  });
}

function handlePlayonDeepLink(rawUrl: string | null): void {
  if (!rawUrl) return;
  const lower = rawUrl.toLowerCase();
  if (!lower.includes('record-run')) return;
  const wantsFinish = lower.includes('action=finish');
  navigateToActiveRun(wantsFinish);
}

function usePlayOnHeaderOptions() {
  const colors = useThemeStore((s) => s.colors);
  return {
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.ink,
    headerTitleStyle: {
      fontFamily: FONTS.displayBlack,
      fontSize: 25,
      color: colors.ink,
    },
    headerTitleAlign: 'center' as const,
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal' as const,
  };
}

function CommunitiesNavigator() {
  const headerOptions = usePlayOnHeaderOptions();
  return (
    <CommunitiesStack.Navigator screenOptions={headerOptions}>
      <CommunitiesStack.Screen
        name="CommunitiesList"
        component={CommunitiesScreen}
        options={{ headerShown: false, title: 'Clubs' }}
      />
      <CommunitiesStack.Screen
        name="CommunityDetail"
        component={CommunityDetailScreen}
        options={{ title: 'Community' }}
      />
      <CommunitiesStack.Screen
        name="EventDetail"
        component={EventDetailScreen}
        options={{ title: 'Event' }}
      />
    </CommunitiesStack.Navigator>
  );
}

function RecordNavigator() {
  const headerOptions = usePlayOnHeaderOptions();
  return (
    <RecordStack.Navigator screenOptions={headerOptions}>
      <RecordStack.Screen
        name="RunModeSelect"
        component={RunModeSelectScreen}
        options={{ headerShown: false, title: 'Run' }}
      />
      <RecordStack.Screen
        name="RankedHub"
        component={RankedScreen}
        options={{ title: 'Ranked' }}
      />
      <RecordStack.Screen
        name="RoutePreview"
        component={RoutePreviewScreen}
        options={{ title: 'Route detail' }}
      />
      <RecordStack.Screen
        name="RecordRun"
        component={RecordRunScreen}
        options={{ headerShown: false, title: 'Tracker' }}
      />
      <RecordStack.Screen
        name="KalcerCamera"
        component={KalcerCameraScreen as React.ComponentType<any>}
        options={{ headerShown: false, animation: 'fade' }}
      />
      <RecordStack.Screen
        name="KalcerResult"
        component={KalcerResultScreen as React.ComponentType<any>}
        options={{ title: 'Kalcer result' }}
      />
      <RecordStack.Screen
        name="ShareActivity"
        component={ShareActivityScreen as React.ComponentType<any>}
        options={{ title: 'Share run' }}
      />
    </RecordStack.Navigator>
  );
}

function ActivitiesNavigator() {
  const headerOptions = usePlayOnHeaderOptions();
  return (
    <ActivitiesStack.Navigator screenOptions={headerOptions}>
      <ActivitiesStack.Screen
        name="ActivitiesList"
        component={ActivitiesScreen}
        options={{ headerShown: false, title: 'Runs' }}
      />
      <ActivitiesStack.Screen
        name="ActivityDetail"
        component={ActivityDetailScreen}
        options={{ title: 'Run detail' }}
      />
      <ActivitiesStack.Screen
        name="RouteFlyover"
        component={RouteFlyoverScreen}
        options={{
          headerShown: false,
          animation: 'fade',
          gestureEnabled: false,
        }}
      />
      <ActivitiesStack.Screen
        name="KalcerCamera"
        component={KalcerCameraScreen as React.ComponentType<any>}
        options={{ headerShown: false, animation: 'fade' }}
      />
      <ActivitiesStack.Screen
        name="KalcerResult"
        component={KalcerResultScreen as React.ComponentType<any>}
        options={{ title: 'Kalcer result' }}
      />
      <ActivitiesStack.Screen
        name="ShareActivity"
        component={ShareActivityScreen as React.ComponentType<any>}
        options={{ title: 'Share run' }}
      />
    </ActivitiesStack.Navigator>
  );
}

/**
 * PlayOn Inverted Floating Bottom Nav Bar (Figma PlayOn Components):
 * - 16px side inset, 64px height, 14px radius, Shadow/Nav
 * - Inverted fill: #181715 in Light mode, #F4EFE4 in Dark mode
 * - Active item: solid #FF5A1F tile (10px radius) with dark #181715 ink
 */
const ROOT_TAB_ALLOWED_SCREENS: Record<string, string | undefined> = {
  HomeTab: 'CommunitiesList',
  RecordTab: 'RunModeSelect',
  ActivitiesTab: 'ActivitiesList',
  ProfileTab: undefined,
};

function InvertedFloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useThemeStore((s) => s.colors);
  const insets = useSafeAreaInsets();

  const currentTabRoute = state.routes[state.index];
  if (currentTabRoute && currentTabRoute.name !== 'ProfileTab') {
    const focusedNestedRoute = getFocusedRouteNameFromRoute(currentTabRoute);
    const allowedRoot = ROOT_TAB_ALLOWED_SCREENS[currentTabRoute.name];
    if (focusedNestedRoute !== undefined && focusedNestedRoute !== allowedRoot) {
      return null;
    }
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarOuter,
        { paddingBottom: Math.max(insets.bottom, 16) },
      ]}
    >
      <View
        style={[
          styles.tabBarShell,
          {
            backgroundColor: colors.navBg,
            shadowColor: '#181715',
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : typeof options.title === 'string'
                ? options.title
                : route.name;
          const isFocused = state.index === index;

          const iconName: keyof typeof Ionicons.glyphMap =
            route.name === 'HomeTab'
              ? isFocused
                ? 'people'
                : 'people-outline'
              : route.name === 'RecordTab'
                ? isFocused
                  ? 'stopwatch'
                  : 'stopwatch-outline'
                : route.name === 'ActivitiesTab'
                  ? isFocused
                    ? 'stats-chart'
                    : 'stats-chart-outline'
                  : isFocused
                    ? 'person'
                    : 'person-outline';

          const onPress = () => {
            void Haptics.selectionAsync();
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const tint = isFocused ? colors.accentFg : colors.navInactive;

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={label}
              style={[
                styles.tabButton,
                isFocused && { backgroundColor: colors.accent },
              ]}
            >
              <Ionicons name={iconName} size={20} color={tint} />
              <Text style={[TYPE.captionNav, { color: tint }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <Tabs.Navigator
      tabBar={(props) => <InvertedFloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen
        name="HomeTab"
        component={CommunitiesNavigator}
        options={{ title: 'Clubs' }}
      />
      <Tabs.Screen
        name="RecordTab"
        component={RecordNavigator}
        options={{ title: 'Record' }}
      />
      <Tabs.Screen
        name="ActivitiesTab"
        component={ActivitiesNavigator}
        options={{ title: 'Runs' }}
      />
      <Tabs.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ title: 'Profile' }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const user = useAuthStore((s) => s.user);
  const hydrated = useAuthStore((s) => s.hydrated);
  const mode = useThemeStore((s) => s.mode);
  const colors = useThemeStore((s) => s.colors);

  // Restore active run draft OR clean up orphaned Dynamic Island / Live Activity on startup
  useEffect(() => {
    if (!hydrated) return;
    const store = useRunRecorderStore.getState();
    const draft = loadActiveRunDraft();
    if (draft && store.status === 'idle') {
      store.hydrateFromDraft(draft);
      void updateRunActivity(buildLiveRunPayload(useRunRecorderStore.getState()));
    } else if (!draft && store.status === 'idle') {
      void endRunActivity();
    }
  }, [hydrated]);

  // Listen to background Pause/Resume & Finish intents from iOS Live Activity / Android Notification
  useEffect(() => {
    const unsubscribe = subscribeRunActivityActions((action) => {
      if (action === 'toggle_pause') {
        useRunRecorderStore.getState().togglePause();
      } else if (action === 'finish') {
        navigateToActiveRun(true);
      }
    });
    return unsubscribe;
  }, []);

  // Handle playon://record-run and playon://record-run?action=finish deep links
  useEffect(() => {
    if (!hydrated || !user) return;
    void Linking.getInitialURL().then((url) => {
      if (url) {
        setTimeout(() => handlePlayonDeepLink(url), 150);
      }
    });
    const sub = Linking.addEventListener('url', ({ url }) => {
      handlePlayonDeepLink(url);
    });
    return () => sub.remove();
  }, [hydrated, user]);

  const navTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.border,
    },
  };

  if (!hydrated) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.bg,
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      {user ? (
        <MainTabs />
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  tabBarOuter: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
  },
  tabBarShell: {
    height: 64,
    borderRadius: RADIUS.xl,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  tabButton: {
    flex: 1,
    height: 52,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
});
