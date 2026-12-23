import type { AnimationStyle, MaterialId } from '../../core/types';

export interface MaterialSpec {
  readonly id: MaterialId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly svgFidelity: 'exact' | 'simplified';
  readonly recommendedAnimation: AnimationStyle;
}

export const MATERIALS: Readonly<Record<MaterialId, MaterialSpec>> = {
  vector: {
    id: 'vector',
    name: 'Clean Vector',
    shortName: 'Vector',
    description: 'Crisp uniform geometric line — matches SVG export identically.',
    svgFidelity: 'exact',
    recommendedAnimation: 'geometric',
  },
  'rice-flour': {
    id: 'rice-flour',
    name: 'Rice Flour Powder',
    shortName: 'Rice Flour',
    description: 'Fine ground powder grains, soft floor contact, subtle bend accumulation.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'powder',
  },
  chalk: {
    id: 'chalk',
    name: 'Hand Chalk',
    shortName: 'Chalk',
    description: 'Granular matte strokes with worn edges and uneven surface adhesion.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'chalk',
  },
  'turmeric-kumkum': {
    id: 'turmeric-kumkum',
    name: 'Turmeric & Kumkum',
    shortName: 'Kumkum',
    description: 'Warm layered festive crimson & turmeric powder speckles.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'powder',
  },
  'sand-rangoli': {
    id: 'sand-rangoli',
    name: 'Coloured Rangoli Sand',
    shortName: 'Sand',
    description: 'Coarse tactile mineral grains layered cleanly along the geometric path.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'powder',
  },
  'gold-foil': {
    id: 'gold-foil',
    name: 'Embossed Gold Foil',
    shortName: 'Gold Foil',
    description: 'Metallic highlights, recessed bevel shadow, and subtle leaf sheen.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'golden-reveal',
  },
  'ink-paper': {
    id: 'ink-paper',
    name: 'Ink & Nib',
    shortName: 'Ink',
    description: 'Hand-inked line with delicate capillary bleed and feathered edge.',
    svgFidelity: 'simplified',
    recommendedAnimation: 'ink',
  },
};

export const MATERIAL_LIST: readonly MaterialSpec[] = [
  MATERIALS.vector,
  MATERIALS['rice-flour'],
  MATERIALS.chalk,
  MATERIALS['turmeric-kumkum'],
  MATERIALS['sand-rangoli'],
  MATERIALS['gold-foil'],
  MATERIALS['ink-paper'],
];

export interface AnimationStyleSpec {
  readonly id: AnimationStyle;
  readonly name: string;
  readonly shortName: string;
}

export const ANIMATION_STYLES: readonly AnimationStyleSpec[] = [
  { id: 'geometric', name: 'Precise geometric', shortName: 'Geometric' },
  { id: 'powder', name: 'Slow powder stream', shortName: 'Powder' },
  { id: 'chalk', name: 'Chalk tracing', shortName: 'Chalk' },
  { id: 'ink', name: 'Flowing ink nib', shortName: 'Ink' },
  { id: 'golden-reveal', name: 'Soft golden reveal', shortName: 'Gold' },
];

export function getMaterial(id: MaterialId | undefined): MaterialSpec {
  return (id && MATERIALS[id]) || MATERIALS.vector;
}
