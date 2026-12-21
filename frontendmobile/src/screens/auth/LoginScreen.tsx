import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { Button, Card, ServerUrlModal, TextField } from '../../components/UiPrimitives';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const mode = useThemeStore((s) => s.mode);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const login = useAuthStore((s) => s.login);
  const apiUrl = useAuthStore((s) => s.apiUrl);
  const updateApiUrl = useAuthStore((s) => s.updateApiUrl);
  const testServerConnection = useAuthStore((s) => s.testServerConnection);

  const [email, setEmail] = useState('member@awurawurun.test');
  const [password, setPassword] = useState('MemberPassword123!');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [serverModalOpen, setServerModalOpen] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.firstError() : 'Sign in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <View style={[styles.logoBox, { backgroundColor: colors.accent }]}>
                <Text style={[styles.logoText, { color: colors.accentFg }]}>AW</Text>
              </View>
              <Text style={[styles.brandName, { color: colors.ink }]}>Awurawurun</Text>
            </View>
            <Pressable
              onPress={toggleTheme}
              style={[styles.iconPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
              accessibilityRole="button"
              accessibilityLabel="Toggle color theme"
            >
              <Ionicons
                name={mode === 'light' ? 'moon-outline' : 'sunny-outline'}
                size={18}
                color={colors.ink}
              />
            </Pressable>
          </View>

          <View style={styles.hero}>
            <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>Runner mobile app</Text>
            <Text style={[styles.headline, { color: colors.ink }]}>
              Track GPS runs, join community events, and climb the club leaderboard.
            </Text>
          </View>

          <Card style={{ gap: 14 }}>
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Sign in</Text>

            {error ? (
              <View
                style={[
                  styles.errorBanner,
                  { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                ]}
              >
                <Text style={[styles.errorText, { color: colors.dangerSoftInk }]}>{error}</Text>
              </View>
            ) : null}

            <TextField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="member@awurawurun.test"
            />

            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
            />

            <Button
              label={submitting ? 'Signing in...' : 'Sign in'}
              onPress={handleLogin}
              loading={submitting}
              style={{ marginTop: 4 }}
            />

            <View style={styles.footerLinkRow}>
              <Text style={{ color: colors.inkMuted, fontSize: 14 }}>New runner?</Text>
              <Pressable onPress={() => navigation.navigate('Register')}>
                <Text style={[styles.linkText, { color: colors.accent }]}>Create account</Text>
              </Pressable>
            </View>
          </Card>

          <Pressable
            onPress={() => setServerModalOpen(true)}
            style={[
              styles.serverBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.serverLabel, { color: colors.inkMuted }]}>API server</Text>
              <Text style={[styles.serverUrl, { color: colors.ink }]} numberOfLines={1}>
                {apiUrl}
              </Text>
            </View>
            <Text style={[styles.linkText, { color: colors.accent }]}>Change</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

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
    padding: 20,
    gap: 20,
    flexGrow: 1,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontWeight: '800',
    fontSize: 13,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '700',
  },
  iconPill: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { gap: 8 },
  eyebrow: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  headline: {
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 33,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  footerLinkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '700',
  },
  serverBar: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  serverLabel: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  serverUrl: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
});
