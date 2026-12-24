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
import { RADIUS } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { SquareAvatar } from '../../components/PlayOnPrimitives';
import { Button, TextField } from '../../components/UiPrimitives';
import type { AuthStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const register = useAuthStore((s) => s.register);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async () => {
    setError('');
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError('Enter your name, email, and a password of at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await register(name, email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.firstError() : 'Registration failed.');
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
              <Pressable
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                style={styles.backBtn}
              >
                <Ionicons name="chevron-back" size={24} color={colors.ink} />
              </Pressable>
              <View style={styles.brandRow}>
                <SquareAvatar initials="PO" size={32} />
                <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>playon-app dev</Text>
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={[TYPE.headingHero, { color: colors.ink }]}>Create account</Text>
              <Text style={[TYPE.body, { color: colors.inkMuted }]}>
                Record GPS runs, climb Ranked tiers, and compete on club leaderboards.
              </Text>
            </View>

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
                label="Full name"
                value={name}
                onChangeText={setName}
                placeholder="Your Name"
              />
              <TextField
                label="Email address"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="runner@playon.test"
              />
              <TextField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="At least 8 characters"
              />

              <View style={styles.ctaStack}>
                <Button
                  label={submitting ? 'Creating account...' : 'Create account'}
                  arrow
                  variant="primary"
                  onPress={() => void handleRegister()}
                  loading={submitting}
                  haptic="medium"
                />
                <Button
                  label="Back to sign in"
                  variant="outline"
                  onPress={() => navigation.goBack()}
                />
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 20,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
});
