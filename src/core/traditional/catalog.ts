export interface MotifSpec {
  readonly id: string;
  readonly name: string;
  readonly category: 'Geometric' | 'Floral' | 'Border';
  readonly attribution: string;
  readonly viewBox: string;
  readonly svgBody: string;
}

export const MOTIF_LIBRARY: readonly MotifSpec[] = [
  {
    id: 'geometric-loop',
    name: 'Closed Twist Loop',
    category: 'Geometric',
    attribution: 'Parametric cubic Bézier ornament (algorithmic motif).',
    viewBox: '0 0 100 100',
    svgBody:
      '<path d="M50 14 C86 14 86 50 50 50 C14 50 14 86 50 86 C86 86 86 50 50 50 C14 50 14 14 50 14 Z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="32" r="4" fill="#dfb06c"/><circle cx="50" cy="68" r="4" fill="#dfb06c"/>',
  },
  {
    id: 'lotus-inspired',
    name: 'Lotus-Inspired Rosette',
    category: 'Floral',
    attribution: 'Ornamental radial Bézier petal geometry (not a sacred diagram).',
    viewBox: '0 0 100 100',
    svgBody:
      Array.from({ length: 8 }, (_, i) => {
        const deg = i * 45;
        return `<path d="M50 50 Q38 28 50 12 Q62 28 50 50 Z" transform="rotate(${deg} 50 50)" fill="rgba(223,176,108,0.22)" stroke="currentColor" stroke-width="2.5"/>`;
      }).join('') + '<circle cx="50" cy="50" r="9" fill="#dfb06c"/>',
  },
  {
    id: 'diya-ornament',
    name: 'Diya-Inspired Lamp',
    category: 'Border',
    attribution: 'Original vector corner ornament from Kolam Writer borders.',
    viewBox: '0 0 100 100',
    svgBody:
      '<path d="M22 60 Q50 88 78 60 Q50 66 22 60 Z" fill="rgba(223,176,108,0.3)" stroke="currentColor" stroke-width="3"/>' +
      '<path d="M50 20 Q64 42 50 56 Q36 42 50 20 Z" fill="#f4c97a" stroke="currentColor" stroke-width="2.5"/>',
  },
  {
    id: 'mango-paisley',
    name: 'Mango / Paisley Corner',
    category: 'Border',
    attribution: 'Original ornamental paisley curve adapted for border framing.',
    viewBox: '0 0 100 100',
    svgBody:
      '<path d="M46 18 C78 16 86 58 58 80 C34 94 18 72 28 50 C34 36 48 36 46 18 Z" fill="rgba(223,176,108,0.22)" stroke="currentColor" stroke-width="3.2"/>' +
      '<circle cx="48" cy="60" r="6" fill="#dfb06c"/>',
  },
  {
    id: 'floral-star',
    name: 'Eight-Point Floral Star',
    category: 'Geometric',
    attribution: 'Interlocking rotated square ornament (algorithmic geometry).',
    viewBox: '0 0 100 100',
    svgBody:
      '<rect x="24" y="24" width="52" height="52" fill="none" stroke="currentColor" stroke-width="3.5"/>' +
      '<rect x="24" y="24" width="52" height="52" transform="rotate(45 50 50)" fill="rgba(223,176,108,0.18)" stroke="#dfb06c" stroke-width="3.5"/>',
  },
];

export interface RegionalTradition {
  readonly id: 'tamil-sikku' | 'diamond-idu-pulli' | 'andhra-muggu' | 'karnataka-rangoli' | 'kerala-pookalam';
  readonly name: string;
  readonly shortLabel: string;
  readonly region: string;
  readonly summary: string;
  readonly constructionNote: string;
  readonly authenticityLabel: string;
  readonly citations: readonly string[];
}

