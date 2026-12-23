# Kolam Writer

Turn English, Kannada, Devanagari, Tamil, or Telugu names into deterministic, **kolam-inspired** geometric drawings using diagonal mirror curves. Built with pure TypeScript, HTML5 Canvas for smooth stroke-by-stroke animation, shared vector geometry for static/animated **SVG**, **PNG**, and **WebM video** export, and Vitest for verification — completely client-side, offline-ready, and with zero backend.

**Live Demo:** [https://prajwal020.github.io/Kolam-Writer/](https://prajwal020.github.io/Kolam-Writer/)

> **Cultural note:** Every drawing produced by Kolam Writer is a **kolam-inspired** algorithmic mirror curve. It draws visual inspiration from South Indian dot-and-loop floor art (*pulli* / *sikku* kolam), without claiming to follow every traditional rule or regional convention.

---

## Gallery

| `KAVYA` · One-line · Peacock · Rice/Red | `ಕನ್ನಡ` · Multi-loop + Mirrors · Lotus | `RAM + SITA` · `D₄` Mandala · Diya Card (4:5) | `தமிழ்` · `D₄` Mandala · Mango |
| :---: | :---: | :---: | :---: |
| ![KAVYA kolam-inspired mirror curve with peacock border](./showcase/kavya-peacock.svg) | ![Kannada kolam-inspired mirror curve with lotus border and colored loops](./showcase/kannada-lotus.svg) | ![RAM and SITA 4:5 Diwali greeting card with diya border](./showcase/diwali-diya-card.svg) | ![Tamil 8-fold mandala kolam-inspired mirror curve with mango border](./showcase/indic-mango-mandala.svg) |

---

## Why Kolam Writer? (Use Cases)

- **Personalized Keepsakes & Invitations** — Frame any name or pair two names (`A + B = B + A`) in `1:1` square, `4:5` portrait greeting card, or `16:9` wallpaper ratios with an optional occasion line (e.g., *"Happy Diwali 2026"*, *"ಶುಭಾಶಯಗಳು"*).
- **Digital Greeting Sharing** — Share compact `#hash` links storing names, script/UI language, symmetry, border, theme, framing, and occasion — recipients watch the pattern draw itself with no server or account.
- **Animated Social Clips & Vector Art** — Download self-drawing **Animated SVGs** (pure CSS `@keyframes`, respecting reduced motion), **WebM videos** recorded from Canvas, crisp **1600×1600 / 1440×1800 / 1920×1080 PNGs**, or clean standalone **SVGs** for pen plotters, vinyl/Cricut cutters, laser engraving, and embroidery templates.
- **Math & CS Education** — Demonstrate prefix-free binary encoding, Unicode NFC normalization across Indic blocks, group symmetry (`D₂`, `C₄`, `D₄`), graph cycles, and the billiard/mirror-curve theorem (`gcd(m, n)` loops with zero internal mirrors) via the clickable sandbox and one-line merge visualizer.
- **Offline Workshops & Multilingual Demos** — Installable as a lightweight **PWA**, with an instant **EN | ಕನ್ನಡ** UI toggle.

---

## Features

| Feature | Details |
| --- | --- |
| **5 Scripts** | English `A–Z` (5 bits/char, space = `26`), plus **Kannada** (`U+0C80`), **Devanagari** (`U+0900`), **Tamil** (`U+0B80`), and **Telugu** (`U+0C00`) — all NFC-normalised 128-slot blocks encoded as 7 bits per code point offset (space = `127`). Helpful guidance & one-click removal for invisible `ZWNJ`/`ZWJ` joiners. |
| **Prefix-Free & Collision-Free** | Script/mode tags and lengths anchor from the innermost tail slot inward (`00`, `01`, `10`, `1100`, `1101`, `1110`, `1111`), while payload bits wrap concentrically from the outer ring inward. Backward-compatible with v1 English/Kannada URLs and encodings. |
| **4 Symmetry Modes** | **4-fold reflection (`D₂`, default)**, **4-fold rotational spin (`C₄`)**, **8-fold mandala (`D₄`)**, and **Direct** (1 bit per mirror site). |
| **One-Line Mode & Merge Player** | Merges distinct loops using Union-Find acyclic bridge-group checks (4-fold orbits → center-axis sites → 2-fold pairs → single bridges). Click **"Watch loops merge"** to animate every flip step live (`10 loops → 6 → 2 → 1`). |
| **Two Names Combined (`A + B = B + A`)** | Canonical `(script, code-point)` sorting yields identical output regardless of input order across any pair of supported scripts. |
| **Interactive Canvas** | High-DPI **de Casteljau** cubic Bézier stroke animation, glowing tracing nib, Play/Pause, Replay, scrub slider, speed (`0.5×–4×`), **hover/click to highlight & pin any loop**, and `prefers-reduced-motion` support. |
| **5 Festive Borders** | Shared vector primitives for **None**, **Lotus**, **Peacock**, **Diya** (corner clay lamps + marigold festoon), and **Mango** (paisley/*maanga* vine) adapting smoothly to `1:1`, `4:5`, and `16:9`. |
| **5 Colour Themes** | **Rice Flour on Red Floor** (default), **Turmeric & Kumkum**, **Indigo & Ivory**, **Forest & Sandalwood**, and **Chalk on Slate** — harmonized across floor, border, UI surfaces, and per-loop palettes. |
| **Card Framing & Exports** | `1:1`, `4:5`, and `16:9` aspect presets + optional occasion line. Export **SVG**, **Animated SVG**, high-res **PNG**, or **WebM video** (when supported by the browser). |
| **EN / ಕನ್ನಡ UI & PWA** | Toggle between English and Kannada interface strings (`ಕೋಲಂ ರೈಟರ್`). Includes Web App Manifest and production Service Worker for offline caching. |
| **Interactive "How It Works"** | Live bit breakdown of your current name + clickable mini mirror-curve sandbox (`2×3`, `3×3`, `4×4`, `4×6`) demonstrating `gcd(m, n)` live. |

---

## How It Works

```mermaid
flowchart LR
    A["Input name(s)<br/>5 scripts"] --> B["Normalise &amp; validate<br/>(NFC + whitespace)"]
    B --> C["Prefix-free encoder<br/>Header + Payload bits"]
    C --> D["Smallest n×n grid<br/>D₂ / C₄ / D₄ / Direct"]
    D --> E["Diagonal loop tracer<br/>(gcd(m,n) when empty)"]
    E --> F{"One-line mode?"}
    F -- Yes --> G["Symmetry-preserving flips<br/>until 1 loop remains"]
    F -- No --> H["C¹ cubic Béziers"]
    G --> H
    H --> I["Shared LayoutPlan<br/>&amp; 5 Vector Borders"]
    I --> J["Canvas animation,<br/>hover &amp; WebM video"]
    I --> K["Static / Animated SVG<br/>&amp; High-res PNG"]
```

### Bit Encoding (Backward-Compatible with v1)

| Mode / Script | Header Tag | Payload |
| --- | --- | --- |
| **English** (`A–Z`) | `00` + `len-1` (5 bits) | 5 bits/char (`A=0..Z=25`, space=`26`) |
| **Kannada** (`U+0C80..0CFE`) | `01` + `len-1` (5 bits) | 7 bits/cp (`cp - 0x0C80`, space=`127`) |
| **Compact Pair** (EN/KN) | `10` + `sA(1)` + `lenA-1(5)` + `sB(1)` + `lenB-1(5)` | `payloadA + payloadB` |
| **Devanagari** (`U+0900..097E`) | `1100` + `len-1` (5 bits) | 7 bits/cp (`cp - 0x0900`, space=`127`) |
| **Tamil** (`U+0B80..0BFE`) | `1101` + `len-1` (5 bits) | 7 bits/cp (`cp - 0x0B80`, space=`127`) |
| **Telugu** (`U+0C00..0C7E`) | `1110` + `len-1` (5 bits) | 7 bits/cp (`cp - 0x0C00`, space=`127`) |
| **Extended Pair** (any 2 of 5) | `1111` + `sA(3)` + `lenA-1(5)` + `sB(3)` + `lenB-1(5)` | `payloadA + payloadB` |

Payload bits fill concentric orbits **from the outer ring inward** (`0, 1, ...`), while header bits anchor **reversed from the innermost slot inward** (`capacity - 1, capacity - 2, ...`). Because tags are prefix-free from the tail inward, variable header lengths (7, 9, 14, or 20 bits) can never collide even when they share the exact same `n × n` grid.

### Worked Example — `"ADA"` (22 bits → 7×7 grid)
- `00` (English) · `00010` (length 3, stored as 2) · `00000` (A) · `00011` (D) · `00000` (A)

### Worked Example — `"ಕನ್ನಡ"` (42 bits → 10×10 grid)
- `01` (Kannada) · `00100` (length 5, stored as 4) · `0010101` (`ಕ`, 21) · `0101000` (`ನ`, 40) · `1001101` (`್`, 77) · `0101000` (`ನ`, 40) · `0100001` (`ಡ`, 33)

### Mirror-Curve Theorem & One-Line Mode
- Lines travel diagonally at 45°, reflecting off outer walls and mirrors (`1`) while crossing straight through open gaps (`0`).
- With **zero internal mirrors**, an `m × n` dot grid always partitions into exactly **`gcd(m, n)`** closed loops.
- Flipping any bridge where two distinct loops meet always drops the loop count by 1. One-line mode prioritizes full **4-fold `D₂` orbit flips**, then **center-axis flips**, then **2-fold pairs**, keeping extra symmetry wherever possible (e.g., `PRIYA` merges **10 loops → 1** in just 3 steps while preserving 2-fold symmetry).

---

## Architecture

```text
src/
  core/        # Pure rendering-independent algorithms (encoding, combine, grid, tracer, geometry, share)
  render/      # Shared LayoutPlan, 5 themes, 5 vector borders, de Casteljau slicer, hit-test, Canvas/SVG/PNG/WebM
  ui/          # EN/KN i18n dictionary, accessible "How it works" drawer, clickable mini mirror sandbox
  main.ts      # App state, rAF animator, merge visualizer, hover inspection, PWA registration
  styles.css   # Mobile-first theme-reactive editorial styling
  __tests__/   # 7 Vitest suites (47 tests)
public/        # favicon.svg, manifest.webmanifest, sw.js (offline service worker)
scripts/       # verify-dist.mjs (CI smoke check), generate-showcase.ts
showcase/      # Vector gallery SVGs generated directly from the app engine
```

---

## Local Development & Verification

```bash
npm install
npm run dev                     # Vite dev server (usually http://localhost:5173/)
npm test                        # Run all 47 Vitest tests across 7 suites
npm run build                   # Type-check (tsc --noEmit) + Vite production build
node scripts/verify-dist.mjs    # Smoke-check dist/ HTML, asset links & PWA files
npm run preview                 # Preview production dist/ locally
```

> **Note:** Opening the raw project root with a static server (like VS Code Live Server on port `5500`) shows a blank screen because browsers cannot run `/src/main.ts`. Use `npm run dev`, or open `/dist/` after `npm run build`.

---

## GitHub Pages Deployment

The repo ships with `base: './'` in `vite.config.ts` and `.github/workflows/deploy.yml`:
1. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
2. Every push to `main` runs `npm ci`, `npm test`, `npm run build`, `node scripts/verify-dist.mjs`, and deploys `dist/`.
3. **Optional repo polish:** add `https://prajwal020.github.io/Kolam-Writer/` to the repo's **About → Website** field, add topics (`typescript`, `canvas`, `svg`, `generative-art`, `kolam`, `kannada`, `pwa`, `vitest`), and export a `16:9` PNG from the app as the GitHub **Social Preview**.

---

## Tech Stack

TypeScript (strict mode) · Vite · HTML5 Canvas · SVG (static & CSS-animated) · WebM (`MediaRecorder`) · Service Worker PWA · Vitest — **zero runtime npm dependencies**.

---

## License

MIT License — see [LICENSE](./LICENSE). Artwork exported from your own inputs (SVG, PNG, WebM) is free to use personally or commercially.
