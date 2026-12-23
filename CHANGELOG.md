# Changelog

All notable changes to **Kolam Writer** are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [4.0.0] — 2026-12-23 (Cultural Heritage and Traditional Art)

### Added
- **Separate traditional pattern construction engine** (`src/core/traditional/dotGrids.ts`, `engines.ts`): Clearly decoupled from Name Art encoding, featuring 4 independent dot-grid families (`ner-pulli`, `idu-pulli-diamond`, `staggered-hex`, `radial-rings` with independent H/V symmetry validation) and 5 distinct algorithmic regional generators — Tamil Nadu *Sikku* Kolam (mirror-loop interpretation), Diamond *Idu/Sandhi Pulli* loop enclosure, Andhra/Telangana *Chukkala Muggu* polygonal star lattice, Karnataka radial lotus *Rangoli*, and Kerala concentric floral *Pookalam* — each with formal validation checks and explicit `"Algorithmic interpretation"` labeling.
- **Attributed motif library, cultural knowledge library & inspiration collections** (`src/core/traditional/catalog.ts`): 5 reusable ornamental SVG motifs (explicitly distinguished from sacred diagrams), cited research summaries (`Siromoney et al. 1974`, `Gerdes 1997/1999` [corrected from `2000`; mirror-curve math via Chokwe/Lunda *sona*], `Ascher 2002`, `Nagarajan 2018`), honest methodology limitations (no direct practitioner consultation claimed; unverified regional sources explicitly flagged), and 4 curated contemporary compositions opening straight into `Create`.
- **Guided step-by-step tutorials & printable real-world drawing guides** (`src/traditions/view.ts`, `printGuide.ts`): Step/Play/Pause/Prev/Next/Full geometry tutorial player with explicit traversal-order disclaimer, plus physically scaled printable SVG guides (`A4` `210×297 mm` and `US Letter` `215.9×279.4 mm`) with accurate `mm`/`cm`/`in`/`pt` conversions, `50 mm` calibration bar, and `Pattern reference` / `Dot grid only` / `Monochrome line` modes.
- **Unified 6-tab navigation:** `Create` | `Studio` | `Decode` | `Learn` | `Traditions` | `Collection`, verified overflow-free at `375 px` and `1440 px` with `0` axe WCAG 2.2 AA violations.
- **Tests:** Added `src/__tests__/v4.test.ts` (4 tests) and Playwright E2E + axe verification for `Traditions` (`79` Vitest tests, `12/12` Playwright tests passing across Chrome & Edge).

### Release Notes (for GitHub Release `v4.0.0`)
> Kolam Writer **V4.0 — Cultural Heritage and Traditional Art** completes the 6-tab digital art, math, and heritage studio with a separate traditional pattern engine (`Sikku Kolam`, `Idu Pulli Diamond`, `Chukkala Muggu`, `Radial Lotus Rangoli`, `Concentric Pookalam`), 4 independent dot-grid families, formal validation checks, attributed vector motifs, a cited knowledge library, step-by-step tutorials, and physically scaled A4/Letter printable drawing guides. Zero runtime dependencies.

---

## [3.1.0] — 2026-12-23 (Mathematical Exploration)

