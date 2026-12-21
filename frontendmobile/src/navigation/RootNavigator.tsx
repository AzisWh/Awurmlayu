import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../stores/useAuthStore';
import { useThemeStore } from '../stores/useThemeStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { CommunitiesScreen } from '../screens/communities/CommunitiesScreen';
import { CommunityDetailScreen } from '../screens/communities/CommunityDetailScreen';
import { EventDetailScreen } from '../screens/communities/EventDetailScreen';
import { RecordRunScreen } from '../screens/record/RecordRunScreen';
import { ActivitiesScreen } from '../screens/activities/ActivitiesScreen';
import { ActivityDetailScreen } from '../screens/activities/ActivityDetailScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import type {
  ActivitiesStackParamList,
  AuthStackParamList,
  CommunitiesStackParamList,
  MainTabParamList,
} from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const CommunitiesStack = createNativeStackNavigator<CommunitiesStackParamList>();
const ActivitiesStack = createNativeStackNavigator<ActivitiesStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

function CommunitiesNavigator() {
  const colors = useThemeStore((s) => s.colors);
  return (
    <CommunitiesStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <CommunitiesStack.Screen
        name="CommunitiesList"
        component={CommunitiesScreen}
        options={{ title: 'Awurawurun' }}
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

function ActivitiesNavigator() {
  const colors = useThemeStore((s) => s.colors);
  return (
    <ActivitiesStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <ActivitiesStack.Screen
        name="ActivitiesList"
        component={ActivitiesScreen}
        options={{ title: 'Activities' }}
      />
      <ActivitiesStack.Screen
        name="ActivityDetail"
        component={ActivityDetailScreen}
        options={{ title: 'Run detail' }}
      />
    </ActivitiesStack.Navigator>
  );
}

function MainTabs() {
  const colors = useThemeStore((s) => s.colors);
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 82,
          paddingTop: 6,
          paddingBottom: 22,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
        tabBarIcon: ({ color, size, focused }) => {
          const iconName: keyof typeof Ionicons.glyphMap =
            route.name === 'HomeTab'
              ? focused
                ? 'people'
                : 'people-outline'
              : route.name === 'RecordTab'
                ? focused
                  ? 'navigate-circle'
                  : 'navigate-circle-outline'
                : route.name === 'ActivitiesTab'
                  ? focused
                    ? 'stats-chart'
                    : 'stats-chart-outline'
                  : focused
                    ? 'person-circle'
                    : 'person-circle-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tabs.Screen
        name="HomeTab"
        component={CommunitiesNavigator}
        options={{ title: 'Clubs' }}
      />
      <Tabs.Screen
        name="RecordTab"
        component={RecordRunScreen}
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
