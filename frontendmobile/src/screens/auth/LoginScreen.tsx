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
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
import { Button, ServerUrlModal, TextField } from '../../components/UiPrimitives';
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

  const [email, setEmail] = useState('member@playon.test');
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
    <AppBackdrop>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.topRow}>
              <View style={styles.brandRow}>
                <View style={[styles.logoBox, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.logoText, { color: colors.accentFg }]}>PO</Text>
                </View>
                <Text style={[styles.brandName, { color: colors.ink }]}>playon-app dev</Text>
              </View>
              <Pressable
                onPress={toggleTheme}
                accessibilityRole="button"
                accessibilityLabel="Toggle color theme"
              >
                <GlassSurface interactive style={styles.iconPill} contentStyle={styles.iconInner}>
                  <Ionicons
                    name={mode === 'light' ? 'moon' : 'sunny'}
                    size={18}
                    color={colors.ink}
                  />
                </GlassSurface>
              </Pressable>
            </View>

            <View style={styles.hero}>
              <Text style={[styles.eyebrow, { color: colors.voltSoftInk }]}>
                LIVE GPS · CLUBS · LEADERBOARDS
              </Text>
              <Text style={[styles.headline, { color: colors.ink }]}>
                Track every stride. Run with your club.
              </Text>
            </View>

            <GlassSurface style={styles.cardGlass} contentStyle={styles.cardInner}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Runner sign in</Text>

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
                placeholder="member@playon.test"
              />

              <TextField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="Enter password"
              />

              <Button
                label={submitting ? 'Signing in...' : 'SIGN IN'}
                onPress={() => void handleLogin()}
                loading={submitting}
                haptic="medium"
                style={{ marginTop: 4 }}
              />

              <View style={styles.footerLinkRow}>
                <Text style={{ color: colors.inkMuted, fontSize: 14 }}>New runner?</Text>
                <Pressable onPress={() => navigation.navigate('Register')}>
                  <Text style={[styles.linkText, { color: colors.accent }]}>Create account</Text>
                </Pressable>
              </View>
            </GlassSurface>

            <Pressable onPress={() => setServerModalOpen(true)}>
              <GlassSurface interactive style={styles.serverGlass} contentStyle={styles.serverBar}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.serverLabel, { color: colors.inkMuted }]}>API SERVER</Text>
                  <Text style={[styles.serverUrl, { color: colors.ink }]} numberOfLines={1}>
                    {apiUrl}
                  </Text>
                </View>
                <Text style={[styles.linkText, { color: colors.accent }]}>Change</Text>
              </GlassSurface>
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
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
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
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontWeight: '900',
    fontSize: 13,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  iconPill: {
    borderRadius: 999,
  },
  iconInner: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { gap: 8 },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  headline: {
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  cardGlass: {
    borderRadius: 24,
  },
  cardInner: {
    padding: 20,
    gap: 14,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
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
    fontWeight: '800',
  },
  serverGlass: {
    borderRadius: 18,
  },
  serverBar: {
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  serverLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  serverUrl: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
});
