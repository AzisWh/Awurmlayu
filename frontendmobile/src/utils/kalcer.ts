import type { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../api/client';
import type { KalcerResultDto, KalcerVerdict } from '../types/api';

export interface KalcerVerdictPresentation {
  headline: string;
  subtitle: string;
  stampPrefix: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'accent' | 'inverse' | 'neutral';
}

export function getKalcerVerdictPresentation(
  verdict: KalcerVerdict | string | null | undefined,
): KalcerVerdictPresentation {
  switch (verdict) {
    case 'kalcer':
      return {
        headline: 'KALCER',
        subtitle: 'Certified Kalcer Runner',
        stampPrefix: 'KALCER',
        icon: 'flame-outline',
        tone: 'accent',
      };
    case 'almost_kalcer':
      return {
        headline: 'ALMOST KALCER',
        subtitle: 'Semi-Kalcer',
        stampPrefix: 'ALMOST KALCER',
        icon: 'flash-outline',
        tone: 'inverse',
      };
    default:
      return {
        headline: 'NO. PURE MLAYU',
        subtitle: 'Zero Kalcer, 100% Heart',
        stampPrefix: 'PURE MLAYU',
        icon: 'walk-outline',
        tone: 'neutral',
      };
  }
}

export function formatKalcerStamp(kalcer: KalcerResultDto): string {
  const meta = getKalcerVerdictPresentation(kalcer.verdict);
  return `${meta.stampPrefix} · ${kalcer.score}%`;
}

/**
 * Translates any technical network/API/device error into plain, everyday language
 * that any runner without an IT background can immediately understand.
 */
export function toFriendlyKalcerError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 0) {
      return "We couldn't reach PlayOn right now. Please check your internet connection and try again.";
    }
    if (err.status === 401) {
      return 'Your sign-in session expired. Please sign in again and retry.';
    }
    if (err.status === 403) {
      return 'You can only run Kalcer Check on your own runs.';
    }
    if (err.status === 404) {
      return "We couldn't find this run anymore. Try refreshing your runs list.";
    }
    if (err.status === 413) {
      return 'That photo is too big to upload. Try taking a new photo with the camera.';
    }
    if (err.status === 429 || err.status === 422 || err.status === 503) {
      const serverMsg = err.firstError();
      if (serverMsg && !/http|json|exception|stack|mime|multipart|sql/i.test(serverMsg)) {
        return serverMsg;
      }
      if (err.status === 429) {
        return "You've reached the scan limit for now. Please try again later.";
      }
      if (err.status === 503) {
        return 'Our outfit scanner is taking a quick break. Please try again in a few seconds.';
      }
    }
    return 'Something went wrong while scanning your photo. Please try again.';
  }

  if (err instanceof Error && /manipulat|camera|image|file|uri|module/i.test(err.message)) {
    return 'We could not prepare that photo on your phone. Please retake the photo or pick another one from your Gallery.';
  }

  return "We couldn't finish scanning your photo right now. Please try again in a moment.";
}
