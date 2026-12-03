import type { Mode, PaletteId, ThemeChoice } from './types';

export interface ThemeTokens {
  bg: string;
  bg2: string;
  text: string;
  muted: string;
  faint: string;
  line: string;
  line2: string;
  glassA: string;
  glassB: string;
  glassHi: string;
  shadow: string;
  accent: string;
  accent2: string;
  onAccent: string;
  blobs: [string, string, string, string];
  blobOpacity: number;
  status: { done: string; cur: string; plan: string; fail: string; avail: string };
  course: string[];
}

const DARK_BASE = {
  text: '#eef1f8',
  muted: 'rgba(238,241,248,.66)',
  faint: 'rgba(238,241,248,.42)',
  line: 'rgba(255,255,255,.10)',
  line2: 'rgba(255,255,255,.18)',
  glassA: 'rgba(255,255,255,.085)',
  glassB: 'rgba(255,255,255,.025)',
  glassHi: 'rgba(255,255,255,.22)',
  shadow: 'rgba(0,0,0,.7)',
  onAccent: '#05060a',
  blobOpacity: 0.5,
  status: { done: '#4ade80', cur: '#22d3ee', plan: '#fbbf24', fail: '#f87171', avail: '#a5b4fc' },
};
const LIGHT_BASE = {
  text: '#111827',
  muted: 'rgba(17,24,39,.68)',
  faint: 'rgba(17,24,39,.48)',
  line: 'rgba(17,24,39,.10)',
  line2: 'rgba(17,24,39,.18)',
  glassA: 'rgba(255,255,255,.78)',
  glassB: 'rgba(255,255,255,.5)',
  glassHi: 'rgba(255,255,255,.95)',
  shadow: 'rgba(30,41,59,.22)',
  onAccent: '#ffffff',
  blobOpacity: 0.32,
  status: { done: '#16a34a', cur: '#0891b2', plan: '#ca8a04', fail: '#dc2626', avail: '#6366f1' },
};

interface PaletteDef {
  label: string;
  dark: { bg: string; bg2: string; accent: string; accent2: string; blobs: ThemeTokens['blobs']; course: string[] };
  light: { bg: string; bg2: string; accent: string; accent2: string; blobs: ThemeTokens['blobs']; course: string[] };
}

