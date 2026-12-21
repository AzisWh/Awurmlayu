import React, { useEffect } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError, buildAbsoluteUrl, getAuthHeaders } from '../../api/client';
import {
  useCancelRegistrationMutation,
  useEventDetail,
  useMyEventRegistration,
  useRegisterEventMutation,
} from '../../hooks/useEvents';
import { useThemeStore } from '../../stores/useThemeStore';
import { Badge, Button, Card, StateBox } from '../../components/UiPrimitives';
import { RouteMap } from '../../components/RouteMap';
import { formatDateTime } from '../../utils/format';
import type { CommunitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<CommunitiesStackParamList, 'EventDetail'>;

export function EventDetailScreen({ route, navigation }: Props) {
  const { communityId, eventId, eventTitle } = route.params;
  const colors = useThemeStore((s) => s.colors);

  const eventQuery = useEventDetail(communityId, eventId);
  const regQuery = useMyEventRegistration(eventId);
  const registerMutation = useRegisterEventMutation(eventId);
  const cancelMutation = useCancelRegistrationMutation(eventId);

  useEffect(() => {
    navigation.setOptions({ title: eventTitle });
  }, [navigation, eventTitle]);

  const busy = registerMutation.isPending || cancelMutation.isPending;

  const handleRegister = async () => {
    try {
      await registerMutation.mutateAsync();
      Alert.alert('Registered', 'You are registered for this event.');
    } catch (err) {
      Alert.alert(
        'Registration failed',
        err instanceof ApiError ? err.firstError() : 'Could not register for event.',
      );
    }
  };

  const handleCancel = () => {
    Alert.alert('Cancel registration?', 'Your spot will be released back to the community.', [
      { text: 'Keep spot', style: 'cancel' },
      {
        text: 'Cancel registration',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelMutation.mutateAsync();
          } catch (err) {
            Alert.alert(
              'Error',
              err instanceof ApiError ? err.firstError() : 'Could not cancel registration.',
            );
          }
        },
      },
    ]);
  };

  if (eventQuery.isLoading || regQuery.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg, padding: 16 }]}>
        <Card>
          <StateBox
            kind="loading"
            title="Loading event"
            description="Fetching schedule, poster, and your registration status."
          />
        </Card>
      </View>
    );
  }

  const err = eventQuery.error || regQuery.error;
  const ev = eventQuery.data;
  const reg = regQuery.data;

  if (err || !ev) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg, padding: 16 }]}>
        <Card>
          <StateBox
            kind="error"
            title="Could not load event"
            description={err instanceof ApiError ? err.firstError() : err?.message || 'Event not found.'}
            actionLabel="Retry"
            onAction={() => {
              void eventQuery.refetch();
              void regQuery.refetch();
            }}
          />
        </Card>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.scroll}
    >
      {ev.poster_url ? (
        <View
          style={[
            styles.posterWrap,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
          ]}
        >
          <Image
            source={{
              uri: buildAbsoluteUrl(ev.poster_url),
              headers: getAuthHeaders(),
            }}
            style={styles.poster}
            resizeMode="cover"
          />
        </View>
      ) : null}

      <Card style={{ gap: 12 }}>
        <View style={styles.badgeRow}>
          <Badge
            label={reg?.is_registered ? 'Registered' : 'Open for RSVP'}
            tone={reg?.is_registered ? 'success' : 'accent'}
          />
          {reg?.is_checked_in ? <Badge label="Checked in" tone="accent" /> : null}
        </View>

        <Text style={[styles.title, { color: colors.ink }]}>{ev.title}</Text>
        <Text style={[styles.meta, { color: colors.inkMuted }]}>{ev.community.name}</Text>

        {reg ? (
          <Text style={[styles.capacityText, { color: colors.ink }]}>
            {reg.registered_count}
            {reg.capacity ? ` / ${reg.capacity}` : ''} runners registered
          </Text>
        ) : null}

        {reg?.is_registered ? (
          <Button
            label="Cancel registration"
            variant="secondary"
            icon="close-circle-outline"
            loading={busy}
            onPress={handleCancel}
          />
        ) : (
          <Button
            label="Register for event"
            variant="primary"
            icon="checkmark-circle-outline"
            loading={busy}
            onPress={() => void handleRegister()}
          />
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[styles.sectionHeading, { color: colors.ink }]}>Schedule & venue</Text>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>Starts</Text>
          <Text style={[styles.detailValue, { color: colors.ink }]}>
            {formatDateTime(ev.starts_at, ev.timezone)}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>Ends</Text>
          <Text style={[styles.detailValue, { color: colors.ink }]}>
            {formatDateTime(ev.ends_at, ev.timezone)}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>Venue</Text>
          <Text style={[styles.detailValue, { color: colors.ink }]}>{ev.location_name}</Text>
        </View>
        {ev.location_address ? (
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>Address</Text>
            <Text style={[styles.detailValue, { color: colors.ink }]}>{ev.location_address}</Text>
          </View>
        ) : null}
        {ev.description ? (
          <View style={{ marginTop: 6, gap: 4 }}>
            <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>About</Text>
            <Text style={[styles.descText, { color: colors.ink }]}>{ev.description}</Text>
          </View>
        ) : null}
      </Card>

      {ev.latitude !== null && ev.longitude !== null ? (
        <RouteMap
          points={[[ev.latitude, ev.longitude]]}
          pinLabel={ev.location_name}
          height={210}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  posterWrap: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    height: 220,
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
  },
  meta: {
    fontSize: 14,
  },
  capacityText: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '700',
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  descText: {
    fontSize: 14,
    lineHeight: 21,
  },
});
