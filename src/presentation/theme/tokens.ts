/**
 * Tokens de diseño oficiales extraídos de Figma ("ADS · UI tokens").
 */

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface AdsColorPalette {
  background: string;
  surface: string;
  soft: string;
  primary: string;
  ink: string;
  muted: string;
  white: string;
  headerStart: string;
  headerEnd: string;
  mint: string;
  peach: string;
  peachInk: string;
  lavender: string;
  lavenderInk: string;
  amber: string;
  border: string;
  danger: string;
}

export const AdsColors: Record<ResolvedTheme, AdsColorPalette> = {
  light: {
    background: '#f5f8fd',
    surface: '#ffffff',
    soft: '#eaf1ff',
    primary: '#2f6bff',
    ink: '#1a314d',
    muted: '#596e86',
    white: '#ffffff',
    headerStart: '#2f6bff',
    headerEnd: '#204bc7',
    mint: '#ddf5ec',
    peach: '#ffe4db',
    peachInk: '#ba4b3b',
    lavender: '#ebe4ff',
    lavenderInk: '#6a50ce',
    amber: '#fff1c8',
    border: '#dce5f2',
    danger: '#c93b2b',
  },
  dark: {
    background: '#101a2b',
    surface: '#1b2a40',
    soft: '#293b58',
    primary: '#9cb9ff',
    ink: '#f2f6fd',
    muted: '#a8b8cd',
    white: '#ffffff',
    headerStart: '#173471',
    headerEnd: '#11234e',
    mint: '#173d38',
    peach: '#442d2b',
    peachInk: '#ffb19b',
    lavender: '#332d51',
    lavenderInk: '#c7b7ff',
    amber: '#463a22',
    border: '#2c3e5a',
    danger: '#ff8a7a',
  },
};

export const AdsTypography = {
  display: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  title: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  section: { fontSize: 17, fontWeight: '700' as const, lineHeight: 23 },
  body: { fontSize: 14, fontWeight: '400' as const, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '600' as const, lineHeight: 18 },
  caption: { fontSize: 11, fontWeight: '400' as const, lineHeight: 16 },
  nav: { fontSize: 10, fontWeight: '500' as const, lineHeight: 14 },
} as const;

export const AdsSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const AdsRadius = {
  md: 16,
  lg: 22,
  header: 28,
  pill: 999,
} as const;

export const AdsTouchTarget = {
  minIOS: 44,
  minAndroid: 48,
} as const;
