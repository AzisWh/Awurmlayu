import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../api/client';
import { useCommunities } from '../../hooks/useCommunities';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemeStore } from '../../stores/useThemeStore';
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
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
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
            <Text style={[styles.greeting, { color: colors.inkMuted }]}>
              Welcome back, {user?.name || 'Runner'}
            </Text>
            <Text style={[styles.heading, { color: colors.ink }]}>Your running communities</Text>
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
                description="Ask your running club Owner or Admin to add your email to a community. You can still record personal GPS runs from the Record tab."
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
            style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1 })}
          >
            <Card style={{ gap: 10 }}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.clubName, { color: colors.ink }]}>{item.name}</Text>
                  <Badge label={formatRoleLabel(item.my_role)} tone="accent" />
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.inkMuted} />
              </View>

              {item.description ? (
                <Text style={[styles.clubDesc, { color: colors.inkMuted }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}

              <View style={[styles.metricsRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.metricText, { color: colors.inkMuted }]}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{item.members_count}</Text>{' '}
                  members
                </Text>
                <Text style={[styles.metricText, { color: colors.inkMuted }]}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>
                    {item.running_schedules_count}
                  </Text>{' '}
                  runs
                </Text>
                <Text style={[styles.metricText, { color: colors.inkMuted }]}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{item.events_count}</Text>{' '}
                  events
                </Text>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  headerBlock: {
    gap: 2,
    marginBottom: 4,
  },
  greeting: {
    fontSize: 13,
    fontWeight: '600',
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clubName: {
    fontSize: 17,
    fontWeight: '700',
  },
  clubDesc: {
    fontSize: 14,
    lineHeight: 20,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  metricText: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
});
