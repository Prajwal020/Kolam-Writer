import type { MaterialId, QualityPreset, SurfaceId } from '../../core/types';

export interface SurfaceSpec {
  readonly id: SurfaceId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly isDark: boolean;
  readonly bgInner: string;
  readonly bgOuter: string;
  readonly strokeOverride?: string;
  readonly dotOverride?: string;
  readonly captionOverride?: string;
  readonly captionMutedOverride?: string;
  readonly borderPrimaryOverride?: string;
  readonly borderSecondaryOverride?: string;
  readonly lightingStrength: number;
  readonly recommendedMaterial: MaterialId;
}

export const SURFACES: Readonly<Record<SurfaceId, SurfaceSpec>> = {
  theme: {
    id: 'theme',
    name: 'Theme Floor (Classic)',
    shortName: 'Theme',
    description: 'Clean radial surface matched to the selected colour theme.',
    isDark: true,
    bgInner: '#7e2820',
    bgOuter: '#6c2019',
    lightingStrength: 0,
    recommendedMaterial: 'vector',
  },
  'red-oxide': {
    id: 'red-oxide',
    name: 'Red Oxide Floor',
    shortName: 'Red Oxide',
    description: 'Hand-trowelled South Indian lime-oxide floor with soft sheen.',
    isDark: true,
    bgInner: '#7d261e',
    bgOuter: '#5d1914',
    strokeOverride: '#faf2e1',
    dotOverride: '#f3ca7c',
    captionOverride: '#faf2e1',
    captionMutedOverride: 'rgba(250, 242, 225, 0.72)',
    borderPrimaryOverride: '#f5e8cf',
    borderSecondaryOverride: '#dfb06c',
    lightingStrength: 0.22,
    recommendedMaterial: 'rice-flour',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Terracotta Clay',
    shortName: 'Terracotta',
    description: 'Warm kiln-fired earthenware with porous clay mottling.',
    isDark: true,
    bgInner: '#9e4c32',
    bgOuter: '#7a3520',
    strokeOverride: '#fbf4e6',
    dotOverride: '#f4d28b',
    captionOverride: '#fbf4e6',
    captionMutedOverride: 'rgba(251, 244, 230, 0.74)',
    borderPrimaryOverride: '#f6ead2',
    borderSecondaryOverride: '#e6be79',
    lightingStrength: 0.24,
    recommendedMaterial: 'rice-flour',
  },
  'temple-stone': {
    id: 'temple-stone',
    name: 'Temple Courtyard Stone',
    shortName: 'Stone',
    description: 'Weathered grey granite slab with subtle chisel speckles.',
    isDark: true,
    bgInner: '#56595b',
    bgOuter: '#393d40',
    strokeOverride: '#f6f1e6',
    dotOverride: '#e5be73',
    captionOverride: '#f6f1e6',
    captionMutedOverride: 'rgba(246, 241, 230, 0.7)',
    borderPrimaryOverride: '#ede6d8',
    borderSecondaryOverride: '#d8b46d',
    lightingStrength: 0.26,
    recommendedMaterial: 'chalk',
  },
  'dark-granite': {
    id: 'dark-granite',
    name: 'Dark Polished Granite',
    shortName: 'Granite',
    description: 'Deep charcoal stone accented with fine crystalline mica flecks.',
    isDark: true,
    bgInner: '#24272c',
    bgOuter: '#121519',
    strokeOverride: '#f5ebd6',
    dotOverride: '#e6bd68',
    captionOverride: '#f5ebd6',
    captionMutedOverride: 'rgba(245, 235, 214, 0.68)',
    borderPrimaryOverride: '#efe2c3',
    borderSecondaryOverride: '#d8ae58',
    lightingStrength: 0.28,
    recommendedMaterial: 'gold-foil',
  },
  'chalkboard-slate': {
    id: 'chalkboard-slate',
    name: 'Chalkboard Slate',
    shortName: 'Slate',
    description: 'Matte slate surface with faint dusty horizontal wipe streaks.',
    isDark: true,
    bgInner: '#29343c',
    bgOuter: '#182026',
    strokeOverride: '#f1eee6',
    dotOverride: '#9cc2d9',
    captionOverride: '#f1eee6',
    captionMutedOverride: 'rgba(241, 238, 230, 0.68)',
    borderPrimaryOverride: '#e3eaee',
    borderSecondaryOverride: '#8eb1c7',
    lightingStrength: 0.18,
    recommendedMaterial: 'chalk',
  },
  'handmade-paper': {
    id: 'handmade-paper',
    name: 'Handmade Cotton Paper',
    shortName: 'Paper',
    description: 'Warm archival cotton-rag sheet with delicate cellulose fibres.',
    isDark: false,
    bgInner: '#f7efe0',
    bgOuter: '#e8d9be',
    strokeOverride: '#331d19',
    dotOverride: '#9f4e2a',
    captionOverride: '#2e1814',
    captionMutedOverride: 'rgba(46, 24, 20, 0.68)',
    borderPrimaryOverride: '#6e281d',
    borderSecondaryOverride: '#b7742c',
    lightingStrength: 0.14,
    recommendedMaterial: 'ink-paper',
  },
  sandstone: {
    id: 'sandstone',
    name: 'Warm Sandstone',
    shortName: 'Sandstone',
    description: 'Layered ochre sedimentary stone ripples with fine pitting.',
    isDark: false,
    bgInner: '#e4cca4',
    bgOuter: '#caa879',
    strokeOverride: '#4d1f18',
    dotOverride: '#8f391b',
    captionOverride: '#3b1712',
    captionMutedOverride: 'rgba(59, 23, 18, 0.72)',
    borderPrimaryOverride: '#5a241b',
    borderSecondaryOverride: '#a15a1c',
    lightingStrength: 0.2,
    recommendedMaterial: 'turmeric-kumkum',
  },
  'warm-wood': {
    id: 'warm-wood',
    name: 'Warm Teak Wood',
    shortName: 'Wood',
    description: 'Subtle organic wood grain rings and fine sandalwood pores.',
    isDark: true,
    bgInner: '#6b422a',
    bgOuter: '#492b1a',
    strokeOverride: '#f8eedc',
    dotOverride: '#efc173',
    captionOverride: '#f8eedc',
    captionMutedOverride: 'rgba(248, 238, 220, 0.74)',
    borderPrimaryOverride: '#f3e3c6',
    borderSecondaryOverride: '#e0b36b',
    lightingStrength: 0.24,
    recommendedMaterial: 'gold-foil',
  },
  'indigo-textile': {
    id: 'indigo-textile',
    name: 'Indigo Dyed Textile',
    shortName: 'Textile',
    description: 'Hand-loomed warp-and-weft cotton weave in deep natural indigo.',
    isDark: true,
    bgInner: '#1f3258',
    bgOuter: '#121f3b',
    strokeOverride: '#f6eedb',
    dotOverride: '#e5be6d',
    captionOverride: '#f6eedb',
    captionMutedOverride: 'rgba(246, 238, 219, 0.7)',
    borderPrimaryOverride: '#efe3c6',
    borderSecondaryOverride: '#d9b45f',
    lightingStrength: 0.16,
    recommendedMaterial: 'rice-flour',
  },
};

export const SURFACE_LIST: readonly SurfaceSpec[] = [
  SURFACES.theme,
  SURFACES['red-oxide'],
  SURFACES.terracotta,
  SURFACES['temple-stone'],
  SURFACES['dark-granite'],
  SURFACES['chalkboard-slate'],
  SURFACES['handmade-paper'],
  SURFACES.sandstone,
  SURFACES['warm-wood'],
  SURFACES['indigo-textile'],
];

export function getSurface(id: SurfaceId | undefined): SurfaceSpec {
  return (id && SURFACES[id]) || SURFACES.theme;
}

export function qualityTextureScale(quality: QualityPreset): number {
  switch (quality) {
    case 'low':
      return 0.5;
    case 'balanced':
      return 0.75;
    case 'high':
      return 1;
    case 'export':
      return 1;
  }
}

export function qualityParticleMultiplier(quality: QualityPreset): number {
  switch (quality) {
    case 'low':
      return 0.35;
    case 'balanced':
      return 0.8;
    case 'high':
      return 1.25;
    case 'export':
      return 1.75;
  }
}