export const REGIONAL_TRADITIONS: readonly RegionalTradition[] = [
  {
    id: 'tamil-sikku',
    name: 'Pulli & Sikku (Kambi) Kolam',
    shortLabel: 'Tamil: Sikku Kolam',
    region: 'Tamil Nadu',
    summary:
      'Ephemeral morning threshold drawings laid around dot matrices (pulli) using rice flour or chalk powder, widely studied in ethnomathematics and formal language theory.',
    constructionNote:
      'Continuous closed curves weave around straight (ner pulli) dots without touching them. This app offers a mirror-curve algorithmic interpretation inspired by that principle.',
    authenticityLabel: 'Algorithmic interpretation of documented tradition',
    citations: [
      'Siromoney, G., Siromoney, R., & Krithivasan, K. (1974). Array grammars and kolam. Computer Graphics and Image Processing, 3(1), 63–82.',
      'Ascher, M. (2002). The Kolam Tradition. American Scientist, 90(1), 56–63.',
      'Nagarajan, V. (2018/2019). Feeding a Thousand Souls: Women, Ritual, and Ecology in India. Oxford University Press.',
    ],
  },
  {
    id: 'diamond-idu-pulli',
    name: 'Idu / Sandhi Pulli Diamond Grid',
    shortLabel: 'Tamil: Idu Diamond',
    region: 'Tamil Nadu',
    summary:
      'Staggered dot grids where alternate rows sit in the gaps (sandhi) between neighboring rows, expanding and tapering symmetrically (e.g., 1–3–5–3–1).',
    constructionNote:
      'Modeled with its own staggered diamond enclosure geometry — never forced through the rectangular gcd(m, n) mirror-curve rule.',
    authenticityLabel: 'Algorithmic interpretation of staggered dot-grid geometry',
    citations: [
      'Ascher, M. (2002). The Kolam Tradition. American Scientist, 90(1), 56–63.',
      'Nagarajan, V. (2018/2019). Feeding a Thousand Souls. Oxford University Press.',
    ],
  },
  {
    id: 'andhra-muggu',
    name: 'Chukkala Muggu',
    shortLabel: 'Andhra: Muggu',
    region: 'Andhra Pradesh & Telangana',
    summary:
      'Morning threshold floor art drawn with limestone powder (muggupudi) or rice flour, spanning dot-grid designs (chukkala muggulu) and festival geometric forms.',
    constructionNote:
      'Represented here via dot-to-dot polygonal star chords rather than mirror curves, keeping geometric families distinct.',
    authenticityLabel: 'Simplified geometric interpretation — not an exhaustive muggu catalog',
    citations: [
      'Regional documentation of chukkala muggulu traditions (no direct practitioner consultation claimed).',
    ],
  },
  {
    id: 'karnataka-rangoli',
    name: 'Doorway Rangoli',
    shortLabel: 'Karnataka: Rangoli',
    region: 'Karnataka',
    summary:
      'Threshold designs blending dotted frameworks, geometric stars, and floral radial motifs, commonly drawn daily and expanded for festivals such as Ugadi and Deepavali.',
    constructionNote:
      'Rendered with a dedicated polar petal geometry rather than re-labeling rectangular mirror curves.',
    authenticityLabel: 'Contemporary algorithmic interpretation',
    citations: [
      'General South Indian regional floor-art documentation (no direct practitioner consultation claimed).',
    ],
  },
  {
    id: 'kerala-pookalam',
    name: 'Pookalam (Floral Carpet)',
    shortLabel: 'Kerala: Pookalam',
    region: 'Kerala',
    summary:
      'A distinct harvest-season tradition associated with Onam, arranged using layered fresh flower petals and leaves in concentric circles rather than drawn powder lines.',
    constructionNote:
      'Modeled separately as nested scalloped botanical rings — explicitly not a pulli/mirror-curve kolam.',
    authenticityLabel: 'Visual algorithmic interpretation of concentric floral arrangement',
    citations: [
      'Documented Onam floral carpet tradition (no direct practitioner consultation claimed).',
    ],
  },
];

export interface KnowledgeArticle {
  readonly title: string;
  readonly body: string;
  readonly citations: string;
}

export const KNOWLEDGE_LIBRARY: readonly KnowledgeArticle[] = [
  {
    title: 'What kolam is & everyday context',
    body: 'Kolam refers to ephemeral threshold art drawn largely by women in Tamil Nadu (and related practices across South India) at dawn, traditionally with coarse rice flour that can also feed small creatures such as ants and birds.',
    citations: 'Nagarajan, V. (2018/2019), Oxford University Press.',
  },
  {
    title: 'Traditional materials vs digital rendering',
    body: 'Historically practiced with dry or wet rice flour, limestone powder, natural turmeric/vermilion pigments, or fresh petals (pookalam). Digital textures in Kolam Writer are procedural simulations meant for visual appreciation and study.',
    citations: 'Nagarajan (2018/2019); regional documentation.',
  },
  {
    title: 'Why researchers study kolam in computer science',
    body: 'Formal grammar researchers showed that dot-based kolam families can be generated recursively like 2D picture languages, while ethnomathematicians modeled looping designs using mirror curves and symmetry groups.',
    citations: 'Siromoney et al. (1974), CGIP 3(1); Gerdes (1997), Computers & Graphics 21(3); Gerdes (2000), MAA.',
  },
  {
    title: 'Research scope & honest limitations',
    body: 'No direct interviews or field consultations with traditional practitioners were conducted for this project. All name-encoded patterns are modern kolam-inspired mirror curves, and every regional generator is labeled as an algorithmic interpretation rather than culturally authenticated ritual art.',
    citations: 'Kolam Writer methodology statement.',
  },
];

export interface CollectionPreset {
  readonly id: string;
  readonly title: string;
  readonly context: string;
  readonly label: 'Contemporary inspired composition';
  readonly hash: string;
}

export const INSPIRATION_COLLECTIONS: readonly CollectionPreset[] = [
  {
    id: 'morning-doorway',
    title: 'Everyday Doorway Minimal',
    context: 'Rice flour on red oxide floor · calm D₂ symmetry',
    label: 'Contemporary inspired composition',
    hash: '#n=KAVYA&mat=rice-flour&surf=red-oxide&br=lotus',
  },
  {
    id: 'festive-lamps',
    title: 'Festive Evening Composition',
    context: 'Gold foil on dark granite with diya corners (4:5)',
    label: 'Contemporary inspired composition',
    hash: '#n=RAM&b=SITA&pair=1&sm=d4&mat=gold-foil&surf=dark-granite&br=diya&ar=4:5',
  },
  {
    id: 'archival-ink',
    title: 'Archival Cotton-Paper Print',
    context: 'Ink on handmade paper · A4 print layout',
    label: 'Contemporary inspired composition',
    hash: '#n=ಕನ್ನಡ&sm=d2&mat=ink-paper&surf=handmade-paper&br=peacock&ar=a4',
  },
  {
    id: 'minimal-chalk',
    title: 'Minimal Slate Study',
    context: 'Chalk on slate · clean borderless geometry',
    label: 'Contemporary inspired composition',
    hash: '#n=ADA&sm=d4&mat=chalk&surf=chalkboard-slate&br=none',
  },
];
