import { create } from 'zustand';
import type { RankedTier, RecommendedRouteDetailDto, RunMode } from '../types/api';
import {
  createElevationTrackerState,
  processElevationSample,
  type ElevationTrackerState,
} from '../utils/elevationTracker';
import { haversineMeters } from '../utils/format';

export type RecorderStatus = 'idle' | 'recording' | 'paused';
export type LocationPermissionState = 'unknown' | 'granted' | 'denied';

export interface RunSessionConfig {
  runMode: RunMode;
  rankedTier: RankedTier | null;
  activeRoute: RecommendedRouteDetailDto | null;
}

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
  elevationTracker: ElevationTrackerState;
  lastSampleTimestampMs: number | null;
  startedAt: string | null;
  startedAtMs: number | null;
  accumulatedMovingMs: number;
  activeSegmentStartedAtMs: number | null;

  // Classic vs Ranked configuration
  runMode: RunMode;
  rankedTier: RankedTier | null;
  activeRoute: RecommendedRouteDetailDto | null;

  setPermissionState: (permission: LocationPermissionState) => void;
  setBackgroundTrackingActive: (active: boolean) => void;
  setPosition: (pos: [number, number], accuracy: number | null) => void;
  configureSession: (config: RunSessionConfig) => void;
  beginRecording: () => void;
  pause: () => void;
  resume: () => void;
  syncClock: () => void;
  appendGpsSample: (
    coord: [number, number],
    accuracy: number | null,
    altitude: number | null,
    altitudeAccuracy?: number | null,
    speedMps?: number | null,
    timestampMs?: number | null,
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
  elevationTracker: createElevationTrackerState(),
  lastSampleTimestampMs: null,
  startedAt: null,
  startedAtMs: null,
  accumulatedMovingMs: 0,
  activeSegmentStartedAtMs: null,

  runMode: 'classic',
  rankedTier: null,
  activeRoute: null,

  setPermissionState: (permissionState) => set({ permissionState }),

  setBackgroundTrackingActive: (backgroundTrackingActive) => set({ backgroundTrackingActive }),

  setPosition: (currentPos, gpsAccuracy) => set({ currentPos, gpsAccuracy }),

  configureSession: ({ runMode, rankedTier, activeRoute }) => {
    const state = get();
    // Do not overwrite active session mode mid-run
    if (state.status !== 'idle') return;
    set({
      runMode,
      rankedTier: runMode === 'ranked' ? rankedTier : null,
      activeRoute: runMode === 'ranked' ? activeRoute : null,
    });
  },

  beginRecording: () => {
    const now = Date.now();
    set({
      status: 'recording',
      routePoints: [],
      distanceMeters: 0,
      movingSeconds: 0,
      elapsedSeconds: 0,
      elevationGain: 0,
      elevationTracker: createElevationTrackerState(),
      lastSampleTimestampMs: null,
      startedAt: new Date(now).toISOString(),
      startedAtMs: now,
      accumulatedMovingMs: 0,
      activeSegmentStartedAtMs: now,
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

  appendGpsSample: (
    coord,
    accuracy,
    altitude,
    altitudeAccuracy = null,
    speedMps = null,
    timestampMs = null,
  ) => {
    set({ currentPos: coord, gpsAccuracy: accuracy });

    // Always sync wall-clock duration first so pace never uses frozen background time
    get().syncClock();

    const state = get();
    if (state.status !== 'recording') return;
    // Ignore very noisy horizontal GPS readings (> 35m accuracy)
    if (accuracy !== null && accuracy > 35) return;

    const sampleNowMs = timestampMs ?? Date.now();

    if (state.routePoints.length === 0) {
      const nextElevation = processElevationSample(state.elevationTracker, {
        altitude,
        altitudeAccuracy,
        speedMps,
        isPaused: false,
      });
      set({
        routePoints: [coord],
        elevationTracker: nextElevation,
        elevationGain: nextElevation.gainMeters,
        lastSampleTimestampMs: sampleNowMs,
      });
      return;
    }

    const last = state.routePoints[state.routePoints.length - 1];
    const step = haversineMeters(last[0], last[1], coord[0], coord[1]);
    if (step < 2.0) return;

    const dtSeconds =
      state.lastSampleTimestampMs !== null
        ? Math.max(0.5, (sampleNowMs - state.lastSampleTimestampMs) / 1000)
        : undefined;

    const nextElevation = processElevationSample(state.elevationTracker, {
      altitude,
      altitudeAccuracy,
      speedMps,
      stepMeters: step,
      dtSeconds,
      isPaused: false,
    });

    set({
      routePoints: [...state.routePoints, coord],
      distanceMeters: state.distanceMeters + step,
      elevationTracker: nextElevation,
      elevationGain: nextElevation.gainMeters,
      lastSampleTimestampMs: sampleNowMs,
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
      elevationTracker: createElevationTrackerState(),
      lastSampleTimestampMs: null,
      startedAt: null,
      startedAtMs: null,
      accumulatedMovingMs: 0,
      activeSegmentStartedAtMs: null,
    }),
}));
