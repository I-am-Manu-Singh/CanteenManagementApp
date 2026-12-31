export interface ThemePalette {
  mode: 'dark' | 'light';
  bg: string;
  card: string;
  card2: string;
  border: string;
  text: string;
  muted: string;
  cyan: string;
  green: string;
  amber: string;
  red: string;
  violet: string;
  pink: string;
}

export const DARK_COLORS: ThemePalette = {
  mode: 'dark',
  bg: '#0b0d10',
  card: '#151921',
  card2: '#1c222d',
  border: '#283140',
  text: '#f3f6fa',
  muted: '#9aa7b8',
  cyan: '#22d3ee',
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
  violet: '#a78bfa',
  pink: '#ec4899',
};

export const LIGHT_COLORS: ThemePalette = {
  mode: 'light',
  bg: '#f1f5f9',
  card: '#ffffff',
  card2: '#f8fafc',
  border: '#cbd5e1',
  text: '#0f172a',
  muted: '#475569',
  cyan: '#0284c7',
  green: '#16a34a',
  amber: '#d97706',
  red: '#dc2626',
  violet: '#7c3aed',
  pink: '#db2777',
};

// Default export for backward compatibility
export const COLORS = DARK_COLORS;