export const PALETTES: Record<PaletteId, PaletteDef> = {
  midnight: {
    label: 'Midnight',
    dark: {
      bg: '#06070c', bg2: '#0a0b14', accent: '#22d3ee', accent2: '#a78bfa',
      blobs: ['#7c3aed', '#0891b2', '#1d4ed8', '#db2777'],
      course: ['#22D3EE', '#A78BFA', '#F472B6', '#FBBF24', '#34D399', '#FB923C', '#60A5FA', '#F87171'],
    },
    light: {
      bg: '#eef2fb', bg2: '#f7f8fd', accent: '#0891b2', accent2: '#7c3aed',
      blobs: ['#a78bfa', '#67e8f9', '#93c5fd', '#f9a8d4'],
      course: ['#0891B2', '#7C3AED', '#DB2777', '#B45309', '#059669', '#EA580C', '#2563EB', '#DC2626'],
    },
  },
  rose: {
    label: 'Rose',
    dark: {
      bg: '#130910', bg2: '#1a0c15', accent: '#f9a8d4', accent2: '#fda4af',
      blobs: ['#db2777', '#e11d48', '#a855f7', '#f472b6'],
      course: ['#F9A8D4', '#FDA4AF', '#C4B5FD', '#FDBA74', '#86EFAC', '#93C5FD', '#F0ABFC', '#FCD34D'],
    },
    light: {
      bg: '#fff1f6', bg2: '#fff8fa', accent: '#db2777', accent2: '#e11d48',
      blobs: ['#fbcfe8', '#fecdd3', '#e9d5ff', '#f9a8d4'],
      course: ['#DB2777', '#E11D48', '#7C3AED', '#C2410C', '#15803D', '#2563EB', '#A21CAF', '#A16207'],
    },
  },
  ocean: {
    label: 'Ocean',
    dark: {
      bg: '#04101a', bg2: '#061724', accent: '#38bdf8', accent2: '#2dd4bf',
      blobs: ['#0369a1', '#0d9488', '#1e40af', '#0891b2'],
      course: ['#38BDF8', '#2DD4BF', '#818CF8', '#FBBF24', '#F472B6', '#A3E635', '#FB923C', '#C084FC'],
    },
    light: {
      bg: '#ebf6fb', bg2: '#f5fbfd', accent: '#0284c7', accent2: '#0d9488',
      blobs: ['#7dd3fc', '#5eead4', '#a5b4fc', '#67e8f9'],
      course: ['#0284C7', '#0D9488', '#4F46E5', '#B45309', '#DB2777', '#4D7C0F', '#EA580C', '#9333EA'],
    },
  },
  forest: {
    label: 'Forest',
    dark: {
      bg: '#06100a', bg2: '#09160e', accent: '#4ade80', accent2: '#a3e635',
      blobs: ['#15803d', '#4d7c0f', '#0f766e', '#a16207'],
      course: ['#4ADE80', '#A3E635', '#2DD4BF', '#FBBF24', '#FB923C', '#60A5FA', '#F472B6', '#C084FC'],
    },
    light: {
      bg: '#eff7f0', bg2: '#f7fbf7', accent: '#16a34a', accent2: '#65a30d',
      blobs: ['#86efac', '#bef264', '#5eead4', '#fde68a'],
      course: ['#16A34A', '#65A30D', '#0F766E', '#B45309', '#C2410C', '#2563EB', '#DB2777', '#9333EA'],
    },
  },
  sunset: {
    label: 'Sunset',
    dark: {
      bg: '#130906', bg2: '#1a0d08', accent: '#fb923c', accent2: '#f472b6',
      blobs: ['#ea580c', '#db2777', '#9a3412', '#d97706'],
      course: ['#FB923C', '#F472B6', '#FBBF24', '#A78BFA', '#34D399', '#38BDF8', '#F87171', '#FDE047'],
    },
    light: {
      bg: '#fff5ec', bg2: '#fffaf5', accent: '#ea580c', accent2: '#db2777',
      blobs: ['#fdba74', '#f9a8d4', '#fcd34d', '#fca5a5'],
      course: ['#EA580C', '#DB2777', '#B45309', '#7C3AED', '#059669', '#0284C7', '#DC2626', '#A16207'],
    },
  },
  mono: {
    label: 'Mono',
    dark: {
      bg: '#09090b', bg2: '#0e0e11', accent: '#e4e4e7', accent2: '#a1a1aa',
      blobs: ['#3f3f46', '#52525b', '#27272a', '#71717a'],
      course: ['#E4E4E7', '#A5B4FC', '#93C5FD', '#FCD34D', '#86EFAC', '#FDA4AF', '#C4B5FD', '#FDBA74'],
    },
    light: {
      bg: '#f4f4f5', bg2: '#fafafa', accent: '#18181b', accent2: '#52525b',
      blobs: ['#d4d4d8', '#e4e4e7', '#a1a1aa', '#d4d4d8'],
      course: ['#18181B', '#4338CA', '#1D4ED8', '#A16207', '#15803D', '#BE123C', '#6D28D9', '#C2410C'],
    },
  },
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

export function tokens(theme: ThemeChoice): ThemeTokens {
  const p = PALETTES[theme.palette] ?? PALETTES.midnight;
  const base = theme.mode === 'light' ? LIGHT_BASE : DARK_BASE;
  const m = theme.mode === 'light' ? p.light : p.dark;
  return { ...base, ...m };
}

export const hexToTriplet = (hex: string) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
};

export function applyTheme(theme: ThemeChoice) {
  const t = tokens(theme);
  const root = document.documentElement;
  root.dataset.palette = theme.palette;
  root.dataset.mode = theme.mode;
  root.dataset.style = theme.style ?? 'glass';
  const set = (k: string, v: string | number) => root.style.setProperty(k, String(v));
  set('--bg', t.bg);
  set('--bg2', t.bg2);
  set('--text', t.text);
  set('--muted', t.muted);
  set('--faint', t.faint);
  set('--line', t.line);
  set('--line2', t.line2);
  set('--glass-a', t.glassA);
  set('--glass-b', t.glassB);
  set('--glass-hi', t.glassHi);
  set('--shadow', t.shadow);
  set('--accent', t.accent);
  set('--accent2', t.accent2);
  set('--accent-rgb', hexToTriplet(t.accent));
  set('--accent2-rgb', hexToTriplet(t.accent2));
  set('--on-accent', t.onAccent);
  set('--blob-op', t.blobOpacity);
  t.blobs.forEach((b, i) => set(`--blob${i + 1}`, b));
  (Object.keys(t.status) as (keyof ThemeTokens['status'])[]).forEach((k) => set(`--${k}`, hexToTriplet(t.status[k])));
  t.course.forEach((c, i) => set(`--c${i + 1}`, c));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
}

export const modeLabel = (m: Mode) => (m === 'light' ? 'Light' : 'Dark');
