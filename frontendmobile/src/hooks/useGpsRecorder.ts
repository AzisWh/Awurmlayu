import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { buildLiveRunPayload, useRunRecorderStore } from '../stores/useRunRecorderStore';
import { BACKGROUND_LOCATION_TASK } from '../tasks/backgroundLocationTask';
import { endRunActivity, startRunActivity } from '../services/liveRunActivity';

const KEEP_AWAKE_TAG = 'awurun-run-recorder';

async function stopBackgroundLocationTask(): Promise<void> {
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (started) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch {
    // Ignore when running inside Expo Go where background task APIs are unavailable
  }
}

export function useGpsRecorder() {
  const store = useRunRecorderStore();
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopHardware = useCallback(async () => {
    locationSubRef.current?.remove();
    locationSubRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    void deactivateKeepAwake(KEEP_AWAKE_TAG);
    await stopBackgroundLocationTask();
    useRunRecorderStore.getState().setBackgroundTrackingActive(false);
  }, []);

  const requestInitialLocation = useCallback(async (): Promise<boolean> => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      useRunRecorderStore.getState().setPermissionState('denied');
      return false;
    }
    useRunRecorderStore.getState().setPermissionState('granted');
    try {
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      useRunRecorderStore
        .getState()
        .setPosition([pos.coords.latitude, pos.coords.longitude], pos.coords.accuracy ?? null);
    } catch {
      // Watcher or background task will deliver coordinates once GPS locks
    }
    return true;
  }, []);

  useEffect(() => {
    void requestInitialLocation();

    // Ensure 1s UI clock runs if a session was restored from an active run draft
    if (useRunRecorderStore.getState().status !== 'idle' && !timerRef.current) {
      timerRef.current = setInterval(() => {
        useRunRecorderStore.getState().syncClock();
      }, 1000);
    }

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        useRunRecorderStore.getState().syncClock();
      }
    });

    return () => {
      appStateSub.remove();
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      // Only stop location listeners on unmount if no run is actively recording
      if (useRunRecorderStore.getState().status === 'idle') {
        locationSubRef.current?.remove();
        locationSubRef.current = null;
      }
    };
  }, [requestInitialLocation]);

  const start = useCallback(async (): Promise<boolean> => {
    const granted = await requestInitialLocation();
    if (!granted) return false;

    await stopHardware();
    useRunRecorderStore.getState().beginRecording();
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    void startRunActivity(buildLiveRunPayload(useRunRecorderStore.getState()));

    timerRef.current = setInterval(() => {
      useRunRecorderStore.getState().syncClock();
    }, 1000);

    // Prefer true iOS/Android background GPS updates (works with Spotify & locked screen in standalone builds)
    let startedBackground = false;
    try {
      if (TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
        const bgPerm = await Location.requestBackgroundPermissionsAsync();
        if (bgPerm.status === 'granted') {
          await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 2000,
            distanceInterval: 4,
            deferredUpdatesInterval: 2000,
            deferredUpdatesDistance: 4,
            activityType: Location.ActivityType.Fitness,
            pausesUpdatesAutomatically: false,
            showsBackgroundLocationIndicator: true,
            foregroundService: {
              notificationTitle: 'playon-app dev is recording',
              notificationBody: 'Tracking your GPS run route in the background.',
              notificationColor: '#FF5A1F',
            },
          });
          startedBackground = true;
          useRunRecorderStore.getState().setBackgroundTrackingActive(true);
        }
      }
    } catch {
      // Graceful fallback for Expo Go where iOS background location updates are restricted
      startedBackground = false;
    }

    if (!startedBackground) {
      useRunRecorderStore.getState().setBackgroundTrackingActive(false);
      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 3,
        },
        (loc) => {
          useRunRecorderStore.getState().appendGpsSample(
            [loc.coords.latitude, loc.coords.longitude],
            loc.coords.accuracy ?? null,
            typeof loc.coords.altitude === 'number' ? loc.coords.altitude : null,
            typeof loc.coords.altitudeAccuracy === 'number' ? loc.coords.altitudeAccuracy : null,
            typeof loc.coords.speed === 'number' ? loc.coords.speed : null,
            loc.timestamp ?? Date.now(),
          );
        },
      );
    }

    return true;
  }, [requestInitialLocation, stopHardware]);

  const discard = useCallback(() => {
    void endRunActivity();
    void stopHardware().finally(() => {
      useRunRecorderStore.getState().reset();
    });
  }, [stopHardware]);

  return {
    ...store,
    start,
    discard,
    stopHardware,
  };
}
