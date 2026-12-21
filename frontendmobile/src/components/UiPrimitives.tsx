import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type ViewStyle,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/useThemeStore';
import { GlassSurface } from './GlassSurface';

type ButtonVariant = 'primary' | 'volt' | 'glass' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  compact?: boolean;
  haptic?: 'light' | 'medium' | 'none';
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
  compact = false,
  haptic = 'light',
}: ButtonProps) {
  const colors = useThemeStore((s) => s.colors);

  const handlePress = () => {
    if (haptic === 'medium') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (haptic === 'light') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress();
  };

  if (variant === 'glass') {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          { opacity: disabled || loading ? 0.55 : pressed ? 0.86 : 1 },
          style,
        ]}
      >
        <GlassSurface
          interactive
          style={[styles.glassBtnShell, compact && styles.glassBtnCompact]}
          contentStyle={[styles.buttonInner, compact && styles.buttonCompact]}
        >
          {loading ? (
            <ActivityIndicator size="small" color={colors.ink} />
          ) : (
            <>
              {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={colors.ink} /> : null}
              <Text
                style={[
                  styles.buttonText,
                  compact && styles.buttonTextCompact,
                  { color: colors.ink },
                ]}
              >
                {label}
              </Text>
            </>
          )}
        </GlassSurface>
      </Pressable>
    );
  }

  const bg =
    variant === 'primary'
      ? colors.accent
      : variant === 'volt'
        ? colors.volt
        : variant === 'danger'
          ? colors.danger
          : variant === 'secondary'
            ? colors.surfaceElevated
            : 'transparent';

  const fg =
    variant === 'primary'
      ? colors.accentFg
      : variant === 'volt'
        ? colors.voltFg
        : variant === 'danger'
          ? '#FFFFFF'
          : colors.ink;

  const borderColor = variant === 'secondary' ? colors.borderStrong : 'transparent';

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' ? 1 : 0,
          opacity: disabled || loading ? 0.55 : pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={fg} /> : null}
          <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: fg }]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

type BadgeTone = 'neutral' | 'accent' | 'volt' | 'success' | 'warning' | 'danger';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const colors = useThemeStore((s) => s.colors);
  const bg =
    tone === 'accent'
      ? colors.accentSoft
      : tone === 'volt'
        ? colors.voltSoft
        : tone === 'success'
          ? colors.successSoft
          : tone === 'warning'
            ? colors.warningSoft
            : tone === 'danger'
              ? colors.dangerSoft
              : colors.surfaceMuted;

  const fg =
    tone === 'accent'
      ? colors.accentSoftInk
      : tone === 'volt'
        ? colors.voltSoftInk
        : tone === 'success'
          ? colors.successSoftInk
          : tone === 'warning'
            ? colors.warningSoftInk
            : tone === 'danger'
              ? colors.dangerSoftInk
              : colors.inkMuted;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

interface StateBoxProps {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StateBox({ kind, title, description, actionLabel, onAction }: StateBoxProps) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View style={styles.stateBox}>
      {kind === 'loading' ? (
        <ActivityIndicator size="small" color={colors.accent} style={{ marginBottom: 10 }} />
      ) : (
        <Ionicons
          name={kind === 'error' ? 'alert-circle-outline' : 'flash-outline'}
          size={28}
          color={kind === 'error' ? colors.danger : colors.accent}
          style={{ marginBottom: 8 }}
        />
      )}
      <Text style={[styles.stateTitle, { color: colors.ink }]}>{title}</Text>
      <Text style={[styles.stateDesc, { color: colors.inkMuted }]}>{description}</Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: 14 }}>
          <Button label={actionLabel} onPress={onAction} variant="secondary" compact />
        </View>
      ) : null}
    </View>
  );
}

interface TextFieldProps extends TextInputProps {
  label: string;
  helper?: string;
}

