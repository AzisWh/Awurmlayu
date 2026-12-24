import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../stores/useThemeStore';
import { RADIUS } from '../theme/tokens';
import { FONTS, TYPE } from '../theme/typography';

/**
 * Concentric running-track corner arcs used on orange hero cards & empty states.
 */
export function TrackArcsSvg({
  color,
  size = 180,
  position = 'topRight',
}: {
  color?: string;
  size?: number;
  position?: 'topRight' | 'bottomRight';
}) {
  const colors = useThemeStore((s) => s.colors);
  const stroke = color ?? colors.trackArc;
  const cx = position === 'topRight' ? size : size;
  const cy = position === 'topRight' ? 0 : size;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.arcWrap,
        position === 'topRight' ? styles.arcTopRight : styles.arcBottomRight,
        { width: size, height: size },
      ]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {[0.38, 0.52, 0.66, 0.8, 0.94].map((ratio, idx) => (
          <Circle
            key={idx}
            cx={cx}
            cy={cy}
            r={size * ratio}
            stroke={stroke}
            strokeWidth={1.35}
            fill="none"
          />
        ))}
      </Svg>
    </View>
  );
}

/**
 * Signature solid Signal Orange (#FF5A1F) hero card with dark ink and track arcs.
 */
export function AccentHeroCard({
  children,
  style,
  showArcs = true,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  showArcs?: boolean;
}) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View
      style={[
        styles.accentCard,
        { backgroundColor: colors.accent },
        style,
      ]}
    >
      {showArcs ? <TrackArcsSvg color={colors.trackArc} size={172} position="topRight" /> : null}
      {children}
    </View>
  );
}

/**
 * 28-segment slanted parallelogram progress bar (XP, Splash, Loading).
 */
