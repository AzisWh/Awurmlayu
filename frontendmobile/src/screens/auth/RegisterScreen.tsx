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
import { ApiError } from '../../api/client';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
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
            <View style={{ gap: 6 }}>
              <Text style={[styles.eyebrow, { color: colors.voltSoftInk }]}>JOIN PLAYON-APP DEV</Text>
              <Text style={[styles.title, { color: colors.ink }]}>Create runner account</Text>
              <Text style={[styles.subtitle, { color: colors.inkMuted }]}>
                Record GPS runs, RSVP for race events, and compete on club leaderboards.
              </Text>
            </View>

            <GlassSurface style={styles.cardGlass} contentStyle={styles.cardInner}>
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
                placeholder="runner@example.com"
              />
              <TextField
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                placeholder="At least 8 characters"
              />

              <Button
                label={submitting ? 'Creating account...' : 'CREATE ACCOUNT'}
                onPress={() => void handleRegister()}
                loading={submitting}
                haptic="medium"
              />

              <View style={styles.footerRow}>
                <Text style={{ color: colors.inkMuted, fontSize: 14 }}>Already registered?</Text>
                <Pressable onPress={() => navigation.goBack()}>
                  <Text style={[styles.linkText, { color: colors.accent }]}>Sign in</Text>
                </Pressable>
              </View>
            </GlassSurface>
          </ScrollView>
        </KeyboardAvoidingView>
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
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  cardGlass: {
    borderRadius: 24,
  },
  cardInner: {
    padding: 20,
    gap: 14,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
