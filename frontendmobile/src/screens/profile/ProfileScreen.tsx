import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Badge, Button, Card, ServerUrlModal } from '../../components/UiPrimitives';
import { formatRoleLabel } from '../../utils/format';

export function ProfileScreen() {
  const colors = useThemeStore((s) => s.colors);
  const mode = useThemeStore((s) => s.mode);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const user = useAuthStore((s) => s.user);
  const apiUrl = useAuthStore((s) => s.apiUrl);
  const updateApiUrl = useAuthStore((s) => s.updateApiUrl);
  const testServerConnection = useAuthStore((s) => s.testServerConnection);
  const logout = useAuthStore((s) => s.logout);
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'You will need to sign in again to sync runs and events.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          await logout();
        },
      },
    ]);
  };

  return (
    <AppBackdrop>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={{ gap: 2 }}>
            <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>ATHLETE PROFILE</Text>
            <Text style={[styles.heading, { color: colors.ink }]}>Profile & settings</Text>
          </View>

          <GlassSurface style={styles.profileGlass} contentStyle={styles.profileInner}>
            <View style={styles.headerRow}>
              <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
                <Text style={[styles.avatarText, { color: colors.accentFg }]}>
                  {(user?.name || 'AW').slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.ink }]}>{user?.name || 'Runner'}</Text>
                <Text style={[styles.email, { color: colors.inkMuted }]}>{user?.email}</Text>
              </View>
            </View>
            <View style={styles.badgeRow}>
              <Badge label={formatRoleLabel(user?.role)} tone="volt" />
              <Badge
                label={`${user?.community_memberships.length ?? 0} CLUBS`}
                tone="accent"
              />
            </View>
          </GlassSurface>

          <Card style={{ gap: 12 }}>
            <Text style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              BACKEND CONNECTION
            </Text>
            <Text style={[styles.helper, { color: colors.inkMuted }]}>
              Active URL: <Text style={{ color: colors.ink, fontWeight: '700' }}>{apiUrl}</Text>
            </Text>
            <Button
              label="Change or test API server URL"
              variant="secondary"
              icon="globe-outline"
              onPress={() => setServerModalOpen(true)}
            />
          </Card>

          <Card style={{ gap: 12 }}>
            <Text style={[styles.sectionTitle, { color: colors.inkMuted }]}>APPEARANCE</Text>
            <Button
              label={mode === 'light' ? 'Switch to sporty dark mode' : 'Switch to daylight light mode'}
              variant="secondary"
              icon={mode === 'light' ? 'moon' : 'sunny'}
              onPress={toggleTheme}
            />
          </Card>

          <Button
            label={signingOut ? 'Signing out...' : 'Sign out'}
            variant="danger"
            icon="log-out-outline"
            loading={signingOut}
            onPress={handleSignOut}
          />
        </ScrollView>

        <ServerUrlModal
          visible={serverModalOpen}
          currentUrl={apiUrl}
          onClose={() => setServerModalOpen(false)}
          onSave={updateApiUrl}
          onTest={testServerConnection}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 118,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heading: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  profileGlass: {
    borderRadius: 24,
  },
  profileInner: {
    padding: 18,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '900',
  },
  name: {
    fontSize: 19,
    fontWeight: '800',
  },
  email: {
    fontSize: 13,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  helper: {
    fontSize: 13,
    lineHeight: 19,
  },
});
