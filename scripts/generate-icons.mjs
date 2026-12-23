import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const BG = [0x6c, 0x20, 0x19, 255]; // #6c2019 kaavi red floor
const BG_INNER = [0x7e, 0x28, 0x20, 255]; // subtle warm center glow
const CHALK = [0xfa, 0xf3, 0xe4]; // #faf3e4 rice flour
const GOLD = [0xf4, 0xc9, 0x7a]; // #f4c97a pulli dots

// Standard CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp01((pax * bax + pay * bay) / (bax * bax + bay * bay));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blend(dst, rgb, alpha) {
  const a = clamp01(alpha);
  const inv = 1 - a;
  dst[0] = dst[0] * inv + rgb[0] * a;
  dst[1] = dst[1] * inv + rgb[1] * a;
  dst[2] = dst[2] * inv + rgb[2] * a;
}

function renderIcon(size, { rounded, motifScale }) {
  const buf = Buffer.alloc(size * size * 4);
  const aa = 1.15 / size; // normalized anti-alias feather in [-1, 1] space
  const invS = 1 / motifScale;

  const sample = (nx, ny) => {
    // Full-bleed background with subtle warm radial glow
    const distCenter = Math.hypot(nx, ny);
    const glow = clamp01(1 - distCenter / 0.92);
    const col = [
      BG[0] + (BG_INNER[0] - BG[0]) * glow,
      BG[1] + (BG_INNER[1] - BG[1]) * glow,
      BG[2] + (BG_INNER[2] - BG[2]) * glow,
    ];
    let outAlpha = 1;

    if (rounded) {
      const boxD = sdRoundedBox(nx, ny, 1, 1, 0.44);
      outAlpha = 1 - smoothstep(-aa, aa, boxD);
      if (outAlpha <= 0) return [0, 0, 0, 0];
    }

    // Transform into motif coordinates (matching favicon.svg proportions in [-1, 1])
    const mx = nx * invS;
    const my = ny * invS;
    const maa = aa * invS;

    // Soft outer circle (r = 0.6875, stroke = 0.0625, opacity 0.45)
    const outerRingD = Math.abs(Math.hypot(mx, my) - 0.6875) - 0.031;
    blend(col, CHALK, (1 - smoothstep(-maa, maa, outerRingD)) * 0.45);

    // Primary diamond (vertices at ±0.5625, stroke = 0.1125)
    const d1 = sdSegment(mx, my, 0, -0.5625, 0.5625, 0);
    const d2 = sdSegment(mx, my, 0.5625, 0, 0, 0.5625);
    const d3 = sdSegment(mx, my, 0, 0.5625, -0.5625, 0);
    const d4 = sdSegment(mx, my, -0.5625, 0, 0, -0.5625);
    const diamondD = Math.min(d1, d2, d3, d4) - 0.056;
    blend(col, CHALK, 1 - smoothstep(-maa, maa, diamondD));

    // Inner loop circle (r = 0.3125, stroke = 0.1)
    const innerRingD = Math.abs(Math.hypot(mx, my) - 0.3125) - 0.05;
    blend(col, CHALK, 1 - smoothstep(-maa, maa, innerRingD));

    // Subtle kolam-inspired pulli dots (center + 4 diamond vertices)
    const centerDot = Math.hypot(mx, my) - 0.106;
    blend(col, GOLD, 1 - smoothstep(-maa, maa, centerDot));

    const vDots = [
      [0, -0.5625],
      [0.5625, 0],
      [0, 0.5625],
      [-0.5625, 0],
    ];
    for (const [vx, vy] of vDots) {
      const vd = Math.hypot(mx - vx, my - vy) - 0.072;
      blend(col, GOLD, 1 - smoothstep(-maa, maa, vd));
    }

    return [col[0], col[1], col[2], outAlpha * 255];
  };

  // 2×2 supersampling per pixel for silky smooth diagonal edges
  const offsets = [
    [-0.25, -0.25],
    [0.25, -0.25],
    [-0.25, 0.25],
    [0.25, 0.25],
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (const [ox, oy] of offsets) {
        const nx = ((x + 0.5 + ox) / size) * 2 - 1;
        const ny = ((y + 0.5 + oy) / size) * 2 - 1;
        const s = sample(nx, ny);
        const sa = s[3] / 255;
        r += s[0] * sa;
        g += s[1] * sa;
        b += s[2] * sa;
        a += s[3];
      }
      const avgA = a / 4;
      const idx = (y * size + x) * 4;
      if (avgA > 0) {
        const norm = avgA / 255;
        buf[idx] = Math.round(clamp01(r / (4 * norm) / 255) * 255);
        buf[idx + 1] = Math.round(clamp01(g / (4 * norm) / 255) * 255);
        buf[idx + 2] = Math.round(clamp01(b / (4 * norm) / 255) * 255);
        buf[idx + 3] = Math.round(avgA);
      }
    }
  }

  return encodePng(size, size, buf);
}

const outDir = join(process.cwd(), 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const specs = [
  { file: 'icon-192.png', size: 192, rounded: true, motifScale: 0.96 },
  { file: 'icon-512.png', size: 512, rounded: true, motifScale: 0.96 },
  { file: 'icon-maskable-512.png', size: 512, rounded: false, motifScale: 0.68 },
  { file: 'apple-touch-icon.png', size: 180, rounded: false, motifScale: 0.9 },
];

for (const spec of specs) {
  const png = renderIcon(spec.size, spec);
  writeFileSync(join(outDir, spec.file), png);
  console.log(`Generated public/icons/${spec.file} (${png.length} bytes)`);
}
