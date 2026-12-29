import type { ViewStyle } from 'react-native'

/* ==========================================================================
   Ojabook mobile design tokens
   Mirrors the web design system in src/styles.css: warm ledger paper, deep
   palm-green ink and ochre/clay accents. One source of truth for every screen.
   ========================================================================== */

export const colors = {
  paper: '#f8f3e7',
  paperRaised: '#fffdf6',
  paperSunken: '#efe7d4',
  paperLine: 'rgba(27, 107, 58, 0.09)',

  ink: '#18201a',
  inkSoft: '#59645b',
  inkFaint: '#8b9488',

  line: '#e3dac6',
  lineStrong: '#cec2a6',

  brand: '#1b6b3a',
  brandDeep: '#114d29',
  brandTint: '#e2efe3',
  brandInk: '#0b3a1e',

  ochre: '#a9630a',
  ochreTint: '#f7e7c9',
  clay: '#9e3520',
  clayTint: '#f7e1d8',

  white: '#ffffff',
  focus: '#a9630a',
} as const

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  xxl: 28,
} as const

export const radius = {
  sm: 8,
  md: 10,
  lg: 16,
  pill: 999,
} as const

export const tap = 44

export const type = {
  hero: 38,
  title: 22,
  cardTitle: 16,
  body: 16,
  label: 13,
  small: 12,
  tiny: 11,
} as const

export const shadow: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 12,
  elevation: 2,
}

export const shadowSm: ViewStyle = {
  shadowColor: colors.ink,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.05,
  shadowRadius: 6,
  elevation: 1,
}
