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
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useCommunities } from '../../hooks/useCommunities';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { Badge, Card, StateBox } from '../../components/UiPrimitives';
import { formatRoleLabel } from '../../utils/format';
import type { CommunitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<CommunitiesStackParamList, 'CommunitiesList'>;

export function CommunitiesScreen({ navigation }: Props) {
  const colors = useThemeStore((s) => s.colors);
  const user = useAuthStore((s) => s.user);
  const { data: communities = [], isLoading, isRefetching, error, refetch } = useCommunities();

  const errorMessage = error instanceof ApiError ? error.firstError() : error?.message || '';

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
              <View style={styles.brandRow}>
                <View style={[styles.logoPill, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.logoText, { color: colors.accentFg }]}>PO</Text>
                </View>
                <Text style={[styles.eyebrow, { color: colors.accentSoftInk }]}>
                  READY TO RUN · {(user?.name || 'RUNNER').toUpperCase()}
                </Text>
              </View>
              <Text style={[styles.heading, { color: colors.ink }]}>Running clubs</Text>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <Card>
                <StateBox
                  kind="loading"
                  title="Loading communities"
                  description="Fetching your active running clubs and upcoming sessions."
                />
              </Card>
            ) : error ? (
              <Card>
                <StateBox
                  kind="error"
                  title="Could not load communities"
                  description={errorMessage || 'Could not load communities.'}
                  actionLabel="Retry"
                  onAction={() => void refetch()}
                />
              </Card>
            ) : (
              <Card>
                <StateBox
                  kind="empty"
                  title="No communities yet"
                  description="Ask your running club Owner or Admin to add your email. You can still record personal GPS runs in the Record tab."
                />
              </Card>
            )
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                navigation.navigate('CommunityDetail', {
                  communityId: item.id,
                  communityName: item.name,
                })
              }
              style={({ pressed }) => ({ opacity: pressed ? 0.86 : 1 })}
            >
              <Card style={{ gap: 12 }}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <Badge label={formatRoleLabel(item.my_role)} tone="volt" />
                    <Text style={[styles.clubName, { color: colors.ink }]}>{item.name}</Text>
                  </View>
                  <View style={[styles.arrowCircle, { backgroundColor: colors.surfaceMuted }]}>
                    <Ionicons name="arrow-forward" size={18} color={colors.ink} />
                  </View>
                </View>

                {item.description ? (
                  <Text style={[styles.clubDesc, { color: colors.inkMuted }]} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}

                <View style={[styles.metricsRow, { borderTopColor: colors.border }]}>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricNum, { color: colors.ink }]}>
                      {item.members_count}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.inkMuted }]}>MEMBERS</Text>
                  </View>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricNum, { color: colors.ink }]}>
                      {item.running_schedules_count}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.inkMuted }]}>RUNS</Text>
                  </View>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricNum, { color: colors.accent }]}>
                      {item.events_count}
                    </Text>
                    <Text style={[styles.metricLbl, { color: colors.inkMuted }]}>EVENTS</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 118,
  },
  headerBlock: {
    gap: 8,
    marginBottom: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    fontSize: 11,
    fontWeight: '900',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heading: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clubName: {
    fontSize: 19,
    fontWeight: '800',
  },
  arrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clubDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  metricsRow: {
    flexDirection: 'row',
    paddingTop: 12,
    borderTopWidth: 1,
  },
  metricCol: {
    flex: 1,
  },
  metricNum: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  metricLbl: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginTop: 2,
  },
});
