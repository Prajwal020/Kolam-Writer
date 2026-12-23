import type { AspectPreset, BorderStyle, SymmetryMode, UiLang } from '../core/types';

export interface UiStrings {
  readonly appTitle: string;
  readonly appSubtitle: string;
  readonly howItWorks: string;
  readonly emptyTitle: string;
  readonly emptyText: string;
  readonly play: string;
  readonly pause: string;
  readonly replay: string;
  readonly watchMerge: string;
  readonly stopMerge: string;
  readonly singleTab: string;
  readonly pairTab: string;
  readonly singleLabel: string;
  readonly singlePlaceholder: string;
  readonly firstNameLabel: string;
  readonly secondNameLabel: string;
  readonly pairHelper: string;
  readonly inputHelper: string;
  readonly stripJoiners: string;
  readonly sectionPattern: string;
  readonly symmetryLabel: string;
  readonly symmetryOptions: Readonly<Record<SymmetryMode, string>>;
  readonly oneLineTitle: string;
  readonly oneLineDesc: string;
  readonly oneLineCollisionNote: string;
  readonly colorLoopsTitle: string;
  readonly colorLoopsDesc: string;
  readonly showDotsTitle: string;
  readonly showDotsDesc: string;
  readonly showMirrorsTitle: string;
  readonly showMirrorsDesc: string;
  readonly sectionBorder: string;
  readonly borders: Readonly<Record<BorderStyle, string>>;
  readonly sectionTheme: string;
  readonly sectionFraming: string;
  readonly aspectOptions: Readonly<Record<AspectPreset, string>>;
  readonly occasionLabel: string;
  readonly occasionPlaceholder: string;
  readonly sectionShare: string;
  readonly captionTitle: string;
  readonly captionDesc: string;
  readonly copyLink: string;
  readonly linkCopied: string;
  readonly downloadSvg: string;
  readonly downloadAnimSvg: string;
  readonly downloadPng: string;
  readonly downloadWebm: string;
  readonly swappedMsg: string;
  readonly footerNote: string;
  readonly howTitle: string;
  readonly howDisclaimer: string;
  readonly sandboxHeading: string;
  readonly hoverTipHint: string;
}

const EN: UiStrings = {
  appTitle: 'Kolam Writer',
  appSubtitle: 'Kolam-inspired name art woven into mirror curves',
  howItWorks: 'How it works',
  emptyTitle: 'Begin with a name',
  emptyText:
    'Type a name in English, Kannada, Devanagari, Tamil, or Telugu — or pick a sample below.',
  play: 'Play',
  pause: 'Pause',
  replay: 'Replay',
  watchMerge: 'Watch loops merge',
  stopMerge: 'Exit merge view',
  singleTab: 'Single Name',
  pairTab: 'Two Names (A + B)',
  singleLabel: 'Name (English or Indic script)',
  singlePlaceholder: 'e.g. Kavya, ಕನ್ನಡ, नमस्ते, தமிழ், తెలుగు',
  firstNameLabel: 'First name',
  secondNameLabel: 'Second name',
  pairHelper: 'Commutative pairing: A + B always yields the exact same kolam-inspired name art as B + A.',
  inputHelper:
    'Supports English (A–Z), Kannada, Devanagari, Tamil & Telugu (up to 32 chars, spaces allowed).',
  stripJoiners: 'Remove invisible joiners',
  sectionPattern: 'Pattern & Overlay',
  symmetryLabel: 'Symmetry mode',
  symmetryOptions: {
    d2: '4-fold (D₂)',
    c4: 'Spin (C₄)',
    d4: '8-fold (D₄)',
    none: 'Direct',
  },
  oneLineTitle: 'One-line mode',
  oneLineDesc: 'Flips bridges between loops until 1 closed line remains',
  oneLineCollisionNote:
    'Note: One-line mode can give two different names the same final pattern (352 of 702 1- & 2-letter English names collide). Default mode keeps them distinct.',
  colorLoopsTitle: 'Color each loop',
  colorLoopsDesc: 'Highlights separate loops and one-line merges',
  showDotsTitle: 'Show pulli dots',
  showDotsDesc: 'Display the underlying m×n dot grid',
  showMirrorsTitle: 'Show mirrors & flips',
  showMirrorsDesc: 'Reveal active mirror bars and flipped bridge sites',
  sectionBorder: 'Border',
  borders: {
    none: 'None',
    lotus: 'Lotus',
    peacock: 'Peacock',
    diya: 'Diya',
    mango: 'Mango',
  },
  sectionTheme: 'Colour Theme',
  sectionFraming: 'Keepsake Card & Composition',
  aspectOptions: {
    '1:1': '1:1 Square',
    '4:5': '4:5 Card',
    '9:16': '9:16 Story',
    '16:9': '16:9 Wide',
    a4: 'A4 Print',
    custom: 'Custom',
  },
  occasionLabel: 'Optional occasion line',
  occasionPlaceholder: 'e.g. Happy Diwali 2026 · With Love',
  sectionShare: 'Share & Export',
  captionTitle: 'Include name caption',
  captionDesc: 'Add the name, occasion line, and pattern summary',
  copyLink: 'Copy shareable link',
  linkCopied: 'Shareable link copied!',
  downloadSvg: 'SVG',
  downloadAnimSvg: 'Animated SVG',
  downloadPng: 'PNG',
  downloadWebm: 'WebM Video',
  swappedMsg: 'Swapped — exact same kolam-inspired name art (A + B = B + A)',
  footerNote:
    'Kolam-inspired name art (not a traditional practice) · Distinct from muggu, rangoli & pookalam · Pure client-side TypeScript, Canvas & SVG.',
  howTitle: 'How Kolam Writer Works',
  howDisclaimer:
    'Name Art (letters to mirrors) is this app’s own modern method — kolam-inspired name art, not a traditional practice. It is distinct from Tamil kolam, muggu, rangoli, and Kerala pookalam.',
  sandboxHeading: 'Try it yourself: mini mirror sandbox',
  hoverTipHint: 'Tip: hover or click any curve on the canvas to highlight its closed loop.',
};

