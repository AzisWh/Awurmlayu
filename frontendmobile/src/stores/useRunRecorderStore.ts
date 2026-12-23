import { create } from 'zustand';
import { haversineMeters } from '../utils/format';

export type RecorderStatus = 'idle' | 'recording' | 'paused';
export type LocationPermissionState = 'unknown' | 'granted' | 'denied';

const MAX_ALTITUDE_ACCURACY_METERS = 15.0;
const ALTITUDE_SMOOTHING_WINDOW = 5;
const ELEVATION_HYSTERESIS_METERS = 4.0;
const MAX_SINGLE_STEP_ELEVATION_METERS = 25.0;

interface RunRecorderState {
  status: RecorderStatus;
  permissionState: LocationPermissionState;
  backgroundTrackingActive: boolean;
  currentPos: [number, number] | null;
  gpsAccuracy: number | null;
  routePoints: [number, number][];
  distanceMeters: number;
  movingSeconds: number;
  elapsedSeconds: number;
  elevationGain: number;
  startedAt: string | null;
  startedAtMs: number | null;
  accumulatedMovingMs: number;
  activeSegmentStartedAtMs: number | null;
  recentAltitudes: number[];
  lastAcceptedAltitude: number | null;

  setPermissionState: (permission: LocationPermissionState) => void;
  setBackgroundTrackingActive: (active: boolean) => void;
  setPosition: (pos: [number, number], accuracy: number | null) => void;
  beginRecording: () => void;
  pause: () => void;
  resume: () => void;
  syncClock: () => void;
  appendGpsSample: (
    coord: [number, number],
    accuracy: number | null,
    altitude: number | null,
    altitudeAccuracy?: number | null,
  ) => void;
  reset: () => void;
}

