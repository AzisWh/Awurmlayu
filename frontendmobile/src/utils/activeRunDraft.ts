import { File, Paths } from 'expo-file-system';
import type { RankedTier, RecommendedRouteDetailDto, RunMode } from '../types/api';

const DRAFT_FILE_NAME = 'active-run-draft.json';
const DRAFT_SAVE_THROTTLE_MS = 5000;

let lastDraftSavedAtMs = 0;

export interface ActiveRunDraft {
  status: 'recording' | 'paused';
  runMode: RunMode;
  rankedTier: RankedTier | null;
  activeRoute: RecommendedRouteDetailDto | null;
  routePoints: [number, number][];
  distanceMeters: number;
  movingSeconds: number;
  elapsedSeconds: number;
  elevationGain: number;
  startedAt: string | null;
  startedAtMs: number | null;
  accumulatedMovingMs: number;
  activeSegmentStartedAtMs: number | null;
  savedAtMs: number;
}

function getDraftFile(): File {
  return new File(Paths.document, DRAFT_FILE_NAME);
}

export function saveActiveRunDraft(draft: ActiveRunDraft, force = false): void {
  const now = Date.now();
  if (!force && now - lastDraftSavedAtMs < DRAFT_SAVE_THROTTLE_MS) {
    return;
  }
  lastDraftSavedAtMs = now;

  try {
    const file = getDraftFile();
    file.write(JSON.stringify(draft));
  } catch (err) {
    console.warn('[activeRunDraft] Failed saving active run draft:', err);
  }
}

export function loadActiveRunDraft(): ActiveRunDraft | null {
  try {
    const file = getDraftFile();
    if (!file.exists) return null;
    const raw = file.textSync();
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveRunDraft;
    if (
      !parsed ||
      (parsed.status !== 'recording' && parsed.status !== 'paused') ||
      !Array.isArray(parsed.routePoints)
    ) {
      return null;
    }
    // Discard stale drafts older than 12 hours
    if (parsed.savedAtMs && Date.now() - parsed.savedAtMs > 12 * 60 * 60 * 1000) {
      clearActiveRunDraft();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearActiveRunDraft(): void {
  lastDraftSavedAtMs = 0;
  try {
    const file = getDraftFile();
    if (file.exists) {
      file.delete();
    }
  } catch (err) {
    console.warn('[activeRunDraft] Failed clearing draft:', err);
  }
}
