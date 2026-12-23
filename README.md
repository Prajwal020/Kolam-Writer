# Kolam Writer

Turn English, Kannada, Devanagari, Tamil, or Telugu names into deterministic, **kolam-inspired** geometric drawings using diagonal mirror curves. Pure client-side TypeScript, HTML5 Canvas with procedural materials & surfaces, shared vector geometry for static/animated **SVG**, **PNG**, **Transparent PNG**, **Print PDF**, and **WebM** export, shareable Presentation Mode, local Collection, offline PWA support, and **zero runtime npm dependencies**.

**Live Demo:** [https://prajwal020.github.io/Kolam-Writer/](https://prajwal020.github.io/Kolam-Writer/)

> **Cultural note:** Every drawing produced by Kolam Writer is a **kolam-inspired** algorithmic mirror curve. It draws visual inspiration from South Indian dot-and-loop floor art (*pulli* / *sikku* kolam), without claiming to follow every traditional rule or regional convention.

> **Privacy note:** **Share links are not secret.** Your name(s), occasion line, and settings are stored as plain UTF-8 text in the URL `#hash` fragment. Do not put private or sensitive information into a shared link.

---

## Gallery

| `KAVYA` · One-line · Peacock · Rice/Red | `ಕನ್ನಡ` · Multi-loop + Mirrors · Lotus | `RAM + SITA` · `D₄` Mandala · Diya Card (4:5) | `தமிழ்` · `D₄` Mandala · Mango |
| :---: | :---: | :---: | :---: |
| ![KAVYA kolam-inspired mirror curve with peacock border](./showcase/kavya-peacock.svg) | ![Kannada kolam-inspired mirror curve with lotus border and colored loops](./showcase/kannada-lotus.svg) | ![RAM and SITA 4:5 Diwali greeting card with diya border](./showcase/diwali-diya-card.svg) | ![Tamil 8-fold mandala kolam-inspired mirror curve with mango border](./showcase/indic-mango-mandala.svg) |

---

## Use Cases

- **Personalized Keepsakes & Invitations** — Frame any name or pair two names (`A + B = B + A`) in `1:1` square, `4:5` card, or `16:9` wide wallpaper layouts with an optional occasion line.
- **Digital Greeting Sharing** — Share compact `#hash` links storing names, script/UI language, symmetry, border, theme, framing, and occasion — no backend or database required.
- **Plotter, Craft & Print Exports** — Download standalone **SVG** paths matching the live Canvas curve-for-curve (for plotters, vinyl cutters, laser engraving, or embroidery), **Animated SVGs**, or high-resolution **PNGs** (`1600×1600`, `1440×1800`, `1920×1080`).
- **Math & CS Education** — Explore prefix-free binary encoding, Unicode NFC normalization, group symmetry (`D₂`, `C₄`, `D₄`), graph cycles, and the `gcd(m, n)` mirror-curve rule inside the interactive sandbox.
- **Offline Workshops & Multilingual Use** — Installable PWA with **EN | ಕನ್ನಡ** UI toggle.

---

## Features (Verified Behaviour)

| Feature | Verified Details |
| --- | --- |
| **5 Scripts** | English `A–Z` (5 bits/char, space = `26`); Kannada (`U+0C80`), Devanagari (`U+0900`), Tamil (`U+0B80`), and Telugu (`U+0C00`) NFC-normalised 7 bits per code point offset (space = `127`). Limit: **32 NFC code points** per name (note: 8 Devanagari nukta letters `U+0958`–`U+095F` expand from 1 to 2 code points under Unicode NFC). Digits, mixed scripts inside one name, control/bidi chars, and lone surrogates are rejected. |
| **Invisible Joiners (`ZWJ`/`ZWNJ`)** | Rejected with a targeted error message and a one-click **Remove invisible joiners** button shown *only* for joiner errors. |
| **4 Symmetry Modes** | **4-fold reflection (`D₂`, default)**, **4-fold rotational spin (`C₄`)**, **8-fold mandala (`D₄`)**, and **Direct** (1 bit/site). Verified against independent group definitions and geometric Bézier checks. |
| **One-Line Mode & Merge Player** | Merges loops using Union-Find acyclic bridge checks (4-fold orbits → center-axis sites → 2-fold pairs → single bridges). Displays **requested vs. achieved symmetry** with an explanation whenever flips give up symmetry. **"Watch loops merge"** animates the real algorithm steps live. |
| **Two Names (`A + B = B + A`)** | Canonical `(script, code-point)` sorting yields identical output regardless of order across all `5 × 5 = 25` script combinations. |
| **Animation & Controls** | High-DPI **de Casteljau** cubic Bézier stroke animation, Play/Pause, Replay, scrub slider, speed (`0.5×–4×`), hover/click loop highlight & pinning (touch-friendly click toggle), `visibilitychange` background pause, monotonic run tokens, `prefers-reduced-motion` support, and keyboard shortcuts (`Space`, `R`, `Esc`) suppressed inside inputs/buttons/`contenteditable`. |
| **5 Borders & 5 Themes** | Borders: **None**, **Lotus**, **Peacock**, **Diya**, **Mango** (shared vector primitives). Themes: **Rice Flour on Red Floor** (default), **Turmeric & Kumkum**, **Indigo & Ivory**, **Forest & Sandalwood**, **Chalk on Slate** — **0 axe WCAG 2.2 AA violations** across all 5 themes in Chrome and Edge. |
| **Card Framing & Exports** | `1:1` (`1600×1600`), `4:5` (`1440×1800`), `9:16` (`1080×1920`), `16:9` (`1920×1080`), **`A4 Print`** (`2480×3508`), and bounded **`Custom`** (`320–4000 px`), with optional occasion, sender, wrapped multilingual message, caption placement (`bottom`/`top`/`none`), and typography (`editorial`/`serif`/`sans`). Export scopes (`Full card`, `Artwork + caption`, `Artwork only`, `Transparent`) + resolution presets (`Standard`, `HD`, `Print 300 DPI` capped at `4096 px` / `16M px`). Exports **SVG** (clean vector paths), **Animated SVG**, **PNG**, **Transparent RGBA PNG**, **Print PDF 1.4** (zero-dep JPEG-in-PDF with A4 MediaBox), and **WebM** (feature-detected, empty-stub guarded). |
| **V3.0 Materials & Surfaces** | **7 deterministic materials** (`Vector`, `Rice Flour`, `Chalk`, `Turmeric & Kumkum`, `Rangoli Sand`, `Gold Foil`, `Ink & Nib`) and **10 cached procedural surfaces** (`Theme`, `Red Oxide`, `Terracotta`, `Stone`, `Granite`, `Slate`, `Paper`, `Sandstone`, `Wood`, `Textile`) decoupled strictly from mathematical geometry, with adjustable texture density (`25%–200%`), 4 quality presets (`Low`/`Balanced`/`High`/`Export`), subtle studio lighting, and 5 drawing-tip animation styles. SVG exports clean vector paths; PNG/PDF preserve raster textures. |
| **Presentation Mode & Sound** | Distraction-free full-screen view via `Present` or shareable `#...&present=1` URLs, with recipient/combined names, occasion, message, sender, Replay, Copy Presentation Link, Fullscreen toggle (feature-detected), and optional Web Audio procedural foley (`Powder`, `Chalk`, `Paper`, `Ambience`) — **muted by default**, never autoplays, zero external audio files. |
| **Local Collection** | Private browser `localStorage` gallery (`kw-collection-v1`) storing compact versioned creation specs (no account or cloud upload): live thumbnails, search, favourites filter, rename, duplicate, delete, reopen, present, and schema-validated JSON export/import with quota/corruption/blocked-storage handling. Clearing browser site data removes saved items. |
| **Offline PWA** | Build-time SHA-256 `CACHE_NAME` precaches all hashed JS/CSS, HTML, manifest, SVG favicon, and `192`/`512`/`maskable`/`apple-touch` PNG icons. `kolam-writer-*` cache isolation never deletes sibling apps' caches. Matches `crossorigin` assets with `ignoreVary: true` and refuses to cache HTTP error responses. |

---

## How It Works & Four Uniqueness Claims

1. **Encoding (`src/core/encoding.ts`, `src/core/combine.ts`):** Prefix-free tags (`00` English, `01` Kannada, `10` compact EN/KN pair, `1100` Devanagari, `1101` Tamil, `1110` Telugu, `1111` extended pair) plus 5-bit length fields (`length - 1`). Existing v1/v2 encodings and share links remain byte-for-byte compatible.
2. **Concentric Orbit Placement (`src/core/grid.ts`):** Payload bits fill outermost orbits first (`0, 1, ...`); header bits anchor **reversed from the innermost slot inward** (`capacity - 1, capacity - 2, ...`).
3. **Loop Tracing (`src/core/mirrorCurve.ts`):** Diagonal lines traverse all `4mn` segments, reflecting off walls and mirrors (`1`) while crossing `0`s. With zero internal mirrors, loop count always equals **`gcd(m, n)`** (exhaustively tested for `m, n ∈ [1..14]`).
4. **Honest One-Line Examples (current v2 algorithm):**
   - `ADA` (`7×7`, `D₂`): **`5 → 1` loops** (`4` flips, asymmetric)
   - `KAVYA` (`8×8`, `D₂`): **`6 → 1` loops** (`5` flips, asymmetric)
   - `PRIYA` (`8×8`, `D₂`): **`12 → 1` loops** (`11` flips, asymmetric)
   - `ಕನ್ನಡ` (`10×10`, `D₂`): **`16 → 1` loops** (`15` flips, **preserves horizontal 2-fold symmetry**)

### Uniqueness Audit (Four Separate Claims)

| Claim | Status | Measured Evidence |
| --- | --- | --- |
| **1. Encoding uniqueness** (`bits`) | **Unique (injective)** | Proven by lossless `decodeName`/`decodeNamePair` across 960 seeded inputs (`1..32` code points, all 5 scripts) and all 25 script pairs. |
| **2. Base-grid uniqueness** (`oneLine: false`, default) | **Unique** | `702/702` exhaustive 1- & 2-letter English + `1,000/1,000` seeded multi-script names → **0 collisions**. |
| **3. One-line final-pattern uniqueness** (`oneLine: true`) | **NOT injective (`KNOWN LIMITATION`)** | Exhaustive 702 1- & 2-letter English names: **`350/702` unique (`352` collisions)**, e.g., `BQ & BR`, `BS & BT`, `BU & BV`, because bridge flips merge Hamming-distance-1 base grids onto the same 1-loop pattern. Sample of 500 seeded 4–8 letter English names: `500/500` unique (`0` observed, though collisions remain mathematically possible). No artificial noise is added to hide this. |
| **4. Visual uniqueness** | Matches claim 2 (default) or claim 3 (one-line) | Geometry is strictly deterministic from the grid; without captions, colliding one-line grids render identically. |

---

## Performance Measurements (Median ms, Node v24)

| Input | Grid | Loops | Generate | SVG Export | Hit-Test | Merge Timeline |
| --- | --- | --- | --- | --- | --- | --- |
| `ADA` (`D₂`) | `7×7` | `5 → 5` | `0.55 ms` | `0.49 ms` | `0.07 ms` | — |
| `KAVYA` (`D₂`) | `8×8` | `6 → 6` | `0.26 ms` | `0.42 ms` | `0.07 ms` | — |
| `PRIYA` (`D₂`, one-line) | `8×8` | `12 → 1` | `0.85 ms` | `0.44 ms` | `0.06 ms` | `1.72 ms` |
| `ಕನ್ನಡ` (`D₂`, one-line) | `10×10` | `16 → 1` | `1.14 ms` | `0.57 ms` | `0.10 ms` | `2.10 ms` |
| `RAM + SITA` (`D₄`) | `14×14` | `38 → 38` | `2.38 ms` | `0.98 ms` | `0.21 ms` | — |
| 32-char Kannada (`D₂`, one-line) | `22×22` | `44 → 1` | `12.41 ms` | `1.93 ms` | `0.47 ms` | `42.39 ms` |
| 32+32 Kannada pair (`D₂`) | `31×31` | `63 → 63` | `3.39 ms` | `3.57 ms` | `1.09 ms` | — |

Every typical and worst-case generation/export/hit-test completes under a 16 ms frame budget without Web Workers or extra caches.

---

## Browser Support & Export Limits

| Browser | Tested? | Notes |
| --- | --- | --- |
| **Google Chrome (desktop, Windows)** | **Yes (Playwright + axe)** | All E2E, WCAG 2.2 AA (0 violations across 5 themes), responsive `320–1440 px`, SVG/Animated SVG/PNG, and offline SW tests pass. |
| **Microsoft Edge (desktop, Windows)** | **Yes (Playwright + axe)** | Full functional, responsive, export, and WCAG 2.2 AA suite passes. |
| **Playwright Chromium (Ubuntu CI)** | Configured in CI | Runs on every push/PR to `main`. |
| **Firefox / Safari (WebKit) / physical mobile** | **Not tested** | Expected to work with modern standards, not verified on those engines yet. |

- **WebM video export:** Depends on browser `MediaRecorder` + `canvas.captureStream()` encoding support. Headless Chromium emits an empty `110 B` WebM stub, which our `< 1024 B` guard catches and surfaces as a toast recommending **Animated SVG**.
- **Offline Indic fonts:** First online visit caches Google Fonts stylesheets (`stale-while-revalidate`) and `.woff2` binaries (`cache-first`). If opened offline *before* fonts download, browsers fall back to system fonts for Indic glyphs.
- **PWA install icons:** Includes `192×192` (`any`), `512×512` (`any`), `512×512` (`maskable`), and `180×180` (`apple-touch-icon`).

---

## Known Limitations

- **One-line final patterns are not strictly unique** on very small grids (documented above).
- **Devanagari NFC expansions:** `U+0958`–`U+095F` decompose into 2 code points under Unicode NFC, so a 30-character string with 3+ such characters exceeds the 32-code-point limit.
- **`npm audit` (dev-only):** 3 advisories remain in `devDependencies` (`vitest 3.x` via `tinypool` / `@vitest/mocker`). npm reports a **major upgrade** (`vitest@5.1.2`) as the fix, which was intentionally not forced. The app ships **zero runtime npm dependencies**.
- **No traditional-kolam claim:** All output is **kolam-inspired** algorithmic mirror art.
- **Share links are plaintext URL hashes:** Not encrypted or secret.

---

## Commands

```bash
npm install                  # install dev dependencies (TypeScript, Vite, Vitest, Playwright, axe)
npm run dev                  # start Vite dev server (usually http://localhost:5173/)
npx tsc --noEmit             # strict TypeScript type-check
npm test                     # run all 69 Vitest unit, maths, V3.0 & SW isolation tests
npm run build                # type-check + production build into dist/ with SW precache injection
node scripts/verify-dist.mjs # smoke-check dist/ HTML, bundles, manifest, icons & SW precache list
npm run test:e2e             # run Playwright + axe E2E suite against preview of dist/
npm run icons                # regenerate public/icons/*.png from zero-dependency SDF script
npm run preview              # serve dist/ locally
```

> **Note:** Opening the raw project root with a static server (like VS Code Live Server on port `5500`) shows a blank screen because browsers cannot run `/src/main.ts`. Use `npm run dev`, or open `/dist/` after `npm run build`.

---

## Manual GitHub Repository Settings (Not Changed Automatically)

Git pushes cannot modify repository web settings. Configure these once on GitHub:
1. **Settings → Pages → Build and deployment → Source:** select **GitHub Actions** (so `.github/workflows/deploy.yml` gates deployment on `verify`).
2. **About (gear icon on repo home):** set **Website** to `https://prajwal020.github.io/Kolam-Writer/` and add topics: `kolam`, `mirror-curves`, `generative-art`, `kannada`, `typescript`, `canvas`, `svg`, `pwa`, `vitest`, `playwright`.
3. **Settings → General → Social preview:** upload a `16:9` PNG exported from the app (`1920×1080` or cropped `1280×640`).
4. **Releases → Draft a new release:** tag `v3.0.0` and paste the release notes from [CHANGELOG.md](./CHANGELOG.md).

---

## License

MIT License — see [LICENSE](./LICENSE). Artwork exported from your own inputs (SVG, PNG, WebM) is free to use personally or commercially.
