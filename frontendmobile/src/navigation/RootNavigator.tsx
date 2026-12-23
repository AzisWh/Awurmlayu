import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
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
import { GlassSurface } from '../components/GlassSurface';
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

function CommunitiesNavigator() {
  const colors = useThemeStore((s) => s.colors);
  return (
    <CommunitiesStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgGradientTop },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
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
  const colors = useThemeStore((s) => s.colors);
  return (
    <RecordStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgGradientTop },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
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
        options={{ title: 'Route track' }}
      />
      <RecordStack.Screen
        name="RecordRun"
        component={RecordRunScreen}
        options={{ headerShown: false, title: 'Tracker' }}
      />
      <RecordStack.Screen
        name="ShareActivity"
        component={ShareActivityScreen}
        options={{ title: 'Share run' }}
      />
    </RecordStack.Navigator>
  );
}

function ActivitiesNavigator() {
  const colors = useThemeStore((s) => s.colors);
  return (
    <ActivitiesStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgGradientTop },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontWeight: '800' },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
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
        name="ShareActivity"
        component={ShareActivityScreen}
        options={{ title: 'Share run' }}
      />
    </ActivitiesStack.Navigator>
  );
}

function FloatingGlassTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const colors = useThemeStore((s) => s.colors);
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarOuter,
        { paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <GlassSurface
        interactive
        glassStyle="regular"
        style={styles.tabBarPill}
        contentStyle={styles.tabBarRow}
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
                  ? 'flash'
                  : 'flash-outline'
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

          const isRecord = route.name === 'RecordTab';

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={label}
              style={[
                styles.tabButton,
                isFocused && {
                  backgroundColor: isRecord ? colors.accent : colors.accentSoft,
                },
              ]}
            >
              <Ionicons
                name={iconName}
                size={20}
                color={
                  isFocused
                    ? isRecord
                      ? colors.accentFg
                      : colors.accentSoftInk
                    : colors.inkMuted
                }
              />
              <Text
                style={[
                  styles.tabLabel,
                  {
                    color:
                      isFocused
                        ? isRecord
                          ? colors.accentFg
                          : colors.accentSoftInk
                        : colors.inkMuted,
                  },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </GlassSurface>
    </View>
  );
}

function MainTabs() {
  return (
    <Tabs.Navigator
      tabBar={(props) => <FloatingGlassTabBar {...props} />}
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
    <NavigationContainer theme={navTheme}>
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
  tabBarPill: {
    borderRadius: 30,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 10,
  },
  tabBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 6,
    gap: 4,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
});
