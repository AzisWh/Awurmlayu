import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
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
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.heading, { color: colors.ink }]}>Profile & settings</Text>

        <Card style={{ gap: 8 }}>
          <View style={styles.headerRow}>
            <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.avatarText, { color: colors.accentSoftInk }]}>
                {(user?.name || 'AW').slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: colors.ink }]}>{user?.name || 'Runner'}</Text>
              <Text style={[styles.email, { color: colors.inkMuted }]}>{user?.email}</Text>
            </View>
          </View>
          <View style={styles.badgeRow}>
            <Badge label={formatRoleLabel(user?.role)} tone="accent" />
            <Badge
              label={`${user?.community_memberships.length ?? 0} communities`}
              tone="neutral"
            />
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Backend connection</Text>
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
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Appearance</Text>
          <Button
            label={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            variant="secondary"
            icon={mode === 'light' ? 'moon-outline' : 'sunny-outline'}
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
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
  },
  email: {
    fontSize: 13,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  helper: {
    fontSize: 13,
    lineHeight: 19,
  },
});
