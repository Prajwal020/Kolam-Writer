# Changelog

All notable changes to **Kolam Writer** are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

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
