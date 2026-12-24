import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useCommunities } from '../../hooks/useCommunities';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { RADIUS } from '../../theme/tokens';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import { AccentHeroCard, SquareAvatar } from '../../components/PlayOnPrimitives';
import { StateBox } from '../../components/UiPrimitives';
import { formatRoleLabel } from '../../utils/format';
import type { CommunitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<CommunitiesStackParamList, 'CommunitiesList'>;

export function CommunitiesScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const { data: communities = [], isLoading, isRefetching, error, refetch } = useCommunities();

  const errorMessage = error instanceof ApiError ? error.firstError() : error?.message || '';
  const initials = (user?.name || 'PO').slice(0, 2).toUpperCase();

  return (
    <AppBackdrop>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <FlatList
          data={communities}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.accent}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <View style={styles.userRow}>
                <SquareAvatar initials={initials} size={40} />
                <View style={{ gap: 1 }}>
                  <Text style={[TYPE.bodyStrong, { color: colors.ink }]}>
                    {user?.name || 'Runner'}
                  </Text>
                  <Text style={[TYPE.bodySmall, { color: colors.inkMuted }]}>Ready to run</Text>
                </View>
              </View>
              <Text style={[TYPE.headingPage, { color: colors.ink }]}>Running clubs</Text>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <StateBox
                kind="loading"
                title="Loading clubs"
                description="Fetching your active running clubs and upcoming sessions."
              />
            ) : error ? (
              <StateBox
                kind="error"
                title="Could not load clubs"
                description={errorMessage || 'Could not load communities.'}
                actionLabel="Retry"
                onAction={() => void refetch()}
              />
            ) : (
              <StateBox
                kind="empty"
                title="No clubs yet"
                description="Ask your running club Owner or Admin to add your email. You can still record personal GPS runs in the Record tab."
                showWatermark
              />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                navigation.navigate('CommunityDetail', {
                  communityId: item.id,
                  communityName: item.name,
                });
              }}
              style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
            >
              <AccentHeroCard style={styles.clubCard}>
                <View style={{ gap: 6 }}>
                  <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
                    {formatRoleLabel(item.my_role)}
                  </Text>
                  <Text style={[TYPE.headingHero, { color: colors.accentFg }]}>
                    {item.name}
                  </Text>
                  {item.description ? (
                    <Text
                      style={[TYPE.body, { color: colors.accentFg, opacity: 0.9 }]}
                      numberOfLines={3}
                    >
                      {item.description}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.clubBottomRow}>
                  <View style={styles.metricsGroup}>
                    <View style={styles.metricCol}>
                      <Text
                        style={[
                          TYPE.headingSection,
                          { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {item.members_count}
                      </Text>
                      <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>members</Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text
                        style={[
                          TYPE.headingSection,
                          { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {item.running_schedules_count}
                      </Text>
                      <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>runs</Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text
                        style={[
                          TYPE.headingSection,
                          { color: colors.accentFg, fontVariant: ['tabular-nums'] },
                        ]}
                      >
                        {item.events_count}
                      </Text>
                      <Text style={[TYPE.captionUnit, { color: colors.accentFg }]}>events</Text>
                    </View>
                  </View>

                  <View style={[styles.arrowSquare, { backgroundColor: colors.onAccentBg }]}>
                    <Ionicons name="arrow-forward" size={20} color={colors.onAccentText} />
                  </View>
                </View>
              </AccentHeroCard>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 16,
    paddingBottom: 120,
  },
  headerBlock: {
    gap: 18,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clubCard: {
    gap: 20,
    padding: 18,
  },
  clubBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  metricsGroup: {
    flexDirection: 'row',
    gap: 22,
    flex: 1,
  },
  metricCol: {
    gap: 2,
  },
  arrowSquare: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