### Added
- **Kolam Decoder** (`src/core/decoding/decoder.ts`, `src/decode/view.ts`): Exact 7-step inverse decoder supporting valid Kolam Writer base grids across all 5 scripts, 4 symmetry modes, compact/extended pairs, and one-line grids when flip history or base grid is supplied. Offers Beginner and Advanced Math toggles and honestly refuses broken orbits, non-zero gap padding (arbitrary custom grids), truncated headers, non-square `C₄`/`D₄` grids, and invalid flips.
- **Portable Pattern Specification** (`src/core/spec/patternSpec.ts`): Versioned `kw-spec-v1` JSON schema with strict runtime validation (256 KB cap, dimension cap `48`, bit-matrix verification, flip validation, plaintext notice) and CDATA-safe optional SVG `<metadata id="kw-spec">` embedding (`]]>` neutralized).
- **Manual Mirror Studio & Loop-Merging Lab** (`src/studio/editor.ts`): Adjustable `2×2`–`12×12` square/rectangular dot grid with mouse/touch/keyboard site toggling, symmetry-aware editing (`Direct`, `H-flip`, `V-flip`, `180°`, `D₂`, `C₄`, `D₄` with square-grid validation), live curve recomputation, Undo/Redo, seeded random generation, bridge highlighting, merge strategy comparison (symmetry-preserving vs center-first vs row-major greedy), individual merge step reverts, SVG/JSON export, and Send to Decoder.
- **Mathematical Analysis Dashboard** (`src/core/analysis/metrics.ts`): Collapsible panel inside `Create` reporting grid/dots/sites/active mirrors/density/orbits/header/payload/capacity/utilization/loops/loop lengths/curve length/requested-vs-achieved symmetry/flips, with interactive character-to-orbit mirror highlighting on the live Canvas.
- **Educational Laboratory & Challenges** (`src/education/view.ts`, `src/core/challenges/challenges.ts`): 9 live experiments (binary encoding, prefix-free codes, `gcd(m, n)`, mirror bounces, `D₂`/`C₄`/`D₄` symmetry, graph cycles, Union-Find stepper, cubic Bézier handles vs polyline, determinism) plus 6 deterministic engine-validated puzzles explicitly distinguishing `proven optimal` vs `any valid` solutions with local completion tracking.
- **Tests:** Added `src/__tests__/v31.test.ts` (6 tests) and Playwright E2E + axe WCAG 2.2 AA verification across Studio, Decode, and Learn (`75` Vitest tests passing, `0` axe violations).

### Fixed
- **Studio SVG ARIA:** Changed `<svg id="studio-svg">` from `role="img"` to `role="group"` so interactive focusable mirror-site buttons pass WCAG 4.1.2 / axe `nested-interactive`.

### Release Notes (for GitHub Release `v3.1.0`)
> Kolam Writer **V3.1 — Mathematical Exploration** adds a 7-step Kolam Decoder, `kw-spec-v1` portable JSON & optional SVG `<metadata>` specs, an interactive symmetry-aware Manual Mirror Studio & Loop-Merging Lab, an optional Mathematical Analysis & Bit-Trace dashboard with live Canvas orbit highlighting, 9 interactive math/CS experiments, and 6 deterministic engine-validated challenges.

---

## [3.0.0] — 2026-12-23 (Artistic Experience)