export function SlantedProgressBar({
  progress,
  segments = 28,
  variant = 'onAccent',
  height = 8,
}: {
  progress: number;
  segments?: number;
  variant?: 'default' | 'onAccent' | 'splash';
  height?: number;
}) {
  const colors = useThemeStore((s) => s.colors);
  const clamped = Math.max(0, Math.min(1, progress));
  const filledCount = Math.round(clamped * segments);

  const onColor =
    variant === 'onAccent'
      ? colors.accentFg
      : variant === 'splash'
        ? colors.splashBarOn
        : colors.accent;

  const offColor =
    variant === 'onAccent'
      ? colors.barOffOnAccent
      : variant === 'splash'
        ? colors.splashBarOff
        : colors.barOff;

  return (
    <View style={[styles.slantedRow, { height }]}>
      {Array.from({ length: segments }, (_, i) => (
        <View
          key={i}
          style={[
            styles.slantedSeg,
            {
              backgroundColor: i < filledCount ? onColor : offColor,
            },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * 4-tick slanted difficulty bars (1=Beginner, 2=Medium, 3=Hard, 4=Pace Willi).
 */
export function TierBars({
  level,
  tone = 'default',
}: {
  level: 1 | 2 | 3 | 4;
  tone?: 'default' | 'onInverse' | 'onAccent';
}) {
  const colors = useThemeStore((s) => s.colors);

  const onColor =
    tone === 'onAccent'
      ? colors.accentFg
      : tone === 'onInverse'
        ? colors.onInverseText
        : colors.ink;

  const offColor =
    tone === 'onAccent'
      ? colors.barOffOnAccent
      : tone === 'onInverse'
        ? colors.barOffInverse
        : colors.barOff;

  return (
    <View style={styles.tierBarsRow}>
      {[1, 2, 3, 4].map((tick) => (
        <View
          key={tick}
          style={[
            styles.tierBarTick,
            { backgroundColor: tick <= level ? onColor : offColor },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * Rounded square orange avatar with bold condensed italic initials.
 */
export function SquareAvatar({
  initials,
  size = 44,
}: {
  initials: string;
  size?: number;
}) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View
      style={[
        styles.avatarSquare,
        {
          width: size,
          height: size,
          backgroundColor: colors.accent,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: FONTS.displayBlack,
          fontSize: Math.round(size * 0.44),
          lineHeight: Math.round(size * 0.48),
          color: colors.accentFg,
          paddingRight: 2,
        }}
      >
        {initials.slice(0, 2).toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * Horizontal underline tab bar with 2px orange active bar.
 */
export function UnderlineTabs<T extends string>({
  tabs,
  activeKey,
  onSelect,
}: {
  tabs: { key: T; label: string }[];
  activeKey: T;
  onSelect: (key: T) => void;
}) {
  const colors = useThemeStore((s) => s.colors);

  return (
    <View style={[styles.underlineTabsRow, { borderBottomColor: colors.border }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <Pressable
            key={tab.key}
            onPress={() => {
              void Haptics.selectionAsync();
              onSelect(tab.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.underlineTabItem,
              active && { borderBottomWidth: 2, borderBottomColor: colors.accent },
            ]}
          >
            <Text
              style={[
                TYPE.labelRow,
                { color: active ? colors.ink : colors.inkMuted },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Sharp 6px filter chip (active = inverse fill, inactive = surface + border).
 */
export function SharpChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.sharpChip,
        {
          backgroundColor: active ? colors.inverseBg : colors.surface,
          borderColor: active ? colors.inverseBg : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={[
          TYPE.labelSmall,
          { color: active ? colors.onInverseText : colors.ink },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Flat segmented control (6px radius, inverse active segment).
 */
export function SegmentedBar<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  compact?: boolean;
}) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View
      style={[
        styles.segmentedShell,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              void Haptics.selectionAsync();
              onChange(opt.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.segmentItem,
              compact && styles.segmentItemCompact,
              active && { backgroundColor: colors.inverseBg },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                compact ? TYPE.labelSmall : TYPE.labelRow,
                { color: active ? colors.onInverseText : colors.inkMuted },
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Hairline-divided specification / rule row (used on Ranked Own Route & Route Preview).
 */
export function RuleRow({
  value,
  description,
  isLast = false,
}: {
  value: string;
  description: string;
  isLast?: boolean;
}) {
  const colors = useThemeStore((s) => s.colors);
  return (
    <View
      style={[
        styles.ruleRow,
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <Text style={[TYPE.labelRow, { color: colors.ink, minWidth: 74, fontVariant: ['tabular-nums'] }]}>
        {value}
      </Text>
      <Text style={[TYPE.body, { color: colors.inkMuted, flex: 1 }]}>{description}</Text>
    </View>
  );
}

/**
 * Hairline-divided setting row (used on Profile, Login API server row, Share Studio).
 */
export function SettingRow({
  label,
  subtitle,
  right,
  onPress,
  showArrow = false,
  isLast = false,
}: {
  label: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  showArrow?: boolean;
  isLast?: boolean;
}) {
  const colors = useThemeStore((s) => s.colors);
  const content = (
    <View
      style={[
        styles.settingRow,
        !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
      ]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[TYPE.labelRow, { color: colors.ink }]}>{label}</Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {showArrow ? <Ionicons name="arrow-forward" size={18} color={colors.ink} /> : null}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1 })}
      >
        {content}
      </Pressable>
    );
  }
  return content;
}

/**
 * PlayOn flat sharp confirmation dialog (60% scrim + 10px radius surface card).
 */
export function ConfirmDialog({
  visible,
  title,
  body,
  cancelLabel = 'Cancel',
  confirmLabel = 'Confirm',
  confirmTone = 'danger',
  loading = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  body: string;
  cancelLabel?: string;
  confirmLabel?: string;
  confirmTone?: 'danger' | 'primary';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const colors = useThemeStore((s) => s.colors);
  const confirmBg = confirmTone === 'danger' ? colors.danger : colors.accent;
  const confirmFg = confirmTone === 'danger' ? colors.onDangerText : colors.accentFg;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.dialogScrim, { backgroundColor: colors.scrim }]}>
        <View
          style={[
            styles.dialogCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[TYPE.headingScreen, { color: colors.ink }]}>{title}</Text>
          <Text style={[TYPE.body, { color: colors.inkMuted }]}>{body}</Text>
          <View style={styles.dialogActions}>
            <Pressable
              onPress={onCancel}
              disabled={loading}
              style={({ pressed }) => [
                styles.dialogBtn,
                {
                  backgroundColor: colors.quietBg,
                  opacity: pressed || loading ? 0.7 : 1,
                },
              ]}
            >
              <Text style={[TYPE.labelButton, { color: colors.ink }]}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={loading}
              style={({ pressed }) => [
                styles.dialogBtn,
                {
                  backgroundColor: confirmBg,
                  opacity: pressed || loading ? 0.75 : 1,
                },
              ]}
            >
              <Text style={[TYPE.labelButton, { color: confirmFg }]}>
                {loading ? 'Working...' : confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  arcWrap: {
    position: 'absolute',
    overflow: 'hidden',
  },
  arcTopRight: {
    top: 0,
    right: 0,
  },
  arcBottomRight: {
    bottom: 0,
    right: 0,
  },
  accentCard: {
    borderRadius: RADIUS.md,
    padding: 16,
    gap: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  slantedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    width: '100%',
  },
  slantedSeg: {
    flex: 1,
    height: '100%',
    borderRadius: 1,
    transform: [{ skewX: '-18deg' }],
  },
  tierBarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  tierBarTick: {
    width: 4,
    height: 10,
    borderRadius: 1,
    transform: [{ skewX: '-18deg' }],
  },
  avatarSquare: {
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  underlineTabsRow: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
  },
  underlineTabItem: {
    paddingVertical: 12,
    marginBottom: -1,
  },
  sharpChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedShell: {
    flexDirection: 'row',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentItemCompact: {
    minHeight: 36,
    paddingHorizontal: 10,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 14,
    paddingVertical: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
    minHeight: 54,
  },
  dialogScrim: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  dialogCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  dialogBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
});
