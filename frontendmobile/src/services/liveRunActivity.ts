import { PermissionsAndroid, Platform } from 'react-native';
import {
  PlayonLiveActivityNative,
  type NativeLiveRunPayload,
  type NativeRunActivityAction,
} from '../../modules/playon-live-activity';

export type RunActivityAction = NativeRunActivityAction;

export interface LiveRunPayload {
  runMode: 'classic' | 'ranked';
  rankedTier?: string;
  distanceMeters: number;
  paceSecPerKm: number | null;
  elapsedSeconds: number;
  timerStartEpochMs: number;
  isPaused: boolean;
  targetDistanceMeters?: number;
}

const UPDATE_THROTTLE_MS = 2500;

let lastUpdateSentAtMs = 0;
let lastKnownPausedState: boolean | null = null;

export function formatLiveRunPace(paceSecPerKm: number | null): string {
  if (!paceSecPerKm || !Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0 || paceSecPerKm > 3600) {
    return '--:--';
  }
  const mins = Math.floor(paceSecPerKm / 60);
  const secs = Math.round(paceSecPerKm % 60);
  if (secs === 60) {
    return `${mins + 1}:00/km`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}/km`;
}

function toNativePayload(payload: LiveRunPayload): NativeLiveRunPayload {
  return {
    runMode: payload.runMode,
    rankedTier: payload.rankedTier ?? null,
    distanceMeters: Math.max(0, payload.distanceMeters),
    paceFormatted: formatLiveRunPace(payload.paceSecPerKm),
    elapsedSeconds: Math.max(0, Math.floor(payload.elapsedSeconds)),
    timerStartEpochMs: Math.max(0, Math.floor(payload.timerStartEpochMs)),
    isPaused: payload.isPaused,
    targetDistanceMeters:
      typeof payload.targetDistanceMeters === 'number' && payload.targetDistanceMeters > 0
        ? payload.targetDistanceMeters
        : null,
  };
}

async function ensureAndroidNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version);
  if (!Number.isFinite(apiLevel) || apiLevel < 33) return;

  try {
    const granted = await PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (!granted) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }
  } catch {
    // Gracefully continue if permission dialog cannot be shown
  }
}

export async function startRunActivity(payload: LiveRunPayload): Promise<void> {
  if (!PlayonLiveActivityNative) return;
  try {
    await ensureAndroidNotificationPermission();
    lastUpdateSentAtMs = Date.now();
    lastKnownPausedState = payload.isPaused;
    await PlayonLiveActivityNative.startRunActivity(toNativePayload(payload));
  } catch (err) {
    console.warn('[liveRunActivity] startRunActivity failed:', err);
  }
}

/**
 * Throttled to max once every 2.5 seconds unless `isPaused` changed (pause/resume updates immediately).
 */
export async function updateRunActivity(payload: LiveRunPayload): Promise<void> {
  if (!PlayonLiveActivityNative) return;

  const now = Date.now();
  const pauseStateChanged =
    lastKnownPausedState !== null && lastKnownPausedState !== payload.isPaused;

  if (!pauseStateChanged && now - lastUpdateSentAtMs < UPDATE_THROTTLE_MS) {
    return;
  }

  lastUpdateSentAtMs = now;
  lastKnownPausedState = payload.isPaused;

  try {
    await PlayonLiveActivityNative.updateRunActivity(toNativePayload(payload));
  } catch (err) {
    console.warn('[liveRunActivity] updateRunActivity failed:', err);
  }
}

export async function endRunActivity(): Promise<void> {
  lastUpdateSentAtMs = 0;
  lastKnownPausedState = null;
  if (!PlayonLiveActivityNative) return;

  try {
    await PlayonLiveActivityNative.endRunActivity();
  } catch (err) {
    console.warn('[liveRunActivity] endRunActivity failed:', err);
  }
}

export async function hasActiveRunActivity(): Promise<boolean> {
  if (!PlayonLiveActivityNative) return false;
  try {
    return await PlayonLiveActivityNative.hasActiveRunActivity();
  } catch {
    return false;
  }
}

export function subscribeRunActivityActions(
  cb: (action: RunActivityAction) => void,
): () => void {
  if (!PlayonLiveActivityNative) {
    return () => {};
  }

  // Drain any action queued before JS finished mounting
  try {
    const queued = PlayonLiveActivityNative.consumePendingAction();
    if (queued === 'toggle_pause' || queued === 'finish') {
      cb(queued);
    }
  } catch {
    // Ignore if unavailable
  }

  const sub = PlayonLiveActivityNative.addListener('onRunActivityAction', (event) => {
    if (event?.action === 'toggle_pause' || event?.action === 'finish') {
      cb(event.action);
    }
  });

  return () => {
    sub.remove();
  };
}