### Added
- **Procedural drawing materials** (`src/render/materials/`): 7 deterministic seeded stroke renderers decoupled strictly from the mathematical cubic Bézier geometry — Clean Vector, Rice Flour Powder, Hand Chalk, Turmeric & Kumkum, Coloured Rangoli Sand, Embossed Gold Foil, and Ink & Nib — plus adjustable texture density (`25%–200%`) and 4 render quality presets (`Low`, `Balanced`, `High`, `Export`).
- **Independent surface system** (`src/render/surfaces/`): 10 procedural textures with LRU offscreen canvas caching — Theme Floor (classic v2), Red Oxide, Terracotta Clay, Temple Courtyard Stone, Dark Polished Granite, Chalkboard Slate, Handmade Cotton Paper, Warm Sandstone, Warm Teak Wood, and Indigo Dyed Textile — plus automatic light/dark palette contrast resolution and subtle studio lighting (`src/render/effects/lighting.ts`).
- **Enhanced drawing-tip animations:** 5 animation tip styles (`Geometric`, `Powder`, `Chalk`, `Ink`, `Gold`) preserving Play/Pause/Replay/scrub/speed, `runToken` guards, background tab handling, and `prefers-reduced-motion`.
- **Immersive Presentation Mode** (`src/presentation/presenter.ts`): Distraction-free full-screen view accessible via the `Present` button or shareable `#...&present=1` URLs, with recipient/combined name, occasion, message, sender, Replay, Copy Presentation Link, muted-by-default sound toggle, Fullscreen toggle (feature-detected), and `Escape` exit.
- **Personalized Keepsake Composition Editor:** Extended aspect presets to `1:1`, `4:5`, `9:16`, `16:9`, `A4 Print`, and bounded `Custom` (`320–4000 px`), with optional occasion, sender, wrapped multilingual message, caption placement (`bottom`, `top`, `none`), and typography (`editorial`, `serif`, `sans`).
- **Premium exports & zero-dep PDF writer** (`src/render/pdf.ts`, `src/render/export.ts`): Export scopes (`Full card`, `Artwork + caption`, `Artwork only`, `Transparent`), resolution presets (`Standard`, `HD`, `Print 300 DPI` capped at 4096 px / 16M px), Transparent RGBA PNG, and zero-dependency PDF 1.4 export (with exact xref byte offsets and A4 MediaBox). Clear UI & SVG `<desc>` notes distinguish clean vector SVG from textured raster PNG/PDF.
- **Optional Web Audio sound design** (`src/app/audio.ts`): Pure procedural Web Audio foley (`Powder`, `Chalk`, `Paper`, `Ambience`) with volume slider — muted by default, zero external audio assets, never autoplays.
- **Local Artistic Collection** (`src/collection/`): Compact versioned `localStorage` gallery (`kw-collection-v1`) supporting save, thumbnails, search, favourites filter, rename, duplicate, delete, reopen, present, and schema-validated JSON import/export with graceful handling of quota limits, corrupted JSON, and blocked storage.
- **V3.0 tests:** Added `src/__tests__/v3.test.ts` (7 tests) and expanded Playwright E2E + axe WCAG 2.2 AA verification covering materials, determinism, keepsake card, transparent PNG (`colorType = 6`), A4 PDF, presentation mode, and local collection.

### Fixed
- **Framing summary i18n label:** Updated `sectionFraming` so `applyLanguage` keeps the `<summary>` heading `"Keepsake Card & Composition"` consistent across locales.
- **Granite/stone procedural texture smoothness:** Replaced low-frequency square grid patches with soft overlapping radial mineral clouds to remove visible tiling seams.
- **Surface grid balance & message spacing:** Adjusted desktop surface buttons to 3 columns and added extra vertical breathing room between wrapped keepsake messages and the name caption.

### Release Notes (for GitHub Release `v3.0.0`)
> Kolam Writer **V3.0 — Artistic Experience** introduces 7 deterministic procedural drawing materials, 10 offscreen-cached surfaces, subtle studio lighting, 5 animation tip styles, shareable Presentation Mode (`#...&present=1`), keepsake cards (`9:16`, `A4`, `Custom` with wrapped multilingual messages), transparent PNG, zero-dependency A4 Print PDF export, optional muted-by-default Web Audio foley, and a private browser-local Collection with JSON backup/restore. Zero runtime dependencies and 100% backwards-compatible with v1/v2 patterns and share links.

---

## [2.0.1] — 2026-12-23 (Production Hardening)