const KN: UiStrings = {
  appTitle: 'ಕೋಲಂ ರೈಟರ್',
  appSubtitle: 'ಹೆಸರುಗಳಿಂದ ಕೋಲಂ-ಪ್ರೇರಿತ ಕನ್ನಡಿ ವಕ್ರರೇಖೆಗಳು',
  howItWorks: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
  emptyTitle: 'ಒಂದು ಹೆಸರಿನಿಂದ ಪ್ರಾರಂಭಿಸಿ',
  emptyText:
    'ಇಂಗ್ಲಿಷ್, ಕನ್ನಡ, ದೇವನಾಗರಿ, ತಮಿಳು ಅಥವಾ ತೆಲುಗು ಹೆಸರನ್ನು ನಮೂದಿಸಿ — ಅಥವಾ ಕೆಳಗಿನ ಮಾದರಿಯನ್ನು ಆರಿಸಿ.',
  play: 'ಚಾಲನೆ',
  pause: 'ವಿರಾಮ',
  replay: 'ಮರುಚಾಲನೆ',
  watchMerge: 'ಲೂಪ್ ವಿಲೀನ ನೋಡಿ',
  stopMerge: 'ವಿಲೀನ ವೀಕ್ಷಣೆ ಮುಚ್ಚಿ',
  singleTab: 'ಒಂದು ಹೆಸರು',
  pairTab: 'ಎರಡು ಹೆಸರು (A + B)',
  singleLabel: 'ಹೆಸರು (ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಭಾರತೀಯ ಲಿಪಿ)',
  singlePlaceholder: 'ಉದಾ: ಕನ್ನಡ, Kavya, नमस्ते',
  firstNameLabel: 'ಮೊದಲ ಹೆಸರು',
  secondNameLabel: 'ಎರಡನೇ ಹೆಸರು',
  pairHelper: 'A + B ಮತ್ತು B + A ಯಾವಾಗಲೂ ಒಂದೇ ಕೋಲಂ ವಿನ್ಯಾಸವನ್ನು ನೀಡುತ್ತವೆ.',
  inputHelper:
    'ಇಂಗ್ಲಿಷ್ (A–Z), ಕನ್ನಡ, ದೇವನಾಗರಿ, ತಮಿಳು ಮತ್ತು ತೆಲುಗು ಲಿಪಿಗಳಿಗೆ ಬೆಂಬಲ (ಗರಿಷ್ಠ 32 ಅಕ್ಷರಗಳು).',
  stripJoiners: 'ಅಗೋಚರ ಜಾಯಿನರ್ ತೆಗೆಯಿರಿ',
  sectionPattern: 'ವಿನ್ಯಾಸ ಮತ್ತು ಪದರ',
  symmetryLabel: 'ಸಮಮಿತಿ ವಿಧಾನ',
  symmetryOptions: {
    d2: '4-ಪದರ (D₂)',
    c4: 'ತಿರುಗುವ (C₄)',
    d4: '8-ಪದರ (D₄)',
    none: 'ನೇರ',
  },
  oneLineTitle: 'ಒಂದು-ಗೆರೆ ವಿಧಾನ',
  oneLineDesc: 'ಎಲ್ಲಾ ಲೂಪ್‌ಗಳನ್ನು ಒಂದೇ ಮುಚ್ಚಿದ ಗೆರೆಯಾಗಿ ಸೇರಿಸುತ್ತದೆ',
  oneLineCollisionNote:
    'ಗಮನಿಸಿ: ಒಂದು-ಗೆರೆ ವಿಧಾನದಲ್ಲಿ ಎರಡು ಬೇರೆ ಹೆಸರುಗಳಿಗೆ ಒಂದೇ ಅಂತಿಮ ವಿನ್ಯಾಸ ಬರಬಹುದು (702ರಲ್ಲಿ 352 1- & 2-ಅಕ್ಷರದ ಇಂಗ್ಲಿಷ್ ಹೆಸರುಗಳು ಹೊಂದುತ್ತವೆ).',
  colorLoopsTitle: 'ಪ್ರತಿ ಲೂಪ್‌ಗೆ ಬಣ್ಣ',
  colorLoopsDesc: 'ಬೇರೆಬೇರೆ ಲೂಪ್‌ಗಳನ್ನು ಸುಲಭವಾಗಿ ಗುರುತಿಸಿ',
  showDotsTitle: 'ಪುಲ್ಲಿ ಚುಕ್ಕೆಗಳನ್ನು ತೋರಿಸಿ',
  showDotsDesc: 'm×n ಚುಕ್ಕೆಗಳ ಜಾಲರಿಯನ್ನು ತೋರಿಸಿ',
  showMirrorsTitle: 'ಕನ್ನಡಿ & ತಿರುಗಿಸಿದ ಸ್ಥಳಗಳು',
  showMirrorsDesc: 'ಕನ್ನಡಿ ಗೆರೆಗಳು ಮತ್ತು ಬದಲಿಸಿದ ಸೇತುವೆಗಳನ್ನು ತೋರಿಸಿ',
  sectionBorder: 'ಅಂಚಿನ ವಿನ್ಯಾಸ',
  borders: {
    none: 'ಯಾವುದೂ ಇಲ್ಲ',
    lotus: 'ಕಮಲ',
    peacock: 'ನವಿಲು',
    diya: 'ದೀಪ',
    mango: 'ಮಾವಿನ',
  },
  sectionTheme: 'ಬಣ್ಣದ ಥೀಮ್',
  sectionFraming: 'ಕಾರ್ಡ್ ಮತ್ತು ವಿನ್ಯಾಸ',
  aspectOptions: {
    '1:1': '1:1 ಚೌಕ',
    '4:5': '4:5 ಕಾರ್ಡ್',
    '9:16': '9:16 ಫೋನ್',
    '16:9': '16:9 ಅಗಲ',
    a4: 'A4 ಪ್ರಿಂಟ್',
    custom: 'ಕಸ್ಟಮ್',
  },
  occasionLabel: 'ಸಂದರ್ಭದ ಸಾಲು (ಐಚ್ಛಿಕ)',
  occasionPlaceholder: 'ಉದಾ: ಶುಭಾಶಯಗಳು · ದೀಪಾವಳಿ 2026',
  sectionShare: 'ಹಂಚಿಕೆ & ಡೌನ್‌ಲೋಡ್',
  captionTitle: 'ಹೆಸರು ಶೀರ್ಷಿಕೆ ಸೇರಿಸಿ',
  captionDesc: 'ಹೆಸರು, ಸಂದರ್ಭ ಮತ್ತು ವಿನ್ಯಾಸದ ವಿವರವನ್ನು ತೋರಿಸಿ',
  copyLink: 'ಹಂಚಿಕೆ ಲಿಂಕ್ ನಕಲಿಸಿ',
  linkCopied: 'ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ!',
  downloadSvg: 'SVG',
  downloadAnimSvg: 'ಚಲಿಸುವ SVG',
  downloadPng: 'PNG',
  downloadWebm: 'WebM ವೀಡಿಯೊ',
  swappedMsg: 'ಬದಲಾಯಿಸಲಾಗಿದೆ — ಒಂದೇ ವಿನ್ಯಾಸ (A + B = B + A)',
  footerNote:
    'ಕೋಲಂ-ಪ್ರೇರಿತ ಕನ್ನಡಿ ವಕ್ರರೇಖೆಗಳು · TypeScript, Canvas ಮತ್ತು SVG · ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿಯೂ ಕಾರ್ಯನಿರ್ವಹಿಸುತ್ತದೆ.',
  howTitle: 'ಕೋಲಂ ರೈಟರ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
  howDisclaimer:
    'ಇದು ಈ ಆ್ಯಪ್‌ನ ಸ್ವಂತ ವಿಧಾನವಾದ ಕೋಲಂ-ಪ್ರೇರಿತ ಹೆಸರು ಕಲೆ; ಸಾಂಪ್ರದಾಯಿಕ ಪದ್ಧತಿ ಅಲ್ಲ. ಕೋಲಂ, ಮುಗ್ಗು, ರಂಗೋಲಿ ಮತ್ತು ಪೂಕಳಂ ಬೇರೆಬೇರೆ ಸಂಪ್ರದಾಯಗಳು.',
  sandboxHeading: 'ಸ್ವತಃ ಪ್ರಯತ್ನಿಸಿ: ಮಿನಿ ಕನ್ನಡಿ ಸ್ಯಾಂಡ್‌ಬಾಕ್ಸ್',
  hoverTipHint: 'ಸಲಹೆ: ಕ್ಯಾನ್ವಾಸ್ ಮೇಲಿನ ಯಾವುದೇ ಗೆರೆಯನ್ನು ಮುಟ್ಟಿ ಆ ಲೂಪ್‌ನ್ನು ಹೈಲೈಟ್ ಮಾಡಿ.',
};

export const UI_STRINGS: Readonly<Record<UiLang, UiStrings>> = { en: EN, kn: KN };

export function getUiStrings(lang: UiLang): UiStrings {
  return UI_STRINGS[lang] ?? EN;
}
