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
import * as Haptics from 'expo-haptics';
import { ApiError } from '../../api/client';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { SquareAvatar } from '../../components/PlayOnPrimitives';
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

  const displayHost = apiUrl.replace(/^https?:\/\//, '');

  return (
    <AppBackdrop>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {/* Top Brand + Theme Mode Switch */}
            <View style={styles.topRow}>
              <View style={styles.brandRow}>
                <SquareAvatar initials="PO" size={34} />
                <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>playon-app dev</Text>
              </View>
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  toggleTheme();
                }}
                accessibilityRole="button"
                accessibilityLabel="Toggle color theme"
                style={({ pressed }) => [
                  styles.modeBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text style={[TYPE.labelSmall, { color: colors.ink }]}>
                  {mode === 'dark' ? 'Light mode' : 'Dark mode'}
                </Text>
              </Pressable>
            </View>

            {/* Editorial Athletic Hero */}
            <View style={styles.mainContent}>
              <Text style={[TYPE.headingHero, { color: colors.ink }]}>
                Track every stride.{'\n'}Run with your club.
              </Text>

              {error ? (
                <View
                  style={[
                    styles.errorBanner,
                    { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
                  ]}
                >
                  <Text style={[TYPE.bodySmall, { color: colors.dangerSoftInk }]}>{error}</Text>
                </View>
              ) : null}

              <View style={styles.formStack}>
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

                <View style={styles.ctaStack}>
                  <Button
                    label={submitting ? 'Signing in...' : 'Sign in'}
                    arrow
                    variant="primary"
                    onPress={() => void handleLogin()}
                    loading={submitting}
                    haptic="medium"
                  />
                  <Button
                    label="Create account"
                    variant="outline"
                    onPress={() => navigation.navigate('Register')}
                  />
                </View>
              </View>
            </View>

            {/* Bottom Hairline API Server Bar */}
            <Pressable
              onPress={() => setServerModalOpen(true)}
              style={({ pressed }) => [
                styles.serverRow,
                { borderTopColor: colors.border, opacity: pressed ? 0.78 : 1 },
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[TYPE.labelSmall, { color: colors.ink }]}>API server</Text>
                <Text numberOfLines={1} style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                  {displayHost}
                </Text>
              </View>
              <Text style={[TYPE.labelSmall, { color: colors.accentText }]}>Change</Text>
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
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24,
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 24,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modeBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainContent: {
    gap: 22,
  },
  formStack: {
    gap: 14,
  },
  ctaStack: {
    gap: 10,
    marginTop: 6,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
  },
  serverRow: {
    borderTopWidth: 1,
    paddingTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 54,
  },
});
