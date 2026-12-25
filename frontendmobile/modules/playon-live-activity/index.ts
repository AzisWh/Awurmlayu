import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

export type NativeRunActivityAction = 'toggle_pause' | 'finish';

export interface NativeLiveRunPayload {
  runMode: 'classic' | 'ranked';
  rankedTier?: string | null;
  distanceMeters: number;
  paceFormatted: string;
  elapsedSeconds: number;
  timerStartEpochMs: number;
  isPaused: boolean;
  targetDistanceMeters?: number | null;
}

interface PlayonLiveActivityNativeModule {
  startRunActivity: (payload: NativeLiveRunPayload) => Promise<boolean>;
  updateRunActivity: (payload: NativeLiveRunPayload) => Promise<boolean>;
  endRunActivity: () => Promise<boolean>;
  hasActiveRunActivity: () => Promise<boolean>;
  consumePendingAction: () => string | null;
  addListener: (
    eventName: 'onRunActivityAction',
    listener: (event: { action: NativeRunActivityAction }) => void,
  ) => EventSubscription;
}

export const PlayonLiveActivityNative =
  requireOptionalNativeModule<PlayonLiveActivityNativeModule>('PlayonLiveActivity');
