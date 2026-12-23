import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateCombinedKolam, generateKolam } from '../src/core/generate.ts';
import { renderPatternSvg } from '../src/render/svg.ts';

const outDir = join(process.cwd(), 'showcase');
mkdirSync(outDir, { recursive: true });

const items = [
  {
    file: 'kavya-peacock.svg',
    result: generateKolam('KAVYA', { symmetryMode: 'd2', oneLine: true }),
    settings: {
      border: 'peacock' as const,
      theme: 'rice-red' as const,
      aspect: '1:1' as const,
      occasion: '',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: true,
    },
  },
  {
    file: 'kannada-lotus.svg',
    result: generateKolam('ಕನ್ನಡ', { symmetryMode: 'd2', oneLine: false }),
    settings: {
      border: 'lotus' as const,
      theme: 'indigo-ivory' as const,
      aspect: '1:1' as const,
      occasion: '',
      colorLoops: true,
      showDots: true,
      showMirrors: true,
      showCaption: true,
    },
  },
  {
    file: 'diwali-diya-card.svg',
    result: generateCombinedKolam('RAM', 'SITA', { symmetryMode: 'd4', oneLine: false }),
    settings: {
      border: 'diya' as const,
      theme: 'turmeric-kumkum' as const,
      aspect: '4:5' as const,
      occasion: 'Happy Diwali · A + B = B + A',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: true,
    },
  },
  {
    file: 'indic-mango-mandala.svg',
    result: generateKolam('தமிழ்', { symmetryMode: 'd4', oneLine: false }),
    settings: {
      border: 'mango' as const,
      theme: 'forest-sandal' as const,
      aspect: '1:1' as const,
      occasion: '',
      colorLoops: false,
      showDots: true,
      showMirrors: false,
      showCaption: true,
    },
  },
];

for (const item of items) {
  if (!item.result.ok) {
    throw new Error(`Failed to generate ${item.file}: ${item.result.error}`);
  }
  writeFileSync(join(outDir, item.file), renderPatternSvg(item.result.pattern, item.settings), 'utf8');
  console.log(`Wrote showcase/${item.file}`);
}
