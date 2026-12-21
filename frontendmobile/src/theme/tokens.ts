export type ThemeMode = 'light' | 'dark';

export interface Palette {
  bg: string;
  bgGradient: readonly [string, string, string];
  bgGradientTop: string;
  bgGradientBottom: string;
  orbWarm: string;
  orbCool: string;
  orbAccent: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  glassFallbackBg: string;
  glassBorder: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentFg: string;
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
  danger: string;
  dangerSoft: string;
  dangerSoftInk: string;
}

export const DARK_PALETTE: Palette = {
  bg: '#08090D',
  bgGradient: ['#1E1210', '#0F131C', '#08090D'],
  bgGradientTop: '#1E1210',
  bgGradientBottom: '#08090D',
  orbWarm: 'rgba(255, 90, 31, 0.22)',
  orbCool: 'rgba(56, 102, 168, 0.24)',
  orbAccent: 'rgba(184, 242, 44, 0.10)',
  surface: 'rgba(20, 23, 31, 0.84)',
  surfaceElevated: 'rgba(28, 32, 42, 0.90)',
  surfaceMuted: 'rgba(36, 41, 54, 0.82)',
  glassFallbackBg: 'rgba(18, 21, 29, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.16)',
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(255, 255, 255, 0.26)',
  ink: '#F5F7FA',
  inkMuted: '#A3AAB6',
  accent: '#FF5A1F',
  accentFg: '#0D0E11',
  accentSoft: '#2B150E',
  accentSoftInk: '#FF8A5C',
  volt: '#B8F22C',
  voltFg: '#0D0E11',
  voltSoft: '#16240B',
  voltSoftInk: '#B8F22C',
  success: '#34D399',
  successSoft: '#0E2920',
  successSoftInk: '#6EE7B7',
  warning: '#F59E0B',
  warningSoft: '#2E210A',
  warningSoftInk: '#FCD34D',
  danger: '#EF4444',
  dangerSoft: '#2E1215',
  dangerSoftInk: '#FCA5A5',
};

export const LIGHT_PALETTE: Palette = {
  bg: '#F3F6FA',
  bgGradient: ['#FFF3EB', '#F3F6FA', '#EAF3F0'],
  bgGradientTop: '#FFF3EB',
  bgGradientBottom: '#EAF3F0',
  orbWarm: 'rgba(255, 138, 92, 0.24)',
  orbCool: 'rgba(99, 179, 237, 0.22)',
  orbAccent: 'rgba(52, 211, 153, 0.18)',
  surface: 'rgba(255, 255, 255, 0.86)',
  surfaceElevated: 'rgba(255, 255, 255, 0.94)',
  surfaceMuted: 'rgba(230, 236, 243, 0.82)',
  glassFallbackBg: 'rgba(255, 255, 255, 0.76)',
  glassBorder: 'rgba(17, 19, 24, 0.10)',
  border: 'rgba(17, 19, 24, 0.08)',
  borderStrong: '#636A78',
  ink: '#111318',
  inkMuted: '#4B5260',
  accent: '#C73D12',
  accentFg: '#FFFFFF',
  accentSoft: '#FEECE5',
  accentSoftInk: '#9A2D0B',
  volt: '#1B6B3A',
  voltFg: '#FFFFFF',
  voltSoft: '#E4F5EA',
  voltSoftInk: '#1B6B3A',
  success: '#1B6B3A',
  successSoft: '#E4F5EA',
  successSoftInk: '#1B6B3A',
  warning: '#9A5A0A',
  warningSoft: '#FEF3DC',
  warningSoftInk: '#8A4B08',
  danger: '#C62828',
  dangerSoft: '#FDE8E9',
  dangerSoftInk: '#A61C24',
};
