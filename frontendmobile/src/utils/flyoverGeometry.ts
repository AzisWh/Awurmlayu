import { haversineMeters } from './format';

export interface FlyoverMilestone {
  km: number;
  label: string;
  lngLat: [number, number];
  distanceMeters: number;
  progress: number;
}

export interface PreparedFlyoverTrack {
  /** Cleaned GeoJSON coordinates in [lng, lat] order */
  coordinates: [number, number][];
  /** Cumulative distance in meters at each coordinate index */
  cumulativeMeters: number[];
  /** Total geometric length of the track in meters */
  totalMeters: number;
  /** Kilometer milestone markers along the track (1K, 2K, ...) */
  milestones: FlyoverMilestone[];
  /** Recommended 1x playback duration in seconds */
  baseDurationSeconds: number;
}

export interface FlyoverSample {
  lngLat: [number, number];
  distanceMeters: number;
  bearingDeg: number;
  segmentIndex: number;
}

export function computeBearingDegrees(
  fromLngLat: [number, number],
  toLngLat: [number, number],
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const lat1 = toRad(fromLngLat[1]);
  const lat2 = toRad(toLngLat[1]);
  const dLng = toRad(toLngLat[0] - fromLngLat[0]);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  if (Math.abs(x) < 1e-12 && Math.abs(y) < 1e-12) {
    return 0;
  }
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function interpolateAngleDegrees(
  currentDeg: number,
  targetDeg: number,
  alpha: number,
): number {
  const delta = ((targetDeg - currentDeg + 540) % 360) - 180;
  return (currentDeg + delta * alpha + 360) % 360;
}

/**
 * Prepares raw [lat, lng] GPS points into an arc-length indexed GeoJSON track
 * with kilometer milestones and normalized 1x playback duration.
 */
export function prepareFlyoverTrack(points: [number, number][]): PreparedFlyoverTrack {
  const coordinates: [number, number][] = [];
  const cumulativeMeters: number[] = [];

  for (const pt of points) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lat = Number(pt[0]);
    const lng = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    if (coordinates.length === 0) {
      coordinates.push([lng, lat]);
      cumulativeMeters.push(0);
      continue;
    }

    const prev = coordinates[coordinates.length - 1];
    const step = haversineMeters(prev[1], prev[0], lat, lng);
    if (step < 0.5) continue;

    coordinates.push([lng, lat]);
    cumulativeMeters.push(cumulativeMeters[cumulativeMeters.length - 1] + step);
  }

  const totalMeters =
    cumulativeMeters.length > 0 ? cumulativeMeters[cumulativeMeters.length - 1] : 0;

  const milestones: FlyoverMilestone[] = [];
  if (totalMeters >= 1000 && coordinates.length >= 2) {
    const wholeKms = Math.floor(totalMeters / 1000);
    const maxKm = Math.min(wholeKms, 50);
    let segIdx = 0;

    for (let km = 1; km <= maxKm; km++) {
      const targetMeters = km * 1000;
      while (
        segIdx < cumulativeMeters.length - 2 &&
        cumulativeMeters[segIdx + 1] < targetMeters
      ) {
        segIdx++;
      }
      const segStart = cumulativeMeters[segIdx];
      const segEnd = cumulativeMeters[segIdx + 1];
      const segLen = Math.max(1e-6, segEnd - segStart);
      const frac = Math.min(1, Math.max(0, (targetMeters - segStart) / segLen));

      const p0 = coordinates[segIdx];
      const p1 = coordinates[segIdx + 1];
      const lngLat: [number, number] = [
        p0[0] + (p1[0] - p0[0]) * frac,
        p0[1] + (p1[1] - p0[1]) * frac,
      ];

      milestones.push({
        km,
        label: `${km}K`,
        lngLat,
        distanceMeters: targetMeters,
        progress: targetMeters / totalMeters,
      });
    }
  }

  const kmTotal = totalMeters / 1000;
  const baseDurationSeconds = Math.max(
    11,
    Math.min(24, Math.round((11 + kmTotal * 0.75) * 10) / 10),
  );

  return {
    coordinates,
    cumulativeMeters,
    totalMeters,
    milestones,
    baseDurationSeconds,
  };
}

export function sampleFlyoverAtProgress(
  track: PreparedFlyoverTrack,
  rawProgress: number,
  lookAheadMeters = 90,
): FlyoverSample | null {
  const { coordinates, cumulativeMeters, totalMeters } = track;
  if (coordinates.length === 0) return null;
  if (coordinates.length === 1 || totalMeters <= 0) {
    return {
      lngLat: coordinates[0],
      distanceMeters: 0,
      bearingDeg: 0,
      segmentIndex: 0,
    };
  }

  const progress = Math.min(1, Math.max(0, rawProgress));
  const targetMeters = progress * totalMeters;

  const sampleAtDistance = (dist: number): { lngLat: [number, number]; segIdx: number } => {
    const clamped = Math.min(totalMeters, Math.max(0, dist));
    let low = 0;
    let high = cumulativeMeters.length - 2;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (cumulativeMeters[mid + 1] < clamped) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    const segStart = cumulativeMeters[low];
    const segEnd = cumulativeMeters[low + 1];
    const frac = Math.min(
      1,
      Math.max(0, (clamped - segStart) / Math.max(1e-6, segEnd - segStart)),
    );
    const p0 = coordinates[low];
    const p1 = coordinates[low + 1];
    return {
      lngLat: [p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac],
      segIdx: low,
    };
  };

  const current = sampleAtDistance(targetMeters);
  const aheadOffset = Math.max(20, Math.min(lookAheadMeters, totalMeters * 0.12));
  const aheadDist = Math.min(totalMeters, targetMeters + aheadOffset);
  const ahead =
    aheadDist > targetMeters + 1
      ? sampleAtDistance(aheadDist)
      : sampleAtDistance(Math.max(0, targetMeters - 20));

  const bearingDeg =
    aheadDist > targetMeters + 1
      ? computeBearingDegrees(current.lngLat, ahead.lngLat)
      : computeBearingDegrees(ahead.lngLat, current.lngLat);

  return {
    lngLat: current.lngLat,
    distanceMeters: targetMeters,
    bearingDeg,
    segmentIndex: current.segIdx,
  };
}
