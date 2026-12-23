# Kolam Writer

**Kolam Writer v4.0** is a cultural, artistic, and mathematical studio — turning English, Kannada, Devanagari, Tamil, or Telugu names into deterministic **kolam-inspired** mirror curves, alongside procedural materials, presentation mode, local collection, a 7-step **Kolam Decoder**, interactive **Manual Mirror Studio & Merge Lab**, **Mathematical Laboratory & Challenges**, researched **Regional Traditions** (kept separate from name encoding), step-by-step tutorials, and scaled printable drawing guides. Pure client-side TypeScript, Canvas & SVG, offline PWA, and **zero runtime npm dependencies**.

**Live Demo:** [https://prajwal020.github.io/Kolam-Writer/](https://prajwal020.github.io/Kolam-Writer/)

> **Cultural note:** **Name Art** (letters to mirrors) is this app’s own modern method — **kolam-inspired name art**, not a traditional practice. Traditional-rule patterns under **Traditions** are **algorithmic interpretations** of documented rules. **Kolam**, **muggu**, **rangoli**, and **pookalam** are distinct traditions, and name encoding does not belong to any of them.

> **Privacy note:** **Share links are not secret.** Your name(s), occasion line, and settings are stored as plain UTF-8 text in the URL `#hash` fragment. Do not put private or sensitive information into a shared link.

---

## Gallery

| `KAVYA` · One-line · Peacock · Rice/Red | `ಕನ್ನಡ` · Multi-loop + Mirrors · Lotus | `RAM + SITA` · `D₄` Mandala · Diya Card (4:5) | `தமிழ்` · `D₄` Mandala · Mango |
| :---: | :---: | :---: | :---: |
| ![KAVYA kolam-inspired mirror curve with peacock border](./showcase/kavya-peacock.svg) | ![Kannada kolam-inspired mirror curve with lotus border and colored loops](./showcase/kannada-lotus.svg) | ![RAM and SITA 4:5 Diwali greeting card with diya border](./showcase/diwali-diya-card.svg) | ![Tamil 8-fold mandala kolam-inspired mirror curve with mango border](./showcase/indic-mango-mandala.svg) |

---

## Use Cases

- **Personalized Keepsakes & Invitations** — Frame any name or pair two names (`A + B = B + A`) in `1:1`, `4:5`, `9:16`, `16:9`, `A4 Print`, or bounded `Custom` (`320–4000 px`) layouts with optional occasion, sender, and message.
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
| **V3.1 Exploration (`Studio`, `Decode`, `Learn`)** | **Kolam Decoder** (`src/core/decoding/decoder.ts`): 7-step inverse decoder (Beginner & Advanced Math views) for valid base grids, portable `kw-spec-v1` JSON, share URLs, embedded `<metadata id="kw-spec">` SVGs, and one-line grids *with* flip history; refuses broken orbits/arbitrary grids/photos honestly. **Manual Mirror Studio & Merge Lab**: `2×2–12×12` grid, symmetry-aware editing (`Direct`/`H`/`V`/`180°`/`D₂`/`C₄`/`D₄`), Undo/Redo, seeded patterns, bridge highlighting, merge strategy comparison, step reverts. **Math Analysis Dashboard** in `Create` with live char→bit→orbit highlighting. **Learn Lab**: 9 interactive experiments (`binary`, `prefix-free`, `gcd(m,n)`, `mirrors`, `D₂/C₄/D₄`, `cycles`, `Union-Find`, `Bézier`, `determinism`) + 6 engine-validated challenges distinguishing `proven optimal` vs `any valid`. |
| **V4.0 Cultural Heritage (`Traditions`)** | Separate `src/core/traditional/` engine (never conflated with Name Art encoding): 4 dot-grid families (`ner-pulli`, `idu-pulli-diamond`, `staggered-hex`, `radial-rings`), 5 distinct algorithmic interpretations (`Tamil Sikku`, `Diamond Idu Pulli`, `Andhra/Telangana Muggu`, `Karnataka Rangoli`, `Kerala Pookalam`) with formal constraint checks, attributed motif library, cited cultural knowledge library, step-by-step tutorial player, curated contemporary collections, and physically scaled `A4`/`Letter` printable drawing guides (`mm`/`cm`/`in` + `50 mm` calibration bar). |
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

Typical generation, export, and hit-test calls complete under a 16 ms frame budget; the worst-case 32-character Kannada one-line merge timeline measures `42.39 ms` on Node v24.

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

## Printing a drawing guide

In **Traditions**, choose A4 or US Letter, then enter a positive spacing in mm, cm, or inches. The guide limits the spacing to 5–40 mm and reduces it further if needed to fit the page. Check **Printed spacing** before downloading. For example, a 7×7 Sikku grid requested at 40 mm prints at 26.00 mm on A4.

For Karnataka Rangoli and Kerala Pookalam, **Radial ring spacing** measures the distance between successive rings along a radius. The distance between neighboring dots varies from ring to ring. Print the SVG at 100% scale and check the 50 mm calibration bar with a ruler.

## Cultural Sources & Research Limitations (V4.0)

| Citation | Status | Source Checked |
| --- | --- | --- |
| **Siromoney, G., Siromoney, R., & Krithivasan, K. (1974).** *"Array grammars and kolam."* *Computer Graphics and Image Processing*, Vol. 3, Issue 1, pp. 63–82. DOI: `10.1016/0146-664X(74)90011-2`. | **VERIFIED** | ScienceDirect identifier / Semantic Scholar / publisher metadata |
| **Gerdes, P. (1997).** *"On mirror curves and Lunda-designs."* *Computers & Graphics*, Vol. 21, No. 3, pp. 371–378. DOI: `10.1016/S0097-8493(97)00015-0`. | **VERIFIED** *(math model only — Chokwe/Lunda sona, not Tamil kolam)* | ScienceDirect / journal archive metadata |
| **Gerdes, P. (1999).** *Geometry from Africa: Mathematical and Educational Explorations*, Ch. 4 (*sona* sand drawing tradition & mirror curves). Mathematical Association of America (`ISBN-13: 978-0883857151`, `ISBN-10: 0883857154`). | **CORRECTED** *(was `2000`; now `1999`; math model only, not Tamil kolam)* | MAA / library records (Open Library / Wikipedia / Internet Archive) |
| **Ascher, M. (2002).** *"The Kolam Tradition."* *American Scientist*, Vol. 90, No. 1 (Jan–Feb 2002), pp. 56–63. | **VERIFIED** | `americanscientist.org` |
| **Nagarajan, V. (2018; 2019 print copyright in some editions).** *Feeding a Thousand Souls: Women, Ritual, and Ecology in India—An Exploration of the Kōlam.* Oxford University Press (`ISBN 9780195170825` hc / `9780190858070` pb). | **VERIFIED** *(note: `2018` release, `2019` print copyright depending on edition)* | `oup.com` |
| Tamil terms *"idu pulli"* / *"sandhi pulli"* and *"1–3–5–3–1"* page-level attribution | **UNVERIFIED** | Not checked in full text of Ascher (2002) or Nagarajan (2018); flagged in app |
| Regional *chukkala muggu* / *muggupudi*, Karnataka doorway *rangoli*, and Kerala *pookalam* construction rules | **UNVERIFIED** | Specific book/paper/archive records not yet cited; flagged in app |

**Limitations:** No direct practitioner interviews or field ethnography were conducted for this project. **Name Art** (letters to mirrors) is this app’s own modern method — **kolam-inspired name art**, not a traditional practice. Every regional generator inside `Traditions` is explicitly labeled as an **algorithmic interpretation**. **Kolam**, **muggu**, **rangoli**, and **pookalam** are distinct traditions, and name encoding does not belong to any of them. Mirror-curve mathematics cites Gerdes (1997, 1999) strictly as mathematics developed via Chokwe/Lunda *sona* sand drawings, not as Tamil *kolam* cultural history. Tutorial step ordering illustrates algorithmic traversal for practice rather than claiming one universal hand-drawing order. Interface localization currently covers verified English and Kannada (strictly separate from the 5 encoding scripts). Printable guides are scaled for hand drawing on paper; CNC/embroidery tolerances are not guaranteed.

---

## Known Limitations

- **One-line final patterns are not strictly unique** on very small grids (documented above).
- **Devanagari NFC expansions:** `U+0958`–`U+095F` decompose into 2 code points under Unicode NFC, so a 30-character string with 3+ such characters exceeds the 32-code-point limit.
- **`npm audit` (dev-only):** 3 advisories remain in `devDependencies` (`vitest 3.x` via `tinypool` / `@vitest/mocker`). npm reports a **major upgrade** (`vitest@5.1.2`) as the fix, which was intentionally not forced. The app ships **zero runtime npm dependencies**.
- **No traditional-kolam claim:** **Name Art** is **kolam-inspired name art** (not a traditional practice); **Traditions** patterns are **algorithmic interpretations** of documented rules.
- **Share links are plaintext URL hashes:** Not encrypted or secret.

---

## Commands

```bash
npm install                  # install dev dependencies (TypeScript, Vite, Vitest, Playwright, axe)
npm run dev                  # start Vite dev server (usually http://localhost:5173/)
npx tsc --noEmit             # strict TypeScript type-check
npm test                     # run Vitest unit, maths, print layout & service worker tests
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
4. **Releases → Draft a new release:** tag `v4.0.0` and paste the release notes from [CHANGELOG.md](./CHANGELOG.md).

---

## License

MIT License — see [LICENSE](./LICENSE). Artwork exported from your own inputs (SVG, PNG, WebM) is free to use personally or commercially.
