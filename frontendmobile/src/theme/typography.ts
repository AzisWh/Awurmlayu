import type { TextStyle } from 'react-native';

export const FONTS = {
  displayBold: 'ArchivoExtraCondensed-ExtraBoldItalic',
  displayBlack: 'ArchivoExtraCondensed-BlackItalic',
  body: 'Archivo-Regular',
  bodyMedium: 'Archivo-Medium',
  bodySemiBold: 'Archivo-SemiBold',
} as const;

/**
 * PlayOn Typography Scale (Figma PlayOn Foundations).
 * Display/Headings/Labels use Archivo ExtraCondensed Italic (800/900).
 * Body/Captions/Inputs/Nav use upright Archivo (400/500/600).
 */
export const TYPE: Record<string, TextStyle> = {
  displayWordmark: {
    fontFamily: FONTS.displayBlack,
    fontSize: 96,
    lineHeight: 82,
    letterSpacing: -1.5,
  },
  displayRank: {
    fontFamily: FONTS.displayBlack,
    fontSize: 72,
    lineHeight: 62,
    fontVariant: ['tabular-nums'],
  },
  displayTotal: {
    fontFamily: FONTS.displayBlack,
    fontSize: 60,
    lineHeight: 56,
    fontVariant: ['tabular-nums'],
  },
  headingHero: {
    fontFamily: FONTS.displayBlack,
    fontSize: 44,
    lineHeight: 44,
    paddingRight: 2,
  },
  headingPage: {
    fontFamily: FONTS.displayBlack,
    fontSize: 38,
    lineHeight: 38,
    paddingRight: 2,
  },
  headingScreen: {
    fontFamily: FONTS.displayBlack,
    fontSize: 32,
    lineHeight: 34,
    paddingRight: 2,
  },
  headingSection: {
    fontFamily: FONTS.displayBlack,
    fontSize: 27,
    lineHeight: 28,
    paddingRight: 2,
  },
  headingCard: {
    fontFamily: FONTS.displayBlack,
    fontSize: 25,
    lineHeight: 26,
    paddingRight: 2,
  },
  headingItem: {
    fontFamily: FONTS.displayBold,
    fontSize: 22,
    lineHeight: 24,
    paddingRight: 2,
  },
  labelButton: {
    fontFamily: FONTS.displayBold,
    fontSize: 21,
    lineHeight: 22,
    paddingRight: 2,
  },
  labelRow: {
    fontFamily: FONTS.displayBold,
    fontSize: 19,
    lineHeight: 21,
    paddingRight: 2,
  },
  labelSmall: {
    fontFamily: FONTS.displayBold,
    fontSize: 17,
    lineHeight: 19,
    paddingRight: 2,
  },
  bodyField: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 16,
    lineHeight: 21,
  },
  bodyLarge: {
    fontFamily: FONTS.body,
    fontSize: 15,
    lineHeight: 21,
  },
  body: {
    fontFamily: FONTS.body,
    fontSize: 14,
    lineHeight: 19,
  },
  bodyStrong: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 14,
    lineHeight: 19,
  },
  bodySmall: {
    fontFamily: FONTS.body,
    fontSize: 13,
    lineHeight: 18,
  },
  captionStrong: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  captionUnit: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    lineHeight: 14,
  },
  captionNav: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 12,
    lineHeight: 14,
  },
  captionTiny: {
    fontFamily: FONTS.bodyMedium,
    fontSize: 10,
    lineHeight: 14,
  },
};
