import * as TaskManager from 'expo-task-manager';
import type * as Location from 'expo-location';
import { useRunRecorderStore } from '../stores/useRunRecorderStore';

export const BACKGROUND_LOCATION_TASK = 'playon-background-gps-task';

interface BackgroundLocationPayload {
  locations?: Location.LocationObject[];
}

if (!TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask<BackgroundLocationPayload>(
    BACKGROUND_LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations?.length) {
        return;
      }

      const sorted = [...data.locations].sort((a, b) => a.timestamp - b.timestamp);
      const store = useRunRecorderStore.getState();

      for (const loc of sorted) {
        store.appendGpsSample(
          [loc.coords.latitude, loc.coords.longitude],
          loc.coords.accuracy ?? null,
          typeof loc.coords.altitude === 'number' ? loc.coords.altitude : null,
          typeof loc.coords.altitudeAccuracy === 'number' ? loc.coords.altitudeAccuracy : null,
          typeof loc.coords.speed === 'number' ? loc.coords.speed : null,
          loc.timestamp ?? Date.now(),
        );
      }
    },
  );
}
