# Shape Studio

**Shape Studio** is a zero-dependency, modular, browser-based generative SVG studio inspired by [Book of Shapes](https://bookofshapes.com). It produces deterministic, Figma-ready vector graphics through pure JavaScript functions designed for seamless migration into a React or Next.js application.

## Tech Stack & Runtime Environment

### Current Prototyping Runtime (Vanilla Web)
* **Core Technologies:** Vanilla HTML5, CSS3, and native ES6+ JavaScript Modules (`<script type="module">`) with zero build steps, bundlers, or third-party dependencies.
* **Local HTTP Server Requirement:** Browsers enforce CORS restrictions on ES module imports over `file://`. Always serve the project root via a local HTTP server during development:
  * **Python:** `python3 -m http.server 8000`
  * **Node:** `npx serve`

### Target Production Runtime (React)
* **Component & State Architecture:** Designed to port directly into a modern React application (e.g., Vite + React or Next.js). The imperative DOM layer (`index.html`, `styles.css`, `app.js`) will be replaced by declarative React components and state hooks (`useState`, `useMemo`).
* **Zero-Refactor Engine Portability:** All modules in `core/` and `patterns/` are authored as pure, side-effect-free ES modules with zero DOM (`window` / `document`) dependencies—allowing them to be copied directly into a React codebase (`src/lib/`) and executed on both client and server (SSR) without modification.

## Project Structure & Architectural Layers

The codebase is separated into three isolated layers so UI frameworks can be swapped without touching pattern math.

```mermaid
flowchart TD
    Root[shape-studio] --> UI[Presentation and State Layer]
    Root --> Core[Core Math and SVG Layer]
    Root --> Patterns[Pattern Module Layer]

    UI --> HTML[index.html]
    UI --> CSS[styles.css]
    UI --> APP[app.js]

    Core --> PRNG[core/prng.js]
    Core --> HELPERS[core/svg-helpers.js]

    Patterns --> REG[patterns/index.js]
    Patterns --> P1[patterns/graph-network.js]
    Patterns --> P2[patterns/truchet.js]
```

### Presentation & State Layer *(Replaced during React/Next.js port)*
* [`index.html`](./index.html) — Minimal layout shell containing the control sidebar and `#canvas-container`.
* [`styles.css`](./styles.css) — Dark theme CSS variables, responsive sidebar layout, and form input styling.
* [`app.js`](./app.js) — Imperative DOM controller managing active pattern state, dynamic slider injection, and SVG export actions.

### Core Math & SVG Layer *(Framework-Agnostic)*
* [`core/prng.js`](./core/prng.js) — Deterministic Mulberry32 pseudo-random number generator (`createPRNG`).
* [`core/svg-helpers.js`](./core/svg-helpers.js) — Precision coordinate rounding (`f`) and root `<svg>` XML assembly (`wrapSVG`).

### Pattern Module Layer *(Framework-Agnostic)*
* [`patterns/index.js`](./patterns/index.js) — Central Pattern Registry mapping pattern keys to module exports.
* [`patterns/graph-network.js`](./patterns/graph-network.js) — Proximity-based node and distance-faded edge network.
* [`patterns/truchet.js`](./patterns/truchet.js) — Quarter-circle Truchet arc tiling with radial stroke-width taper.

## Core Logic & Deterministic Data Flow

Every render cycle executes as a pure, unidirectional pipeline. Because random values are derived strictly from an integer seed, adjusting non-seed sliders updates geometry deterministically without reshuffling spatial positions.

```mermaid
flowchart LR
    Reg[patterns/index.js] --> Init[Registry Lookup]
    Init --> UI[Dynamic Slider Builder]
    UI --> State[Active Parameter State]
    State --> Gen[Pure generate Function]
    PRNG[core/prng.js] --> Gen
    Gen --> Wrap[core/svg-helpers.js]
    Wrap --> Output[SVG XML String]
    Output --> Preview[Canvas Preview]
    Output --> Export[Clipboard and SVG File]
```

### Execution Lifecycle
1. **Registry Lookup ([`app.js`](./app.js) & [`patterns/index.js`](./patterns/index.js)):** On initialization, `app.js` reads `PATTERNS` from `patterns/index.js` to populate the `#pattern-select` dropdown.
2. **Schema-Driven UI Construction (`buildControls` in [`app.js`](./app.js)):** Selecting a pattern reads its `params` array (`id`, `label`, `min`, `max`, `step`, `default`), resets the `state` object, and injects range sliders into `#dynamic-controls`.
3. **Seeded Determinism ([`core/prng.js`](./core/prng.js)):** Every pattern initializes `const rand = createPRNG(seed)` inside `generate()`. `Mulberry32` produces identical float sequences `[0, 1)` for a given seed, guaranteeing reproducible layouts across sessions and frameworks.
4. **Vector Assembly ([`core/svg-helpers.js`](./core/svg-helpers.js)):** All numeric attributes are rounded to two decimal places via `f()` and wrapped in `wrapSVG()` with `xmlns="http://w3.org"` and a full-bleed background `<rect>`.
5. **Serialization & Export ([`app.js`](./app.js)):**
   * **Randomize Seed:** Picks an integer (`1–999`), updates `state.seed`, syncs `#param-seed`, and triggers `render()`.
   * **Copy SVG Code:** Writes `currentSVG` directly to `navigator.clipboard` for pasting into Figma or Illustrator.
   * **Download .SVG:** Serializes `currentSVG` into an `image/svg+xml` Blob URL for download.

## Adding a New Pattern (2-Step Workflow)

Extending the studio requires zero edits to [`app.js`](./app.js) or [`index.html`](./index.html).

```mermaid
flowchart LR
    Step1[Create patterns/new-shape.js] --> Step2[Register in patterns/index.js]
    Step2 --> Step3[Auto-Rendered in Sidebar]
```

### Create the Module (`/patterns/<pattern-name>.js`)
Follow the contract established in [`patterns/truchet.js`](./patterns/truchet.js) and [`patterns/graph-network.js`](./patterns/graph-network.js):
* Export `default` with `{ name: string, params: Array<ParamConfig>, generate: Function }`.
* Include `{ id: "seed", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 }` in `params` if using randomness so the global **Randomize Seed** button syncs automatically.
* Keep `generate()` strictly pure (no `document`, `window`, or `Math.random()`) and format all numbers with `f()`.

### Register the Module ([`patterns/index.js`](./patterns/index.js))
Import the new file and add its key to the exported `PATTERNS` dictionary.

## React / Next.js Migration Strategy

Because math and SVG string generation are isolated from DOM manipulation, porting to Next.js requires replacing only the Presentation & State Layer:

| Current Vanilla File | Next.js / React Target | Migration Action |
| :--- | :--- | :--- |
| `core/*` | `src/lib/core/*` | Copy directly with zero modifications. |
| `patterns/*` | `src/lib/patterns/*` | Copy directly with zero modifications. |
| `app.js` | `usePatternState` hook + `<Sidebar />` | Replace imperative DOM loops with React `useState` and `useMemo` reading `PATTERNS[activeKey].params`. |
| `#canvas-container` | `<SvgCanvas svg={svg} />` | Render `svg` string via `dangerouslySetInnerHTML` or download via client Blob handler. |

## GenAI Prompt Context (For Generating New Modules)

Use this system prompt when instructing an LLM to generate a drop-in pattern module that satisfies both the current vanilla studio and future React/Next.js SSR rules:

> You are a generative geometric SVG module author for Shape Studio. Output ONLY a valid ES module file intended for `/patterns/<pattern-name>.js` with no surrounding explanation.
>
> **Imports:**
> * `import { createPRNG } from "../core/prng.js";`
> * `import { f, compoundPath, mergeByBucket, wrapSVG } from "../core/svg-helpers.js";`
>
> **Strict Contract:**
> Export `default` with `{ name, params, generate }`:
> * `params`: array using ONLY these three parameter schemas:
>   * Range: `{ id: "key", type: "range", label: "Label", min: 1, max: 100, step: 1, default: 20 }`
>   * Select: `{ id: "mode", type: "select", label: "Label", options: [{ label: "A", value: "a" }], default: "a" }`
>   * Checkbox: `{ id: "flag", type: "checkbox", label: "Label", default: true }`
>   * Seed (required if using `createPRNG`): `{ id: "seed", type: "range", label: "Random Seed", min: 1, max: 999, step: 1, default: 42 }`
> * `generate({ width = 600, height = 600, bgColor = "#111111", bgAlpha = 1, strokeColor = "#f4f4f0", ...params })`: pure function returning `wrapSVG({ width, height, bgColor, bgAlpha, body })`.
>
> **Rules:**
> * Minimal geometric vector aesthetic (Book of Shapes style—grids, radial interference, isometric wireframes, wave fields, graphs, Truchet tilings).
> * Deterministic output: initialize `createPRNG(seed)` inside `generate()` and never use `Math.random()`.
> * Pure execution: never access `document` or `window` so the module remains React/Next.js SSR-safe.
> * Clean SVG optimization: format all numbers with `f(...)`, hoist shared attributes onto `<g>` tags, pass `bgAlpha` into `wrapSVG()`, and merge repetitive paths via `compoundPath()` or `mergeByBucket()`.

## Future Roadmap

* **Extended Control Types:** Expand `params` schema to support `type: "select"` (dropdowns) and `type: "checkbox"` (toggles) alongside range sliders in [`app.js`](./app.js) and the upcoming React `<Sidebar />`.
* **Graph Upgrades ([`patterns/graph-network.js`](./patterns/graph-network.js)):** Add k-nearest neighbors mode, degree-scaled hub nodes, and curved quadratic Bezier edges.
* **New Pattern Modules:** Concentric broken rings, lens-distorted grids, 2D simplex flow fields, and isometric cube wireframes.
* **SVG Path Optimization:** Merge identical-stroke paths into compound `<path>` elements for smaller file exports.