export const useRunRecorderStore = create<RunRecorderState>((set, get) => ({
  status: 'idle',
  permissionState: 'unknown',
  backgroundTrackingActive: false,
  currentPos: null,
  gpsAccuracy: null,
  routePoints: [],
  distanceMeters: 0,
  movingSeconds: 0,
  elapsedSeconds: 0,
  elevationGain: 0,
  startedAt: null,
  startedAtMs: null,
  accumulatedMovingMs: 0,
  activeSegmentStartedAtMs: null,
  recentAltitudes: [],
  lastAcceptedAltitude: null,

  setPermissionState: (permissionState) => set({ permissionState }),

  setBackgroundTrackingActive: (backgroundTrackingActive) => set({ backgroundTrackingActive }),

  setPosition: (currentPos, gpsAccuracy) => set({ currentPos, gpsAccuracy }),

  beginRecording: () => {
    const now = Date.now();
    set({
      status: 'recording',
      routePoints: [],
      distanceMeters: 0,
      movingSeconds: 0,
      elapsedSeconds: 0,
      elevationGain: 0,
      startedAt: new Date(now).toISOString(),
      startedAtMs: now,
      accumulatedMovingMs: 0,
      activeSegmentStartedAtMs: now,
      recentAltitudes: [],
      lastAcceptedAltitude: null,
    });
  },

  pause: () => {
    const state = get();
    if (state.status !== 'recording') return;
    const now = Date.now();
    const activeMs = state.activeSegmentStartedAtMs
      ? Math.max(0, now - state.activeSegmentStartedAtMs)
      : 0;
    const nextAccumulated = state.accumulatedMovingMs + activeMs;
    set({
      status: 'paused',
      accumulatedMovingMs: nextAccumulated,
      activeSegmentStartedAtMs: null,
      movingSeconds: Math.floor(nextAccumulated / 1000),
      elapsedSeconds: state.startedAtMs
        ? Math.floor(Math.max(0, now - state.startedAtMs) / 1000)
        : state.elapsedSeconds,
    });
  },

  resume: () => {
    const state = get();
    if (state.status !== 'paused') return;
    const now = Date.now();
    set({
      status: 'recording',
      activeSegmentStartedAtMs: now,
      elapsedSeconds: state.startedAtMs
        ? Math.floor(Math.max(0, now - state.startedAtMs) / 1000)
        : state.elapsedSeconds,
    });
  },

  syncClock: () => {
    const state = get();
    if (state.status === 'idle' || state.startedAtMs === null) return;
    const now = Date.now();
    const activeMs =
      state.status === 'recording' && state.activeSegmentStartedAtMs !== null
        ? Math.max(0, now - state.activeSegmentStartedAtMs)
        : 0;
    const totalMovingMs = state.accumulatedMovingMs + activeMs;
    const nextMoving = Math.floor(totalMovingMs / 1000);
    const nextElapsed = Math.floor(Math.max(0, now - state.startedAtMs) / 1000);

    if (nextMoving !== state.movingSeconds || nextElapsed !== state.elapsedSeconds) {
      set({
        movingSeconds: nextMoving,
        elapsedSeconds: nextElapsed,
      });
    }
  },

  appendGpsSample: (coord, accuracy, altitude, altitudeAccuracy = null) => {
    set({ currentPos: coord, gpsAccuracy: accuracy });

    // Always sync wall-clock duration first so pace never uses frozen background time
    get().syncClock();

    const state = get();
    if (state.status !== 'recording') return;
    // Ignore very noisy horizontal GPS readings (> 35m accuracy)
    if (accuracy !== null && accuracy > 35) return;

    const altitudeIsReliable =
      altitude !== null &&
      altitudeAccuracy !== null &&
      altitudeAccuracy > 0 &&
      altitudeAccuracy <= MAX_ALTITUDE_ACCURACY_METERS;

    if (state.routePoints.length === 0) {
      set({
        routePoints: [coord],
        recentAltitudes: altitudeIsReliable ? [altitude] : [],
        lastAcceptedAltitude: altitudeIsReliable ? altitude : null,
      });
      return;
    }

    const last = state.routePoints[state.routePoints.length - 1];
    const step = haversineMeters(last[0], last[1], coord[0], coord[1]);
    if (step < 2.0) return;

    // 5-sample moving average + 4m hysteresis on reliable altitude samples only
    let nextElevationGain = state.elevationGain;
    let nextAnchorAltitude = state.lastAcceptedAltitude;
    let nextRecentAltitudes = state.recentAltitudes;

    if (altitudeIsReliable) {
      nextRecentAltitudes = [...state.recentAltitudes, altitude].slice(-ALTITUDE_SMOOTHING_WINDOW);
      const smoothedAltitude =
        nextRecentAltitudes.reduce((sum, val) => sum + val, 0) / nextRecentAltitudes.length;

      if (state.lastAcceptedAltitude === null) {
        nextAnchorAltitude = smoothedAltitude;
      } else {
        const delta = smoothedAltitude - state.lastAcceptedAltitude;
        if (delta >= ELEVATION_HYSTERESIS_METERS && delta < MAX_SINGLE_STEP_ELEVATION_METERS) {
          nextElevationGain += delta;
          nextAnchorAltitude = smoothedAltitude;
        } else if (
          delta <= -ELEVATION_HYSTERESIS_METERS &&
          delta > -MAX_SINGLE_STEP_ELEVATION_METERS
        ) {
          nextAnchorAltitude = smoothedAltitude;
        }
      }
    }

    set({
      routePoints: [...state.routePoints, coord],
      distanceMeters: state.distanceMeters + step,
      elevationGain: nextElevationGain,
      recentAltitudes: nextRecentAltitudes,
      lastAcceptedAltitude: nextAnchorAltitude,
    });
  },

  reset: () =>
    set({
      status: 'idle',
      backgroundTrackingActive: false,
      routePoints: [],
      distanceMeters: 0,
      movingSeconds: 0,
      elapsedSeconds: 0,
      elevationGain: 0,
      startedAt: null,
      startedAtMs: null,
      accumulatedMovingMs: 0,
      activeSegmentStartedAtMs: null,
      recentAltitudes: [],
      lastAcceptedAltitude: null,
    }),
}));
