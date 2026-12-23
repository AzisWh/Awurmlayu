export const MAX_ALTITUDE_ACCURACY_METERS = 15.0;
export const MIN_MOVING_SPEED_MPS = 0.5;
export const ALTITUDE_SMOOTHING_WINDOW = 6;
export const ELEVATION_HYSTERESIS_METERS = 4.0;
export const MAX_SINGLE_STEP_SPIKE_METERS = 25.0;

export interface ElevationTrackerState {
  gainMeters: number;
  recentAltitudes: number[];
  referenceAltitude: number | null;
  lastAcceptedRawAltitude: number | null;
}

export interface ElevationSampleInput {
  altitude: number | null;
  altitudeAccuracy: number | null;
  speedMps?: number | null;
  stepMeters?: number;
  dtSeconds?: number;
  isPaused?: boolean;
}

export function createElevationTrackerState(): ElevationTrackerState {
  return {
    gainMeters: 0,
    recentAltitudes: [],
    referenceAltitude: null,
    lastAcceptedRawAltitude: null,
  };
}

export function processElevationSample(
  state: ElevationTrackerState,
  sample: ElevationSampleInput,
): ElevationTrackerState {
  if (sample.isPaused) {
    return state;
  }

  const { altitude, altitudeAccuracy } = sample;
  if (
    altitude === null ||
    !Number.isFinite(altitude) ||
    altitudeAccuracy === null ||
    !Number.isFinite(altitudeAccuracy) ||
    altitudeAccuracy <= 0 ||
    altitudeAccuracy > MAX_ALTITUDE_ACCURACY_METERS
  ) {
    return state;
  }

  // Stationary guard: prefer OS GPS speed, fall back to step distance / dt
  let effectiveSpeed: number | null = null;
  if (
    sample.speedMps !== null &&
    sample.speedMps !== undefined &&
    Number.isFinite(sample.speedMps) &&
    sample.speedMps >= 0
  ) {
    effectiveSpeed = sample.speedMps;
  } else if (
    sample.stepMeters !== undefined &&
    sample.dtSeconds !== undefined &&
    sample.dtSeconds > 0
  ) {
    effectiveSpeed = sample.stepMeters / sample.dtSeconds;
  }

  if (effectiveSpeed !== null && effectiveSpeed < MIN_MOVING_SPEED_MPS) {
    return state;
  }

  // Reject impossible single-tick vertical spikes
  if (
    state.lastAcceptedRawAltitude !== null &&
    Math.abs(altitude - state.lastAcceptedRawAltitude) >= MAX_SINGLE_STEP_SPIKE_METERS
  ) {
    return state;
  }

  const recentAltitudes = [...state.recentAltitudes, altitude].slice(-ALTITUDE_SMOOTHING_WINDOW);
  const smoothed =
    recentAltitudes.reduce((sum, value) => sum + value, 0) / recentAltitudes.length;

  if (state.referenceAltitude === null) {
    return {
      gainMeters: state.gainMeters,
      recentAltitudes,
      referenceAltitude: smoothed,
      lastAcceptedRawAltitude: altitude,
    };
  }

  const delta = smoothed - state.referenceAltitude;
  if (delta >= ELEVATION_HYSTERESIS_METERS) {
    return {
      gainMeters: state.gainMeters + delta,
      recentAltitudes,
      referenceAltitude: smoothed,
      lastAcceptedRawAltitude: altitude,
    };
  }

  if (delta <= -ELEVATION_HYSTERESIS_METERS) {
    return {
      gainMeters: state.gainMeters,
      recentAltitudes,
      referenceAltitude: smoothed,
      lastAcceptedRawAltitude: altitude,
    };
  }

  return {
    gainMeters: state.gainMeters,
    recentAltitudes,
    referenceAltitude: state.referenceAltitude,
    lastAcceptedRawAltitude: altitude,
  };
}