### Fixed
- **Simultaneous single-name and two-name inputs:** Added global `[hidden] { display: none !important; }` in `src/styles.css` so `.input-group { display: flex }` can no longer override the `hidden` attribute.
- **"Remove invisible joiners" button leaking on unrelated errors:** Fixed by the global `[hidden]` rule (overriding `.btn { display: inline-flex }`) and scoped `hasJoiner` strictly to `code === 'INVALID_CHARS'`.
- **Service worker deleting sibling app caches:** Scoped `activate` cache deletion strictly to `kolam-writer-*` prefixes and scoped static cache reads to our own `CACHE_NAME`.
- **Offline reload blank screen on `crossorigin` module scripts/CSS:** Added `{ ignoreSearch: true, ignoreVary: true }` in `public/sw.js` so `cache.addAll()` hits match `<script type="module" crossorigin>` when servers emit `Vary: Origin`, and returned `504 Offline` instead of `undefined` when uncached Google Fonts fail offline.
- **Error response caching:** Blocked caching of non-OK / non-basic same-origin responses and failed navigations over `./index.html`.
- **WCAG 2.2 AA `2.5.8` target size:** Enlarged `.toggle-input` switches from `40×23 px` to `44×26 px`.
- **Empty WebM stub guard:** Prioritized `vp8 → vp9 → webm`, added `timeslice` flushing and `requestFrame()`, refused downloads `< 1024 B`, added overlap locking and `try/finally` track cleanup, and extended error toast duration to `5.5 s` pointing users to Animated SVG.
- **ARIA & tab/input sync:** Added `aria-controls`, roving `tabindex`, `role="tabpanel"`, `aria-labelledby`, `aria-describedby` on all 3 inputs, `aria-invalid="true"` strictly on offending field(s), `isContentEditable` shortcut guard, and removed hard UTF-16 `maxlength` truncation on inputs.
- **Unicode-safe share link caps:** Added `truncateGraphemes` (`Intl.Segmenter` with code-point fallback) capping `name`/`partnerName` at 128 graphemes and `occasion` at 48 graphemes.
- **Animation race safety & background tabs:** Added monotonic `runToken` generation guards and `visibilitychange` pause/resume in `src/app/animator.ts`.
- **DOM escaping hygiene:** Replaced `innerHTML` interpolation in `makeChip` with `createTextNode` + `createElement('strong')`.
- **Reproducible SW cache hashing:** Normalized CRLF/LF on text files during `vite.config.ts` build-time SHA-256 hashing.

### Added
- **Requested vs. achieved symmetry note** (`#symmetry-note`) explaining when one-line mode gives up requested symmetry.
- **Maths audit suite** (`src/__tests__/maths-audit.test.ts`): 9 tests covering seeded random round trips, exhaustive base-bit/base-grid uniqueness, honest one-line collision measurement, `gcd(m, n)` across `1..14`, independent `D₂`/`C₄`/`D₄` group verification, `5×5` script pairs, malformed Unicode, NFC composition exclusions, and golden v1/v2 regression locks.
- **Playwright + axe WCAG 2.2 AA E2E suite** (`tests/e2e/kolam.spec.ts`) run across Google Chrome and Microsoft Edge, plus CI gating (`verify` → `deploy`) in `.github/workflows/deploy.yml`.

### Release Notes (for GitHub Release `v2.0.1`)
> Production-hardening release fixing hidden-input CSS overrides, joiner-button scoping, service worker cache isolation, offline `crossorigin` module reloading, WCAG 2.2 AA toggle target size, WebM empty-stub protection, ARIA tab/error semantics, Unicode-safe share link caps, and animation generation safety. Verified with **62 Vitest unit/maths tests**, **real Chrome & Edge Playwright E2E + axe WCAG 2.2 AA audits**, and live offline reload verification. Zero runtime dependencies.

---

## [2.0.0] — 2026-12-23
- Added Devanagari (`U+0900`), Tamil (`U+0B80`), and Telugu (`U+0C00`) with backward-compatible prefix-free tail-reversed tags.
- Added `C₄` rotational and `D₄` 8-fold mandala symmetry modes.
- Added `diya` and `mango` vector borders and `1:1` / `4:5` / `16:9` framing presets with optional occasion line.
- Added Animated SVG export, WebM video export, hover/click loop highlighting, one-line merge step visualizer, `EN | ಕನ್ನಡ` UI toggle, MIT `LICENSE`, PNG PWA icons (`192`, `512`, `maskable`, `apple-touch-icon`), build-time SW precaching, `src/app/` module split, and `scripts/verify-dist.mjs`.

## [1.0.0] — 2026-12-23
- Initial kolam-inspired mirror-curve generator for English (`A–Z`, 5-bit) and Kannada (NFC, 7-bit offset from `U+0C80`).
- Concentric `D₂` orbit mapping, `gcd(m, n)` diagonal loop tracer, symmetry-preserving one-line mode, commutative two-name mode (`A + B = B + A`).
- High-DPI de Casteljau Canvas animation, `lotus`/`peacock`/`none` borders, 5 color themes, URL `#hash` sharing, SVG/PNG export, and interactive "How it works" sandbox.
