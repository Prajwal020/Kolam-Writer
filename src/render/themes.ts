import type { ThemeId } from '../core/types';

export interface ThemePalette {
  readonly id: ThemeId;
  readonly name: string;
  readonly subtitle: string;
  readonly isDark: boolean;
  readonly floorBg: string;
  readonly floorBgInner: string;
  readonly floorGrain: string;
  readonly stroke: string;
  readonly strokeHalo: string;
  readonly nib: string;
  readonly dot: string;
  readonly borderPrimary: string;
  readonly borderSecondary: string;
  readonly borderAccent: string;
  readonly borderFill: string;
  readonly mirrorActive: string;
  readonly mirrorFlip: string;
  readonly caption: string;
  readonly captionMuted: string;
  readonly loopPalette: readonly string[];
  // UI harmony tokens
  readonly uiBg: string;
  readonly uiSurface: string;
  readonly uiSurfaceAlt: string;
  readonly uiBorder: string;
  readonly uiText: string;
  readonly uiMuted: string;
  readonly uiAccent: string;
  readonly uiAccentText: string;
}

export const THEMES: Readonly<Record<ThemeId, ThemePalette>> = {
  'rice-red': {
    id: 'rice-red',
    name: 'Rice Flour on Red Floor',
    subtitle: 'Kaavi terracotta & crisp chalk',
    isDark: true,
    floorBg: '#6c2019',
    floorBgInner: '#7e2820',
    floorGrain: 'rgba(255, 240, 215, 0.045)',
    stroke: '#faf3e4',
    strokeHalo: 'rgba(250, 243, 228, 0.24)',
    nib: '#ffe1a1',
    dot: '#f4c97a',
    borderPrimary: '#f6ebd4',
    borderSecondary: '#dfb06c',
    borderAccent: '#e6b85c',
    borderFill: 'rgba(250, 243, 228, 0.14)',
    mirrorActive: 'rgba(244, 201, 122, 0.62)',
    mirrorFlip: '#7ef0d6',
    caption: '#f8efdc',
    captionMuted: 'rgba(248, 239, 220, 0.66)',
    loopPalette: [
      '#fff4df',
      '#ffd166',
      '#8be8cb',
      '#ffb3a7',
      '#a8d5ff',
      '#f7a8e1',
      '#c5f08f',
      '#ffbe76',
    ],
    uiBg: '#f6efe4',
    uiSurface: '#fffbf4',
    uiSurfaceAlt: '#efe5d5',
    uiBorder: '#ddd0bc',
    uiText: '#2c1914',
    uiMuted: '#6d5047',
    uiAccent: '#82271e',
    uiAccentText: '#fff8ef',
  },
  'slate-chalk': {
    id: 'slate-chalk',
    name: 'Chalk on Slate',
    subtitle: 'Architectural blackboard & ivory',
    isDark: true,
    floorBg: '#1b2229',
    floorBgInner: '#242d37',
    floorGrain: 'rgba(220, 235, 250, 0.035)',
    stroke: '#f0ece1',
    strokeHalo: 'rgba(240, 236, 225, 0.2)',
    nib: '#7cd4ff',
    dot: '#8fb4cc',
    borderPrimary: '#dfe6ec',
    borderSecondary: '#7fa6bd',
    borderAccent: '#d9b56c',
    borderFill: 'rgba(143, 180, 204, 0.16)',
    mirrorActive: 'rgba(124, 212, 255, 0.6)',
    mirrorFlip: '#ffcf70',
    caption: '#eef2f5',
    captionMuted: 'rgba(238, 242, 245, 0.6)',
    loopPalette: [
      '#f0ece1',
      '#7cd4ff',
      '#ffd166',
      '#86efac',
      '#f9a8d4',
      '#c4b5fd',
      '#fda4af',
      '#67e8f9',
    ],
    uiBg: '#eef1f4',
    uiSurface: '#ffffff',
    uiSurfaceAlt: '#e3e8ed',
    uiBorder: '#cbd4dc',
    uiText: '#192128',
    uiMuted: '#536270',
    uiAccent: '#263847',
    uiAccentText: '#f4f7f9',
  },
  'turmeric-kumkum': {
    id: 'turmeric-kumkum',
    name: 'Turmeric & Kumkum',
    subtitle: 'Warm parchment, crimson & marigold',
    isDark: false,
    floorBg: '#faf0d7',
    floorBgInner: '#fdf6e6',
    floorGrain: 'rgba(130, 62, 16, 0.035)',
    stroke: '#961c24',
    strokeHalo: 'rgba(150, 28, 36, 0.15)',
    nib: '#d97706',
    dot: '#c97a06',
    borderPrimary: '#961c24',
    borderSecondary: '#cf820a',
    borderAccent: '#1f7a68',
    borderFill: 'rgba(207, 130, 10, 0.16)',
    mirrorActive: 'rgba(31, 122, 104, 0.62)',
    mirrorFlip: '#0f766e',
    caption: '#6a171c',
    captionMuted: 'rgba(106, 23, 28, 0.64)',
    loopPalette: [
      '#961c24',
      '#c26d04',
      '#1a6b5c',
      '#394f8a',
      '#8c2d6f',
      '#4f6d1f',
      '#b54524',
      '#286d8a',
    ],
    uiBg: '#f9f1de',
    uiSurface: '#fffaf0',
    uiSurfaceAlt: '#f0e2c3',
    uiBorder: '#decba3',
    uiText: '#3a1a17',
    uiMuted: '#754e42',
    uiAccent: '#961c24',
    uiAccentText: '#fff8ee',
  },
  'indigo-ivory': {
    id: 'indigo-ivory',
    name: 'Indigo & Ivory',
    subtitle: 'Midnight blue & antique brass',
    isDark: true,
    floorBg: '#162441',
    floorBgInner: '#1e3054',
    floorGrain: 'rgba(235, 224, 195, 0.035)',
    stroke: '#f7f1e1',
    strokeHalo: 'rgba(247, 241, 225, 0.22)',
    nib: '#f0cc75',
    dot: '#d9b45f',
    borderPrimary: '#efe5cc',
    borderSecondary: '#d9b45f',
    borderAccent: '#58b4b0',
    borderFill: 'rgba(217, 180, 95, 0.15)',
    mirrorActive: 'rgba(88, 180, 176, 0.65)',
    mirrorFlip: '#ff9f87',
    caption: '#f5ecd6',
    captionMuted: 'rgba(245, 236, 214, 0.62)',
    loopPalette: [
      '#f7f1e1',
      '#f0cc75',
      '#6bd3ce',
      '#ffa896',
      '#9bc5ff',
      '#f2b6e6',
      '#b7e49e',
      '#ffca7a',
    ],
    uiBg: '#edf0f5',
    uiSurface: '#fbfcfe',
    uiSurfaceAlt: '#e0e6f0',
    uiBorder: '#c8d1e2',
    uiText: '#162441',
    uiMuted: '#4c5d7e',
    uiAccent: '#1f335c',
    uiAccentText: '#f7f2e5',
  },
  'forest-sandal': {
    id: 'forest-sandal',
    name: 'Forest & Sandalwood',
    subtitle: 'Temple green, cream & copper',
    isDark: true,
    floorBg: '#163329',
    floorBgInner: '#1f4336',
    floorGrain: 'rgba(245, 234, 212, 0.04)',
    stroke: '#f4ead5',
    strokeHalo: 'rgba(244, 234, 213, 0.2)',
    nib: '#ebb376',
    dot: '#d99a5b',
    borderPrimary: '#efe2c6',
    borderSecondary: '#d4945a',
    borderAccent: '#e2bd68',
    borderFill: 'rgba(212, 148, 90, 0.16)',
    mirrorActive: 'rgba(226, 189, 104, 0.62)',
    mirrorFlip: '#96e4ff',
    caption: '#f3e8d2',
    captionMuted: 'rgba(243, 232, 210, 0.62)',
    loopPalette: [
      '#f4ead5',
      '#f0bd73',
      '#8cdcd4',
      '#ffb199',
      '#c2e897',
      '#b5cfff',
      '#f5b3d8',
      '#ffe07d',
    ],
    uiBg: '#eff3ee',
    uiSurface: '#fbfdf9',
    uiSurfaceAlt: '#e1e9e0',
    uiBorder: '#c7d4c5',
    uiText: '#172e26',
    uiMuted: '#4a645a',
    uiAccent: '#1e4638',
    uiAccentText: '#f7f0e1',
  },
};

export const THEME_LIST: readonly ThemePalette[] = [
  THEMES['rice-red'],
  THEMES['turmeric-kumkum'],
  THEMES['indigo-ivory'],
  THEMES['forest-sandal'],
  THEMES['slate-chalk'],
];

export function getTheme(id: ThemeId): ThemePalette {
  return THEMES[id] ?? THEMES['rice-red'];
}
