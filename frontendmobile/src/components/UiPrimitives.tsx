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
import { RADIUS } from '../theme/tokens';
import { TYPE } from '../theme/typography';
import { GlassSurface } from './GlassSurface';
import { SlantedProgressBar, TrackArcsSvg } from './PlayOnPrimitives';

type ButtonVariant =
  | 'primary'
  | 'inverse'
  | 'onAccent'
  | 'surface'
  | 'outline'
  | 'quiet'
  | 'danger'
  | 'ghost'
  | 'volt'
  | 'glass'
  | 'secondary';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  arrow?: boolean;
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
  arrow = false,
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
                  compact ? TYPE.labelSmall : TYPE.labelButton,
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
      : variant === 'inverse'
        ? colors.inverseBg
        : variant === 'onAccent'
          ? colors.onAccentBg
          : variant === 'surface'
            ? colors.surface
            : variant === 'quiet' || variant === 'secondary'
              ? colors.quietBg
              : variant === 'danger'
                ? colors.danger
                : variant === 'volt'
                  ? colors.volt
                  : 'transparent';

  const fg =
    variant === 'primary'
      ? colors.accentFg
      : variant === 'inverse'
        ? colors.onInverseText
        : variant === 'onAccent'
          ? colors.onAccentText
          : variant === 'danger'
            ? colors.onDangerText
            : variant === 'volt'
              ? colors.voltFg
              : colors.ink;

  const hasBorder = variant === 'outline' || variant === 'surface';
  const borderColor = hasBorder ? colors.border : 'transparent';

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        arrow && styles.buttonArrow,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: hasBorder ? 1 : 0,
          opacity: disabled || loading ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : arrow ? (
        <>
          <View style={styles.arrowLeftGroup}>
            {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={fg} /> : null}
            <Text style={[compact ? TYPE.labelSmall : TYPE.labelButton, { color: fg }]}>
              {label}
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={compact ? 17 : 20} color={fg} />
        </>
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={compact ? 16 : 18} color={fg} /> : null}
          <Text style={[compact ? TYPE.labelSmall : TYPE.labelButton, { color: fg }]}>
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

type BadgeTone = 'neutral' | 'accent' | 'volt' | 'success' | 'warning' | 'danger' | 'inverse';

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
              : tone === 'inverse'
                ? colors.inverseBg
                : colors.surfaceMuted;

  const fg =
    tone === 'accent'
      ? colors.accentText
      : tone === 'volt'
        ? colors.voltSoftInk
        : tone === 'success'
          ? colors.successSoftInk
          : tone === 'warning'
            ? colors.warningSoftInk
            : tone === 'danger'
              ? colors.dangerSoftInk
              : tone === 'inverse'
                ? colors.onInverseText
                : colors.inkMuted;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[TYPE.captionUnit, { color: fg }]}>{label}</Text>
    </View>
  );
}

interface StateBoxProps {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  showWatermark?: boolean;
}

export function StateBox({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  showWatermark = false,
}: StateBoxProps) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View style={styles.stateBox}>
      {showWatermark ? (
        <TrackArcsSvg color={colors.border} size={220} position="bottomRight" />
      ) : null}
      <Text style={[TYPE.headingScreen, { color: kind === 'error' ? colors.danger : colors.ink }]}>
        {title}
      </Text>
      <Text style={[TYPE.body, { color: colors.inkMuted, marginTop: 6 }]}>{description}</Text>
      {kind === 'loading' ? (
        <View style={{ marginTop: 18, width: '100%' }}>
          <SlantedProgressBar progress={0.42} segments={24} variant="default" height={8} />
        </View>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: 16, alignSelf: 'flex-start' }}>
          <Button label={actionLabel} onPress={onAction} variant="outline" compact />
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
      <Text style={[TYPE.captionStrong, { color: colors.inkMuted }]}>{label}</Text>
      {isPasswordField ? (
        <View
          style={[
            styles.passwordWrap,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <TextInput
            placeholderTextColor={colors.inkMuted}
            secureTextEntry={!passwordVisible}
            style={[TYPE.bodyField, styles.passwordInput, { color: colors.ink }, style]}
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
            TYPE.bodyField,
            styles.input,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.ink,
            },
            style,
          ]}
          {...rest}
        />
      )}
      {helper ? <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>{helper}</Text> : null}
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
      <View style={[styles.modalBackdrop, { backgroundColor: colors.scrim }]}>
        <View
          style={[
            styles.modalCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[TYPE.headingScreen, { color: colors.ink }]}>API server</Text>
          <Text style={[TYPE.body, { color: colors.inkMuted }]}>
            Use your local Wi-Fi IP, ngrok HTTPS tunnel, or MonsterASP server URL.
          </Text>

          <TextField
            label="Backend URL"
            value={draft}
            onChangeText={setDraft}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="http://mlayu-api-dev.runasp.net"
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
                  TYPE.bodySmall,
                  { color: status.ok ? colors.successSoftInk : colors.dangerSoftInk },
                ]}
              >
                {status.detail}
              </Text>
            </View>
          ) : null}

          <View style={styles.modalActions}>
            <Button label="Cancel" onPress={onClose} variant="quiet" compact style={{ flex: 1 }} />
            <Button
              label="Test"
              onPress={handleTest}
              variant="outline"
              loading={testing}
              compact
              style={{ flex: 1 }}
            />
            <Button
              label="Save"
              onPress={handleSave}
              variant="primary"
              loading={saving}
              compact
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonArrow: {
    justifyContent: 'space-between',
  },
  arrowLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glassBtnShell: {
    borderRadius: RADIUS.md,
  },
  glassBtnCompact: {
    borderRadius: RADIUS.md,
  },
  buttonInner: {
    minHeight: 50,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonCompact: {
    minHeight: 42,
    paddingHorizontal: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 16,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    alignSelf: 'flex-start',
  },
  stateBox: {
    paddingVertical: 20,
    paddingHorizontal: 4,
    minHeight: 160,
    position: 'relative',
    overflow: 'hidden',
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
  },
  passwordWrap: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    minHeight: 48,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  alertBox: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 12,
  },
});
