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
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/useThemeStore';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  compact?: boolean;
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
}: ButtonProps) {
  const colors = useThemeStore((s) => s.colors);

  const bg =
    variant === 'primary'
      ? colors.accent
      : variant === 'danger'
        ? colors.danger
        : variant === 'secondary'
          ? colors.surface
          : 'transparent';

  const fg =
    variant === 'primary'
      ? colors.accentFg
      : variant === 'danger'
        ? '#FFFFFF'
        : colors.ink;

  const borderColor =
    variant === 'secondary' ? colors.border : 'transparent';

  return (
    <Pressable
      onPress={onPress}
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
          opacity: disabled || loading ? 0.55 : pressed ? 0.85 : 1,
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

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const colors = useThemeStore((s) => s.colors);
  const bg =
    tone === 'accent'
      ? colors.accentSoft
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
          name={kind === 'error' ? 'alert-circle-outline' : 'trail-sign-outline'}
          size={28}
          color={kind === 'error' ? colors.danger : colors.inkMuted}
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

export function TextField({ label, helper, style, ...rest }: TextFieldProps) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.inkMuted}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: colors.borderStrong,
            color: colors.ink,
          },
          style,
        ]}
        {...rest}
      />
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
        <View
          style={[
            styles.modalCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.modalTitle, { color: colors.ink }]}>API Server URL</Text>
          <Text style={[styles.modalSubtitle, { color: colors.inkMuted }]}>
            Use your Mac Wi-Fi IP (http://192.168.1.11:5050) at home, or paste your ngrok /
            Cloudflare Tunnel HTTPS URL when testing outside on 4G/5G.
          </Text>

          <TextField
            label="Backend URL"
            value={draft}
            onChangeText={setDraft}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://xxxx.ngrok-free.app"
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonCompact: {
    minHeight: 44,
    paddingHorizontal: 14,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  buttonTextCompact: {
    fontSize: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateDesc: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  helper: {
    fontSize: 12,
    lineHeight: 17,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(19, 18, 16, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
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
    borderRadius: 10,
    padding: 12,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
});
