export type ThemeMode = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentFg: string;
  accentSoft: string;
  accentSoftInk: string;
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

export const LIGHT_PALETTE: Palette = {
  bg: '#F8F6F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EDE5',
  border: '#E2DDD2',
  borderStrong: '#6F685D',
  ink: '#171512',
  inkMuted: '#5C554B',
  accent: '#B8421B',
  accentFg: '#FFFFFF',
  accentSoft: '#FCEBE4',
  accentSoftInk: '#8F3010',
  success: '#1E6F4E',
  successSoft: '#E3F3EC',
  successSoftInk: '#15543B',
  warning: '#9A5A0A',
  warningSoft: '#FBF0DC',
  warningSoftInk: '#784405',
  danger: '#B4232A',
  dangerSoft: '#FCE7E8',
  dangerSoftInk: '#8F1920',
};

export const DARK_PALETTE: Palette = {
  bg: '#131210',
  surface: '#1C1A17',
  surfaceMuted: '#26231F',
  border: '#34302A',
  borderStrong: '#8E867B',
  ink: '#F5F2EB',
  inkMuted: '#B6AEA2',
  accent: '#E86A3E',
  accentFg: '#140B07',
  accentSoft: '#3A1E15',
  accentSoftInk: '#F6A789',
  success: '#46B383',
  successSoft: '#163125',
  successSoftInk: '#8DE0B9',
  warning: '#E2A336',
  warningSoft: '#352710',
  warningSoftInk: '#F5CB7A',
  danger: '#E35B63',
  dangerSoft: '#3A171A',
  dangerSoftInk: '#F7A3A8',
};
