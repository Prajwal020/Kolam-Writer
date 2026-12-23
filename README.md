# Kolam Writer

Turn English or Kannada names into deterministic, **kolam-inspired** geometric drawings using diagonal mirror curves. Built with pure TypeScript, HTML5 Canvas for smooth stroke-by-stroke animation, shared vector geometry for crisp SVG & PNG export, and Vitest for verification — completely client-side with no backend.

**Live Demo:** [https://prajwal020.github.io/Kolam-Writer/](https://prajwal020.github.io/Kolam-Writer/)

> **Cultural note:** Every drawing produced by Kolam Writer is a **kolam-inspired** algorithmic mirror curve. It takes visual inspiration from South Indian dot-and-loop floor art (*pulli* / *sikku* kolam), without claiming to follow every traditional rule or regional convention.

---

## Why Kolam Writer? (Use Cases)

- **Personalized Keepsakes & Invitations** — Generate unique, framable name art or pair two names (`A + B = B + A`) for weddings, engagements, anniversaries, housewarmings, or festival greeting cards.
- **Digital Greeting Sharing** — Share a single compact `#hash` link containing the name(s), border, theme, and playback settings — recipients watch their kolam draw itself right in the browser with no server or database needed.
- **Plotter, Laser-Cutting & Print Art** — Export clean, standalone **SVG** paths (matching the live Canvas curve-for-curve) for pen plotters, Cricut/vinyl cutters, laser engraving, embroidery templates, or high-resolution **1600×1600 PNG** prints.
- **Math & Computer Science Teaching** — Demonstrate binary encoding, Unicode normalization (NFC vs. NFD in Kannada), group symmetry (`D₂`), graph cycles, and the billiard/mirror-curve theorem (`gcd(m, n)` loops with zero internal mirrors) visually inside the built-in interactive sandbox.
- **Cultural & Creative Coding Exploration** — Celebrate both English (`A–Z`) and Kannada (`U+0C80–U+0CFF`) scripts in an accessible, interactive generative-art portfolio project.

---

## Features

| Feature | Details |
| --- | --- |
| **Dual-Script Encoding** | English `A–Z` (case-insensitive, 5 bits/letter, space = `26`) and Kannada (NFC-normalised, 7 bits per code point offset from `U+0C80`, space = `127`). Helpful validation + one-click removal for invisible `ZWNJ`/`ZWJ` joiners. |
| **Deterministic & Collision-Free** | Same input always produces the exact same grid and curves. Mode, script, and length are stored in the header so distinct valid names never collide in default mode. |
| **Four-Fold Symmetry (Default)** | Every bit controls an entire `D₂` mirrored group of up to 4 positions (left-right flip, top-bottom flip, 180° rotation). Can be toggled off for direct 1-bit-per-site patterns. |
| **One-Line Mode** | Flips bridge sites where two different loops meet until a **single continuous closed loop** remains — trying symmetry-preserving 4-fold orbits, center-axis bridges, and 2-fold pairs before falling back to single sites. |
| **Two Names Combined (`A + B = B + A`)** | Canonical code-point sorting ensures `A + B` yields the exact same kolam as `B + A`, including English+English, Kannada+Kannada, and mixed English+Kannada pairs. |
| **Stroke-by-Stroke Animation** | Constant arc-length velocity playback on high-DPI Canvas using **exact de Casteljau cubic Bézier subdivision**, a glowing tracing nib, Play/Pause, Replay, scrub slider, speed selector (`0.5×–4×`), and `prefers-reduced-motion` support. |
| **Adaptive Borders** | Procedural **None**, **Lotus**, and **Peacock** frames generated from shared vector primitives that adapt cleanly to every grid size (`5×5` up to `31×31`). |
| **5 Colour Themes** | **Rice Flour on Red Floor** (default), **Turmeric & Kumkum**, **Indigo & Ivory**, **Forest & Sandalwood**, and **Chalk on Slate** — each with matching UI surfaces and per-loop inspection colors. |
| **Interactive "How It Works" Drawer** | Live bit-by-bit breakdown of your current name (or `"ADA"`) plus a clickable mini mirror-curve sandbox (`2×3`, `3×3`, `4×4`, `4×6`) where toggling gaps updates loops and `gcd(m, n)` live. |
| **Shareable Links & Exports** | UTF-8 safe URL `#hash` state sharing (no backend), standalone **SVG** download, and **1600×1600 PNG** download with optional name caption and summary subtitle. |
| **Accessible & Mobile-First** | Responsive gallery layout, ARIA labels/live regions, visible focus rings, and keyboard shortcuts (`Space` play/pause, `R` replay, `Esc` close guide). |

---

## How It Works

Every pattern passes through a pure, rendering-independent pipeline in `src/core/`:

```mermaid
flowchart LR
    A["Input name(s)<br/>English or Kannada"] --> B["Normalise &amp; validate<br/>(NFC + whitespace)"]
    B --> C["Bit encoder<br/>Header + Payload bits"]
    C --> D["Pick smallest n×n grid<br/>&amp; concentric D₂ orbits"]
    D --> E["Trace diagonal loops<br/>(gcd(m,n) when empty)"]
    E --> F{"One-line mode?"}
    F -- Yes --> G["Flip bridge sites<br/>until 1 loop remains"]
    F -- No --> H["Build C¹ cubic Béziers"]
    G --> H
    H --> I["Shared LayoutPlan<br/>&amp; Border geometry"]
    I --> J["Canvas animation<br/>(de Casteljau)"]
    I --> K["SVG &amp; PNG export"]
```

### 1. Name Encoding (Prefix-Free & Losslessly Decodable)

Every input is trimmed, internal whitespace is collapsed to a single space, and Unicode text is **NFC-normalised** so precomposed and decomposed Kannada vowel signs (such as `ಕೊ` = `U+0C95 U+0CCA` vs. `U+0C95 U+0CC6 U+0CC2`) produce the exact same pattern.

| Mode / Field | Bit Width | Encoding |
| --- | --- | --- |
| **Tag** | 2 bits | `00` = Single English · `01` = Single Kannada · `10` = Combined pair (`A + B`) |
| **Length** (single) | 5 bits | `length - 1` (`0..31` → `1..32` characters/code points) |
| **Header** (pair) | 14 bits | `10` + `scriptA (1)` + `lenA - 1 (5)` + `scriptB (1)` + `lenB - 1 (5)` |
| **English payload** | 5 bits / char | `A = 0` … `Z = 25`, internal space = `26` |
| **Kannada payload** | 7 bits / code point | `codePoint - 0x0C80` (`U+0C80..U+0CFE`, excluding digits), internal space = `127` |

**Worked Example — `"ADA"` (22 bits → 7×7 grid with 24 orbits):**
- Tag: `00` (English)
- Length: `00010` (`3`, stored as `2`)
- `A`: `00000` (`0`) · `D`: `00011` (`3`) · `A`: `00000` (`0`)

**Worked Example — `"ಕನ್ನಡ"` (42 bits → 10×10 grid with 50 orbits):**
- Tag: `01` (Kannada)
- Length: `00100` (`5`, stored as `4`)
- `ಕ` (`U+0C95` → `21`): `0010101`
- `ನ` (`U+0CA8` → `40`): `0101000`
- `್` (`U+0CCD` → `77`): `1001101`
- `ನ` (`U+0CA8` → `40`): `0101000`
- `ಡ` (`U+0CA1` → `33`): `0100001`

### 2. Concentric `D₂` Orbit Mapping (No Collisions, Distinct Silhouettes)

Dots form an `m × n` grid with internal mirror sites located between neighbouring dots:
- `m(n - 1)` **vertical** mirror sites between horizontal neighbours.
- `(m - 1)n` **horizontal** mirror sites between vertical neighbours.

In default **Symmetric mode**, sites are grouped into four-fold reflectional (`D₂`) orbits ordered **concentrically from the outer ring inward**:
- **Payload bits** fill the outermost orbits first, so names of the same length immediately show visibly different outer silhouettes.
- **Header bits** (script/mode + length) are pinned to the **innermost tail orbits** (`[capacity - headerLength .. capacity - 1]`).
- Unused orbits in between remain `0` (crossing).

Because every valid name has a unique `(header, payload)` pair and the header occupies fixed inner orbits, **two distinct valid names can never collide** — even when different name lengths share the same `n × n` grid.

### 3. Mirror-Curve Loop Tracing & the `gcd(m, n)` Rule

A line moves diagonally at 45° inside `[0, 2n] × [0, 2m]` around the pulli dots:
- **Outer boundary** → always reflects inward.
- **Bit `1` (mirror)** → reflects off the wall between the two neighbouring dots.
- **Bit `0` (crossing)** → passes straight through into the neighbouring dot's cell.

Every grid has exactly `4mn` diagonal segments partitioned into disjoint closed loops. When **no internal mirrors** are placed (all `0`s), the grid behaves like a rectangular billiard table and the loop count is mathematically guaranteed to equal **`gcd(m, n)`** (for example, `2×3 → 1` loop, `3×3 → 3` loops, `4×6 → 2` loops).

### 4. Symmetry-Preserving One-Line Mode

Flipping a single mirror site between `0` and `1` where **two different loops meet** always merges them into one (`loops -= 1`). When **One-line mode** is enabled, Kolam Writer checks bridge sites with a Union-Find acyclic-forest test in priority order:
1. Full **4-fold `D₂` orbit** of bridges (keeps exact four-fold symmetry).
2. Single bridge sitting on an active **center axis** (preserves reflection symmetry).
3. **2-fold reflection pair** of bridges.
4. Closest-to-center single bridge (guaranteed to reduce loops by 1).

For example, **`PRIYA`** (`8×8`) merges **10 loops → 1** in just **3 steps** (two 4-fold flips + one axis bridge), remaining **2-fold symmetric**.

### 5. Exact `A + B = B + A` Commutative Pairing

In **Two Names** mode, both names are validated independently and sorted deterministically by `(script, NFC code-point order)` before encoding under mode tag `10`. Swapping the two inputs produces the exact same bit stream, grid, mirrors, loops, and SVG/PNG artwork.

### 6. Shared Canvas ↔ SVG Geometry

Every traced loop is converted once into `C¹`-continuous **cubic Bézier segments** (`src/core/geometry.ts`): straight lines through crossings and smooth quarter-circle arcs pulled `gap = 0.22` away from mirror walls so reflected strands leave a crisp visual gap.

A single pure `LayoutPlan` (`src/render/layout.ts`) and vector `BorderShape[]` list (`src/render/borders.ts`) drive:
- **Live Canvas animation** via exact de Casteljau prefix subdivision (`src/render/bezier.ts`).
- **Standalone SVG export** (`src/render/svg.ts`).
- **High-resolution PNG export** (`1600×1600`, `src/render/export.ts`).

---

## Architecture

```text
src/
  core/
    math.ts          # gcd, clamp
    types.ts         # pure shared data types
    encoding.ts      # validation, NFC normalisation, English 5-bit & Kannada 7-bit codecs
    combine.ts       # commutative A + B = B + A pair codec (tag 10)
    share.ts         # URL #hash state encoder/decoder
    grid.ts          # m × n grids, concentric D₂ orbits, header-tail placement
    mirrorCurve.ts   # diagonal loop tracer & symmetry-preserving one-line merger
    geometry.ts      # C¹ cubic Bézier geometry & arc-length estimation
    generate.ts      # generateKolam / generateCombinedKolam orchestrators
  render/
    themes.ts        # 5 floor/chalk/UI palettes + loop inspection palettes
    layout.ts        # shared viewBox, dot radius, stroke width & frame calculator
    borders.ts       # shared vector primitives for none, lotus, and peacock borders
    bezier.ts        # de Casteljau subdivision & SVG path serializer
    canvas.ts        # high-DPI Canvas renderer & animated empty-state preview
    svg.ts           # standalone SVG string generator
    export.ts        # SVG & 1600×1600 PNG download helpers
  ui/
    sandbox.ts       # clickable mini mirror-curve sandbox inside "How it works"
    howItWorks.ts    # accessible step-by-step live breakdown drawer
  main.ts            # app controller, rAF animator, controls, hash sync, shortcuts
  styles.css         # responsive theme-reactive editorial UI styles
  __tests__/         # Vitest unit & parity test suite
```

---

## Tests & Quality Checks

Run `npm test` to execute the Vitest suite (6 files, 35 tests):
- **Encoding & Kannada**: 5-bit English, 7-bit Kannada offset from `U+0C80`, NFC vs. NFD equivalence, `ZWNJ`/`ZWJ` guidance & stripping, validation errors, prefix/anagram uniqueness.
- **Mirror-curve math**: `gcd(m, n)` across all `m, n ∈ [1..12]`, `D₂` orbit partitioning across `[1..10] × [1..10]`, all-mirrors isolation, one-line unification.
- **Geometry**: `C⁰` closure, `C¹` tangent continuity at every junction, dot-center clearance before and after one-line flips, geometric `D₂` symmetry.
- **Determinism & collisions**: repeatable generation, smallest grid sizing, zero collisions across hundreds of English & Kannada names, English vs. Kannada separation.
- **Two-name & URL sharing**: `A + B === B + A` across English, Kannada, and mixed pairs; pair-vs-single collision freedom; UTF-8 URL `#hash` round trips and safe malformed-hash fallbacks.
- **Rendering & export**: de Casteljau Bézier slicing accuracy, finite bounded `none`/`lotus`/`peacock` borders across grid sizes, standalone SVG structure, and filenames.

---

## Local Development

```bash
npm install
npm run dev      # start Vite dev server (usually http://localhost:5173/)
npm test         # run Vitest unit tests
npm run build    # type-check (tsc --noEmit) + production build into dist/
npm run preview  # preview the production dist/ bundle locally
```

> **Note:** Opening the project root with a static server (such as VS Code Live Server on port `5500`) will show a blank screen because browsers cannot run raw `/src/main.ts`. Use `npm run dev` during development, or open `/dist/` after running `npm run build`.

---

## GitHub Pages Deployment

The project is pre-configured with `base: './'` in `vite.config.ts` and an automated GitHub Actions workflow at `.github/workflows/deploy.yml`:

1. Push to branch `main`.
2. In your repository on GitHub, go to **Settings → Pages → Build and deployment**.
3. Set **Source** to **GitHub Actions**.
4. Every push to `main` installs dependencies (`npm ci`), runs all tests (`npm test`), builds (`npm run build`), and deploys `dist/` to GitHub Pages.

---

## Tech Stack

- **TypeScript** (strict mode)
- **Vite** (dev server & production bundler)
- **HTML5 Canvas** (high-DPI de Casteljau stroke animation)
- **SVG** (shared vector border primitives & standalone vector export)
- **Vitest** (unit, invariant, and parity testing)
- Zero runtime npm dependencies, zero backend.
