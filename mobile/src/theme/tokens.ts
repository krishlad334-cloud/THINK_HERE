import { WorkspaceThemeMode } from '@/types';

export const BRAND_COLORS = {
  bgDark: '#0A0816',
  surfaceDark: '#15122B',
  surfaceElevatedDark: '#1E193B',
  brandPrimary: '#A855F7',
  brandSecondary: '#5EEAD4',
  brandCyan: '#0891b2',
  brandCyanBright: '#22d3ee',
  brandCyanSoft: '#ecfeff',
  brandNavy: '#020617',
  brandIndigo: '#4C4585',
  accentYellow: '#FACC15',
  accentPink: '#F472B6',
  textMainDark: '#F5F3FF',
  textMutedDark: '#A9A4C8',
} as const;

export interface ThemePalette {
  mode: WorkspaceThemeMode;
  background: string;
  surface: string;
  surfaceSecondary: string;
  card: string;
  border: string;
  borderSubtle: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  purple: string;
  teal: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  tabBarBg: string;
  tabBarBorder: string;
  inputBg: string;
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceSecondary: '#f1f5f9',
  card: '#ffffff',
  border: '#e5e7eb',
  borderSubtle: '#f1f5f9',
  text: '#0f172a',
  textSecondary: '#475569',
  textMuted: '#64748b',
  primary: '#0f172a',
  primaryText: '#ffffff',
  accent: '#0891b2',
  accentSoft: '#f0f9ff',
  accentText: '#0e7490',
  purple: '#7c3aed',
  teal: '#0d9488',
  danger: '#e11d48',
  dangerSoft: '#fff1f2',
  success: '#059669',
  successSoft: '#ecfdf5',
  warning: '#d97706',
  warningSoft: '#fffbeb',
  tabBarBg: '#ffffff',
  tabBarBorder: '#e5e7eb',
  inputBg: '#f8fafc',
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  background: '#09090f',
  surface: '#12121c',
  surfaceSecondary: '#1a1a28',
  card: '#12121c',
  border: 'rgba(255, 255, 255, 0.09)',
  borderSubtle: 'rgba(255, 255, 255, 0.05)',
  text: '#f8fafc',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  primary: '#22d3ee',
  primaryText: '#09090f',
  accent: '#5eead4',
  accentSoft: 'rgba(94, 234, 212, 0.11)',
  accentText: '#5eead4',
  purple: '#a78bfa',
  teal: '#5eead4',
  danger: '#fb7185',
  dangerSoft: 'rgba(225, 29, 72, 0.14)',
  success: '#34d399',
  successSoft: 'rgba(5, 150, 105, 0.14)',
  warning: '#fbbf24',
  warningSoft: 'rgba(217, 119, 6, 0.14)',
  tabBarBg: '#0d0d16',
  tabBarBorder: 'rgba(255, 255, 255, 0.08)',
  inputBg: '#171724',
};

export const getPalette = (mode: WorkspaceThemeMode): ThemePalette =>
  mode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  pill: 9999,
} as const;
