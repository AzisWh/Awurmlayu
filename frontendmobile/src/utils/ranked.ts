import type { RankedTier } from '../types/api';
import { haversineMeters } from './format';

export interface TierMeta {
  id: RankedTier;
  label: string;
  shortLabel: string;
  tagline: string;
  ownRouteTargetKm: number;
  ownRouteRequirement: string;
  curatedBaseXp: number;
  ownBaseXp: number;
  accentColor: string;
  badgeTone: 'volt' | 'accent' | 'warning' | 'danger';
  icon: 'leaf-outline' | 'flame-outline' | 'trending-up-outline' | 'skull-outline';
}

export const RANKED_TIERS: TierMeta[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    shortLabel: 'Beginner',
    tagline: '3-5 km flat city loops & riverside paths',
    ownRouteTargetKm: 3,
    ownRouteRequirement: 'Run at least 3.0 km on your own route via GPS.',
    curatedBaseXp: 100,
    ownBaseXp: 80,
    accentColor: '#22C55E',
    badgeTone: 'volt',
    icon: 'leaf-outline',
  },
  {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    tagline: '6-11 km heritage roads & rolling hills',
    ownRouteTargetKm: 6,
    ownRouteRequirement: 'Run at least 6.0 km on your own route via GPS.',
    curatedBaseXp: 220,
    ownBaseXp: 180,
    accentColor: '#38BDF8',
    badgeTone: 'accent',
    icon: 'flame-outline',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    tagline: '10-13 km steep climbs & endurance runs',
    ownRouteTargetKm: 10,
    ownRouteRequirement: 'Run at least 10.0 km on your own route via GPS.',
    curatedBaseXp: 400,
    ownBaseXp: 320,
    accentColor: '#FF5A1F',
    badgeTone: 'warning',
    icon: 'trending-up-outline',
  },
  {
    id: 'pace_willi',
    label: 'Pace Willi',
    shortLabel: 'Pace Willi',
    tagline: 'Boss Tier: 15-21+ km, steep climbs, or sub-5:15/km',
    ownRouteTargetKm: 15,
    ownRouteRequirement:
      'Run >= 15.0 km AND hit either <= 5:15/km avg pace, >= 300m elevation gain, or >= 21.1 km.',
    curatedBaseXp: 800,
    ownBaseXp: 700,
    accentColor: '#F43F5E',
    badgeTone: 'danger',
    icon: 'skull-outline',
  },
];

export function getTierMeta(tier: RankedTier | null | undefined): TierMeta {
  return RANKED_TIERS.find((t) => t.id === tier) ?? RANKED_TIERS[0];
}

export function formatTierLabel(tier: RankedTier | null | undefined): string {
  if (!tier) return 'Classic';
  return getTierMeta(tier).label;
}

export function minDistanceToRouteMeters(
  point: [number, number],
  routePoints: [number, number][],
): number {
  if (routePoints.length === 0) return 0;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < routePoints.length; i++) {
    const rp = routePoints[i];
    const d = haversineMeters(point[0], point[1], rp[0], rp[1]);
    if (d < best) {
      best = d;
    }
  }
  return best;
}
