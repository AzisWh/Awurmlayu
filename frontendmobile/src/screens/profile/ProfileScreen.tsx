import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { useRankedProfile } from '../../hooks/useRanked';
import type { ThemeMode } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import {
  AccentHeroCard,
  ConfirmDialog,
  SegmentedBar,
  SettingRow,
  SlantedProgressBar,
  SquareAvatar,
} from '../../components/PlayOnPrimitives';
import { Badge, ServerUrlModal } from '../../components/UiPrimitives';
import { formatRoleLabel } from '../../utils/format';

export function ProfileScreen() {
  const colors = useThemeStore((s) => s.colors);
  const mode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setThemeMode);
  const user = useAuthStore((s) => s.user);
  const apiUrl = useAuthStore((s) => s.apiUrl);
  const updateApiUrl = useAuthStore((s) => s.updateApiUrl);
  const testServerConnection = useAuthStore((s) => s.testServerConnection);
  const logout = useAuthStore((s) => s.logout);

  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const rankedQuery = useRankedProfile();
  const ranked = rankedQuery.data;

  const initials = (user?.name || 'PO').slice(0, 2).toUpperCase();
  const clubsCount = user?.community_memberships.length ?? 0;
  const displayHost = apiUrl.replace(/^https?:\/\//, '');

  const confirmSignOut = async () => {
    setSigningOut(true);
    await logout();
  };

  return (
    <AppBackdrop>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={[TYPE.headingPage, { color: colors.ink }]}>Profile</Text>

          {/* Identity Header */}
          <View style={styles.identityRow}>
            <SquareAvatar initials={initials} size={56} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[TYPE.headingItem, { color: colors.ink }]}>
                {user?.name || 'Runner'}
              </Text>
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>{user?.email}</Text>
              <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
                {formatRoleLabel(user?.role)}, {clubsCount} {clubsCount === 1 ? 'club' : 'clubs'}
              </Text>
            </View>
          </View>

          {/* Orange Level Hero Card */}
          <AccentHeroCard>
            <View style={{ gap: 2 }}>
              <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
                {ranked
                  ? `Level ${ranked.current_level}, ${ranked.total_xp} XP`
                  : 'Level 1, 0 XP'}
              </Text>
              <Text style={[TYPE.headingHero, { color: colors.accentFg }]}>
                {ranked ? ranked.athlete_title : 'Rookie'}
              </Text>
            </View>

            <SlantedProgressBar
              progress={(ranked?.level_progress_percent ?? 0) / 100}
              segments={28}
              variant="onAccent"
              height={7}
            />

            <View style={styles.rowBetween}>
              <Text
                style={[
                  TYPE.captionUnit,
                  { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                ]}
              >
                {ranked
                  ? `${ranked.completed_curated_routes_count}/${ranked.total_curated_routes_count} Semarang routes`
                  : '0/10 Semarang routes'}
              </Text>
              <Text
                style={[
                  TYPE.captionUnit,
                  { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                ]}
              >
                {ranked
                  ? `${ranked.xp_needed_for_next_level} XP to level ${ranked.current_level + 1}`
                  : '150 XP to level 2'}
              </Text>
            </View>
          </AccentHeroCard>

          {/* Badges / Unlock Status */}
          {ranked && ranked.badges.length > 0 ? (
            <View style={styles.badgesWrap}>
              {ranked.badges.slice(0, 8).map((b) => (
                <Badge key={b.badge_code} label={b.badge_name} tone="inverse" />
              ))}
            </View>
          ) : (
            <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>
              Finish your first Ranked run to unlock tier and route badges.{' '}
              {ranked?.pace_willi_unlocked
                ? 'Pace Willi is unlocked.'
                : 'Pace Willi is still locked.'}
            </Text>
          )}

          {/* Hairline Settings */}
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border }}>
            <SettingRow
              label="Appearance"
              right={
                <View style={{ width: 148 }}>
                  <SegmentedBar<ThemeMode>
                    compact
                    value={mode}
                    onChange={setThemeMode}
                    options={[
                      { value: 'dark', label: 'Dark' },
                      { value: 'light', label: 'Light' },
                    ]}
                  />
                </View>
              }
            />
            <SettingRow
              label="API server"
              subtitle={displayHost}
              showArrow
              onPress={() => setServerModalOpen(true)}
            />
          </View>

          {/* Destructive Sign Out Text Action */}
          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSignOutDialogOpen(true);
            }}
            style={({ pressed }) => [styles.signOutBtn, { opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[TYPE.labelSmall, { color: colors.danger }]}>Sign out</Text>
          </Pressable>
        </ScrollView>

        <ServerUrlModal
          visible={serverModalOpen}
          currentUrl={apiUrl}
          onClose={() => setServerModalOpen(false)}
          onSave={updateApiUrl}
          onTest={testServerConnection}
        />

        <ConfirmDialog
          visible={signOutDialogOpen}
          title="Sign out?"
          body="You will need to sign in again to sync runs and events."
          cancelLabel="Cancel"
          confirmLabel="Sign out"
          confirmTone="danger"
          loading={signingOut}
          onCancel={() => setSignOutDialogOpen(false)}
          onConfirm={() => void confirmSignOut()}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 18,
    paddingBottom: 120,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  signOutBtn: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
});