export function TextField({ label, helper, style, secureTextEntry, ...rest }: TextFieldProps) {
  const colors = useThemeStore((s) => s.colors);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPasswordField = Boolean(secureTextEntry);

  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: colors.inkMuted }]}>{label}</Text>
      {isPasswordField ? (
        <View
          style={[
            styles.passwordWrap,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.borderStrong,
            },
          ]}
        >
          <TextInput
            placeholderTextColor={colors.inkMuted}
            secureTextEntry={!passwordVisible}
            style={[styles.passwordInput, { color: colors.ink }, style]}
            {...rest}
          />
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setPasswordVisible((prev) => !prev);
            }}
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
            style={styles.eyeButton}
          >
            <Ionicons
              name={passwordVisible ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.inkMuted}
            />
          </Pressable>
        </View>
      ) : (
        <TextInput
          placeholderTextColor={colors.inkMuted}
          style={[
            styles.input,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.borderStrong,
              color: colors.ink,
            },
            style,
          ]}
          {...rest}
        />
      )}
      {helper ? <Text style={[styles.helper, { color: colors.inkMuted }]}>{helper}</Text> : null}
    </View>
  );
}

interface ServerUrlModalProps {
  visible: boolean;
  currentUrl: string;
  onClose: () => void;
  onSave: (url: string) => Promise<string>;
  onTest: (url: string) => Promise<{ ok: boolean; detail: string }>;
}

export function ServerUrlModal({
  visible,
  currentUrl,
  onClose,
  onSave,
  onTest,
}: ServerUrlModalProps) {
  const colors = useThemeStore((s) => s.colors);
  const [draft, setDraft] = useState(currentUrl);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; detail: string } | null>(null);

  React.useEffect(() => {
    if (visible) {
      setDraft(currentUrl);
      setStatus(null);
    }
  }, [visible, currentUrl]);

  const handleTest = async () => {
    setTesting(true);
    setStatus(null);
    const result = await onTest(draft);
    setStatus(result);
    setTesting(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await onSave(draft);
    setSaving(false);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <GlassSurface style={styles.modalGlass} contentStyle={styles.modalCard}>
          <Text style={[styles.modalTitle, { color: colors.ink }]}>API Server URL</Text>
          <Text style={[styles.modalSubtitle, { color: colors.inkMuted }]}>
            Use your Mac Wi-Fi IP at home, or paste your ngrok / Cloudflare Tunnel HTTPS URL when
            running outside on 4G/5G.
          </Text>

          <TextField
            label="Backend URL"
            value={draft}
            onChangeText={setDraft}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://xxxx.ngrok-free.dev"
          />

          {status ? (
            <View
              style={[
                styles.alertBox,
                {
                  backgroundColor: status.ok ? colors.successSoft : colors.dangerSoft,
                  borderColor: status.ok ? colors.success : colors.danger,
                },
              ]}
            >
              <Text
                style={[
                  styles.alertText,
                  { color: status.ok ? colors.successSoftInk : colors.dangerSoftInk },
                ]}
              >
                {status.detail}
              </Text>
            </View>
          ) : null}

          <View style={styles.modalActions}>
            <Button label="Cancel" onPress={onClose} variant="ghost" compact />
            <Button
              label="Test"
              onPress={handleTest}
              variant="secondary"
              loading={testing}
              compact
            />
            <Button
              label="Save URL"
              onPress={handleSave}
              variant="primary"
              loading={saving}
              compact
            />
          </View>
        </GlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    paddingHorizontal: 20,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  glassBtnShell: {
    borderRadius: 999,
  },
  glassBtnCompact: {
    borderRadius: 999,
  },
  buttonInner: {
    minHeight: 50,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonCompact: {
    minHeight: 44,
    paddingHorizontal: 15,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  buttonTextCompact: {
    fontSize: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  stateDesc: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 20,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  passwordWrap: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
    fontSize: 15,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helper: {
    fontSize: 12,
    lineHeight: 17,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 7, 10, 0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  modalGlass: {
    borderRadius: 24,
  },
  modalCard: {
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  alertBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
