import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as Location from 'expo-location';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRunRecorderStore } from '../stores/useRunRecorderStore';

const KEEP_AWAKE_TAG = 'awurun-run-recorder';

export function useGpsRecorder() {
  const store = useRunRecorderStore();
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopHardware = useCallback(() => {
    locationSubRef.current?.remove();
    locationSubRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    void deactivateKeepAwake(KEEP_AWAKE_TAG);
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
      // Watcher will deliver coordinates once GPS locks
    }
    return true;
  }, []);

  useEffect(() => {
    void requestInitialLocation();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        useRunRecorderStore.getState().syncClock();
      }
    });

    return () => {
      appStateSub.remove();
      stopHardware();
    };
  }, [requestInitialLocation, stopHardware]);

  const start = useCallback(async (): Promise<boolean> => {
    const granted = await requestInitialLocation();
    if (!granted) return false;

    stopHardware();
    useRunRecorderStore.getState().beginRecording();
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);

    timerRef.current = setInterval(() => {
      useRunRecorderStore.getState().syncClock();
    }, 1000);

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
        );
      },
    );

    return true;
  }, [requestInitialLocation, stopHardware]);

  const discard = useCallback(() => {
    stopHardware();
    useRunRecorderStore.getState().reset();
  }, [stopHardware]);

  return {
    ...store,
    start,
    discard,
    stopHardware,
  };
}
