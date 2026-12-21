import React, { useEffect } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { ApiError, buildAbsoluteUrl, getAuthHeaders } from '../../api/client';
import {
  useCancelRegistrationMutation,
  useEventDetail,
  useMyEventRegistration,
  useRegisterEventMutation,
} from '../../hooks/useEvents';
import { useThemeStore } from '../../stores/useThemeStore';
import { AppBackdrop } from '../../components/AppBackdrop';
import { GlassSurface } from '../../components/GlassSurface';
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
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <Card>
            <StateBox
              kind="loading"
              title="Loading event"
              description="Fetching schedule, poster, and your registration status."
            />
          </Card>
        </View>
      </AppBackdrop>
    );
  }

  const err = eventQuery.error || regQuery.error;
  const ev = eventQuery.data;
  const reg = regQuery.data;

  if (err || !ev) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <Card>
            <StateBox
              kind="error"
              title="Could not load event"
              description={
                err instanceof ApiError ? err.firstError() : err?.message || 'Event not found.'
              }
              actionLabel="Retry"
              onAction={() => {
                void eventQuery.refetch();
                void regQuery.refetch();
              }}
            />
          </Card>
        </View>
      </AppBackdrop>
    );
  }

  return (
    <AppBackdrop>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
      >
      {ev.poster_url ? (
        <View style={[styles.posterWrap, { backgroundColor: colors.surfaceMuted }]}>
          <Image
            source={{
              uri: buildAbsoluteUrl(ev.poster_url),
              headers: getAuthHeaders(),
            }}
            style={styles.poster}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(11,12,15,0.0)', 'rgba(11,12,15,0.75)']}
            style={styles.posterScrim}
          />
          <View style={styles.posterBadgeRow}>
            <Badge
              label={reg?.is_registered ? 'REGISTERED' : 'OPEN FOR RSVP'}
              tone={reg?.is_registered ? 'volt' : 'accent'}
            />
            {reg?.is_checked_in ? <Badge label="CHECKED IN" tone="success" /> : null}
          </View>
        </View>
      ) : null}

      <View style={styles.bodyPad}>
        <GlassSurface style={styles.rsvpGlass} contentStyle={styles.rsvpContent}>
          {!ev.poster_url ? (
            <View style={styles.badgeRow}>
              <Badge
                label={reg?.is_registered ? 'REGISTERED' : 'OPEN FOR RSVP'}
                tone={reg?.is_registered ? 'volt' : 'accent'}
              />
              {reg?.is_checked_in ? <Badge label="CHECKED IN" tone="success" /> : null}
            </View>
          ) : null}

          <Text style={[styles.title, { color: colors.ink }]}>{ev.title}</Text>
          <Text style={[styles.meta, { color: colors.inkMuted }]}>{ev.community.name}</Text>

          {reg ? (
            <Text style={[styles.capacityText, { color: colors.accentSoftInk }]}>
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
              label="REGISTER FOR EVENT"
              variant="primary"
              icon="checkmark-circle"
              haptic="medium"
              loading={busy}
              onPress={() => void handleRegister()}
            />
          )}
        </GlassSurface>

        <Card style={{ gap: 12 }}>
          <Text style={[styles.sectionHeading, { color: colors.inkMuted }]}>
            SCHEDULE & VENUE
          </Text>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>STARTS</Text>
            <Text style={[styles.detailValue, { color: colors.ink }]}>
              {formatDateTime(ev.starts_at, ev.timezone)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>ENDS</Text>
            <Text style={[styles.detailValue, { color: colors.ink }]}>
              {formatDateTime(ev.ends_at, ev.timezone)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>VENUE</Text>
            <Text style={[styles.detailValue, { color: colors.ink }]}>{ev.location_name}</Text>
          </View>
          {ev.location_address ? (
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>ADDRESS</Text>
              <Text style={[styles.detailValue, { color: colors.ink }]}>{ev.location_address}</Text>
            </View>
          ) : null}
          {ev.description ? (
            <View style={{ marginTop: 4, gap: 4 }}>
              <Text style={[styles.detailLabel, { color: colors.inkMuted }]}>ABOUT</Text>
              <Text style={[styles.descText, { color: colors.ink }]}>{ev.description}</Text>
            </View>
          ) : null}
        </Card>

        {ev.latitude !== null && ev.longitude !== null ? (
          <RouteMap
            points={[[ev.latitude, ev.longitude]]}
            pinLabel={ev.location_name}
            height={220}
          />
        ) : null}
      </View>
      </ScrollView>
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: {
    paddingBottom: 118,
  },
  posterWrap: {
    height: 260,
    width: '100%',
    position: 'relative',
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  posterScrim: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  posterBadgeRow: {
    position: 'absolute',
    left: 16,
    bottom: 14,
    flexDirection: 'row',
    gap: 8,
  },
  bodyPad: {
    padding: 16,
    gap: 14,
  },
  rsvpGlass: {
    borderRadius: 22,
  },
  rsvpContent: {
    padding: 18,
    gap: 10,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '900',
  },
  meta: {
    fontSize: 14,
    fontWeight: '600',
  },
  capacityText: {
    fontSize: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  descText: {
    fontSize: 14,
    lineHeight: 21,
  },
});
