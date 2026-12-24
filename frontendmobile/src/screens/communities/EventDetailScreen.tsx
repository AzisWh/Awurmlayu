import React, { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import { ApiError, buildAbsoluteUrl, getAuthHeaders } from '../../api/client';
import {
  useCancelRegistrationMutation,
  useEventDetail,
  useMyEventRegistration,
  useRegisterEventMutation,
} from '../../hooks/useEvents';
import { useThemeStore } from '../../stores/useThemeStore';
import { TYPE } from '../../theme/typography';
import { AppBackdrop } from '../../components/AppBackdrop';
import {
  AccentHeroCard,
  ConfirmDialog,
  RuleRow,
} from '../../components/PlayOnPrimitives';
import { Badge, Button, StateBox } from '../../components/UiPrimitives';
import { RouteMap } from '../../components/RouteMap';
import { formatDateTime } from '../../utils/format';
import type { CommunitiesStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<CommunitiesStackParamList, 'EventDetail'>;

export function EventDetailScreen({ route, navigation }: Props) {
  const { communityId, eventId, eventTitle } = route.params;
  const colors = useThemeStore((s) => s.colors);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);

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

  const confirmCancel = async () => {
    try {
      await cancelMutation.mutateAsync();
      setCancelDialogOpen(false);
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof ApiError ? err.firstError() : 'Could not cancel registration.',
      );
    }
  };

  if (eventQuery.isLoading || regQuery.isLoading) {
    return (
      <AppBackdrop>
        <View style={{ padding: 16 }}>
          <StateBox
            kind="loading"
            title="Loading event"
            description="Fetching schedule, poster, and your registration status."
          />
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
        </View>
      </AppBackdrop>
    );
  }

  return (
    <AppBackdrop>
      <ScrollView contentContainerStyle={styles.scroll}>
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
          </View>
        ) : null}

        <View style={styles.bodyPad}>
          <AccentHeroCard>
            <View style={styles.badgeRow}>
              <Text style={[TYPE.captionStrong, { color: colors.accentFg }]}>
                {reg?.is_registered ? 'Registered' : 'Open for RSVP'}
              </Text>
              {reg?.is_checked_in ? <Badge label="Checked in" tone="inverse" /> : null}
            </View>

            <Text style={[TYPE.headingHero, { color: colors.accentFg }]}>{ev.title}</Text>
            <Text style={[TYPE.body, { color: colors.accentFg, opacity: 0.9 }]}>
              {ev.community.name}
              {reg
                ? ` · ${reg.registered_count}${reg.capacity ? ` / ${reg.capacity}` : ''} registered`
                : ''}
            </Text>

            {reg?.is_registered ? (
              <Button
                label="Cancel registration"
                variant="onAccent"
                loading={busy}
                onPress={() => setCancelDialogOpen(true)}
              />
            ) : (
              <Button
                label="Register for event"
                variant="onAccent"
                arrow
                haptic="medium"
                loading={busy}
                onPress={() => void handleRegister()}
              />
            )}
          </AccentHeroCard>

          <View>
            <Text style={[TYPE.headingSection, { color: colors.ink, marginBottom: 4 }]}>
              Schedule and venue
            </Text>
            <RuleRow value="Starts" description={formatDateTime(ev.starts_at, ev.timezone)} />
            <RuleRow value="Ends" description={formatDateTime(ev.ends_at, ev.timezone)} />
            <RuleRow
              value="Venue"
              description={
                ev.location_address ? `${ev.location_name}, ${ev.location_address}` : ev.location_name
              }
              isLast={!ev.description}
            />
            {ev.description ? (
              <RuleRow value="About" description={ev.description} isLast />
            ) : null}
          </View>

          {ev.latitude !== null && ev.longitude !== null ? (
            <RouteMap
              points={[[ev.latitude, ev.longitude]]}
              pinLabel={ev.location_name}
              height={220}
            />
          ) : null}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={cancelDialogOpen}
        title="Cancel registration?"
        body="Your spot will be released back to the community."
        cancelLabel="Keep spot"
        confirmLabel="Cancel RSVP"
        loading={cancelMutation.isPending}
        onCancel={() => setCancelDialogOpen(false)}
        onConfirm={() => void confirmCancel()}
      />
    </AppBackdrop>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingBottom: 120,
  },
  posterWrap: {
    height: 240,
    width: '100%',
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  bodyPad: {
    padding: 16,
    gap: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
