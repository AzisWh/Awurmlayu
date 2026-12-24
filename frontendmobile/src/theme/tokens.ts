export type ThemeMode = 'light' | 'dark';

export interface Palette {
  // PlayOn Core Semantic Tokens (Figma PlayOn Foundations)
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  inverseBg: string;
  onInverseText: string;
  accent: string;
  accentFg: string;
  accentText: string;
  onAccentBg: string;
  onAccentText: string;
  quietBg: string;
  scrim: string;
  shareCardBg: string;

  ink: string;
  inkMuted: string;
  onDarkText: string;

  border: string;
  borderStrong: string;
  borderOnAccent: string;
  trackArc: string;

  barOff: string;
  barOffInverse: string;
  barOffOnAccent: string;

  navBg: string;
  navInactive: string;
  navShadow: string;

  danger: string;
  onDangerText: string;
  dangerSoft: string;
  dangerSoftInk: string;

  splashBg: string;
  splashWordmark: string;
  splashText: string;
  splashLine: string;
  splashBarOn: string;
  splashBarOff: string;
  splashIcon: string;
  splashIconBg: string;

  // Compatibility tokens (preserved for untouched GPS Tracker & MapLibre components)
  bgGradient: readonly [string, string, string];
  bgGradientTop: string;
  bgGradientBottom: string;
  orbWarm: string;
  orbCool: string;
  orbAccent: string;
  glassFallbackBg: string;
  glassBorder: string;
  accentSoft: string;
  accentSoftInk: string;
  volt: string;
  voltFg: string;
  voltSoft: string;
  voltSoftInk: string;
  success: string;
  successSoft: string;
  successSoftInk: string;
  warning: string;
  warningSoft: string;
  warningSoftInk: string;
}

export const DARK_PALETTE: Palette = {
  bg: '#181715',
  surface: '#25231F',
  surfaceElevated: '#2C2924',
  surfaceMuted: '#3A372F',
  inverseBg: '#F4EFE4',
  onInverseText: '#181715',
  accent: '#FF5A1F',
  accentFg: '#181715',
  accentText: '#FF5A1F',
  onAccentBg: '#181715',
  onAccentText: '#F4EFE4',
  quietBg: '#3A372F',
  scrim: 'rgba(0, 0, 0, 0.60)',
  shareCardBg: '#0C0B0A',

  ink: '#F4EFE4',
  inkMuted: '#B3AC9D',
  onDarkText: '#F4EFE4',

  border: '#3A372F',
  borderStrong: '#F4EFE4',
  borderOnAccent: 'rgba(24, 23, 21, 0.25)',
  trackArc: 'rgba(255, 255, 255, 0.42)',

  barOff: '#5A5548',
  barOffInverse: '#CBC4B3',
  barOffOnAccent: 'rgba(24, 23, 21, 0.25)',

  navBg: '#F4EFE4',
  navInactive: '#5F594D',
  navShadow: 'rgba(0, 0, 0, 0.42)',

  danger: '#FF7A66',
  onDangerText: '#181715',
  dangerSoft: '#331A17',
  dangerSoftInk: '#FF7A66',

  splashBg: '#181715',
  splashWordmark: '#FF5A1F',
  splashText: '#F4EFE4',
  splashLine: 'rgba(255, 90, 31, 0.35)',
  splashBarOn: '#FF5A1F',
  splashBarOff: '#3A372F',
  splashIcon: '#181715',
  splashIconBg: '#FF5A1F',

  // Compatibility tokens for untouched GPS Tracker & MapLibre
  bgGradient: ['#181715', '#181715', '#181715'],
  bgGradientTop: '#181715',
  bgGradientBottom: '#181715',
  orbWarm: 'rgba(255, 90, 31, 0.14)',
  orbCool: 'rgba(56, 102, 168, 0.12)',
  orbAccent: 'rgba(184, 242, 44, 0.06)',
  glassFallbackBg: 'rgba(24, 23, 21, 0.86)',
  glassBorder: 'rgba(244, 239, 228, 0.16)',
  accentSoft: '#351D13',
  accentSoftInk: '#FF8A5C',
  volt: '#B8F22C',
  voltFg: '#181715',
  voltSoft: '#222E12',
  voltSoftInk: '#B8F22C',
  success: '#34D399',
  successSoft: '#122B22',
  successSoftInk: '#6EE7B7',
  warning: '#F59E0B',
  warningSoft: '#30230D',
  warningSoftInk: '#FCD34D',
};

export const LIGHT_PALETTE: Palette = {
  bg: '#EFEEEA',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#E6E3DC',
  inverseBg: '#181715',
  onInverseText: '#EFEEEA',
  accent: '#FF5A1F',
  accentFg: '#181715',
  accentText: '#C43C06',
  onAccentBg: '#181715',
  onAccentText: '#F4EFE4',
  quietBg: '#E6E3DC',
  scrim: 'rgba(0, 0, 0, 0.60)',
  shareCardBg: '#0C0B0A',

  ink: '#181715',
  inkMuted: '#625D52',
  onDarkText: '#F4EFE4',

  border: '#D6D3CB',
  borderStrong: '#181715',
  borderOnAccent: 'rgba(24, 23, 21, 0.25)',
  trackArc: 'rgba(255, 255, 255, 0.42)',

  barOff: '#CFCBC1',
  barOffInverse: '#5A5548',
  barOffOnAccent: 'rgba(24, 23, 21, 0.25)',

  navBg: '#181715',
  navInactive: '#B3AC9D',
  navShadow: 'rgba(24, 23, 21, 0.25)',

  danger: '#B3261E',
  onDangerText: '#FFFFFF',
  dangerSoft: '#FDE8E9',
  dangerSoftInk: '#B3261E',

  splashBg: '#FF5A1F',
  splashWordmark: '#181715',
  splashText: '#181715',
  splashLine: 'rgba(255, 255, 255, 0.55)',
  splashBarOn: '#181715',
  splashBarOff: 'rgba(24, 23, 21, 0.25)',
  splashIcon: '#FF5A1F',
  splashIconBg: '#181715',

  // Compatibility tokens for untouched GPS Tracker & MapLibre
  bgGradient: ['#EFEEEA', '#EFEEEA', '#EFEEEA'],
  bgGradientTop: '#EFEEEA',
  bgGradientBottom: '#EFEEEA',
  orbWarm: 'rgba(255, 138, 92, 0.12)',
  orbCool: 'rgba(99, 179, 237, 0.10)',
  orbAccent: 'rgba(52, 211, 153, 0.08)',
  glassFallbackBg: 'rgba(255, 255, 255, 0.84)',
  glassBorder: 'rgba(24, 23, 21, 0.12)',
  accentSoft: '#FDE9E0',
  accentSoftInk: '#C43C06',
  volt: '#1B6B3A',
  voltFg: '#FFFFFF',
  voltSoft: '#E4F3EA',
  voltSoftInk: '#1B6B3A',
  success: '#1B6B3A',
  successSoft: '#E4F3EA',
  successSoftInk: '#1B6B3A',
  warning: '#9A5A0A',
  warningSoft: '#FEF3DC',
  warningSoftInk: '#8A4B08',
};

export const RADIUS = {
  sm: 4,
  md: 6,
  lg: 10,
  xl: 14,
} as const;

export const SPACING = {
  xxs: 2,
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 20,
  xxxl: 24,
  xxxxl: 32,
} as const;
