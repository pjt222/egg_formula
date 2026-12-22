# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**eggplotr** is a static Vite + Three.js site that visualizes the universal egg shape formula from the paper "Egg and math: introducing a universal formula for egg shape" by Narushin, Romanov & Griffin ([DOI](https://doi.org/10.1111/nyas.14680)). Users adjust egg parameters via sliders and see 3D renderings through multiple visualization modes.

Deployed at: https://pjt222.github.io/egg_formula/

## Running Locally

```bash
npm install
npm run dev      # Development server with HMR
npm run build    # Production build → dist/
npm run preview  # Preview production build
npm test         # Run the Vitest suite
npm run test:browser  # Build, then run the browser tests; once before: npx playwright install --only-shell chromium
```

## Architecture

Static Vite + Three.js single-page app. No R dependency in the build. Cyberpunk design system shared with sibling projects (agent-almanac/viz, multiplex, triple-pendulum).

### Source Files

| File | Role |
|------|------|
| `index.html` | App shell (Vite entry point) |
| `js/app.js` | Entry: init scene, wire controls, mode switching |
| `js/shortcuts.js` | Keyboard shortcut rules: which key press stands for which action, and the remembered off switch for the letter keys (no DOM access) |
| `js/egg-formula.js` | Pure math — port of the Narushin formula from R |
| `js/parameter-hints.js` | Which hints to show for parameters that contradict each other (no DOM access) |
| `js/camera-moves.js` | Where the camera goes for each camera button (no DOM access) |
| `js/view-fit.js` | How far away the camera has to be for the whole egg to fit (no DOM access) |
| `js/egg-description.js` | The text alternative of the 3D view (no DOM access) |
| `js/egg-geometry.js` | Three.js geometry builders (LatheGeometry, Points) |
| `js/scene.js` | Renderer, camera, OrbitControls, lights, resize; the egg group (`clearObjects`, `addObject`), auto-rotate, the camera buttons and the render loop |
| `js/engines.js` | `renderEgg()`: the object for a mode and colouring, and the info overlay |
| `js/materials.js` | One kept material per mode and colouring, so shader programs stay linked |
| `js/palettes.js` | Viridis-family palettes, which of them can be inverted, and vertex colouring by height |
| `js/iridescent.js` | Iridescent material, its thickness map and animation, rainbow colours for points |
| `js/export.js` | JSON export of the parameters and the mesh data |
| `css/style.css` | Cyberpunk design tokens + component styles |
| `tests/egg-formula.test.js` | Vitest: the formula against values from the archived R function, and properties of the profile and the point cloud |
| `tests/defaults.test.js` | Vitest: the sliders start at `DEFAULTS`, and the default egg is as broad as B |
| `tests/parameter-hints.test.js` | Vitest: the hints, and when a negative radius is reported |
| `tests/camera-moves.test.js` | Vitest: direction, limits and target of the camera moves |
| `tests/view-fit.test.js` | Vitest: the camera distance an egg needs to fit in the picture, and that a longer egg looks longer |
| `tests/egg-description.test.js` | Vitest: the text alternative per mode and with the parameters in place |
| `tests/palettes.test.js` | Vitest: palette colours, vertex colouring, which palettes can be inverted, and the palette list against `index.html` |
| `tests/materials.test.js` | Vitest: materials are kept, updated in place and never disposed |
| `tests/shortcuts.test.js` | Vitest: the shortcut rules, with modifier keys, the focus, the hidden Invert button and the off switch with its stored choice, and the mode order against the buttons in `index.html` |
| `tests/engines.test.js` | Vitest: object, material and vertex colours per mode and colouring |
| `tests/scene.test.js` | Vitest: what `clearObjects()` removes and disposes; time step and tumble |
| `tests/iridescent.test.js` | Vitest: scroll and thickness range of the iridescent material over time |
| `tests/export.test.js` | Vitest: export payload |
| `tests/browser/keyboard.browser.js` | Playwright: the keyboard shortcuts, the focus and the off switch in a real browser, which covers the keyboard wiring in `js/app.js` |
| `tests/browser/info-page.browser.js` | Playwright: on four small screens the whole Info page can be reached and the formula box is not squeezed |
| `tests/browser/accessibility.browser.js` | Playwright: names of the controls, the collapsed panel, the text alternative, the status messages and the underlined link |
| `tests/browser/camera.browser.js` | Playwright: the camera buttons from the keyboard, Reset view, that the Info page hides them, and that long and broad eggs fit in the picture |
| `tests/browser/iridescence.browser.js` | Playwright: the pause button of the iridescent animation and the reduced-motion preference |
| `tests/browser/layout.browser.js` | Playwright: the canvas and the Info page follow the panel and the window, everything starts below the header, and the formula fits |
| `tests/browser/open-page.js` | Opens the page for the browser tests, without the outside network and with a box in place of the KaTeX formula |
| `playwright.config.js` | Browser test settings; the tests run against `dist/` |
| `scripts/r-reference-values.R` | Prints the R reference values used in `tests/egg-formula.test.js`; run with `Rscript` from the project root (base R only) |

### Rendering Modes

| Mode | Three.js Implementation | Replaces (Shiny) |
|------|------------------------|-------------------|
| Surface | `LatheGeometry` + `MeshStandardMaterial` | `rgl_persp` (turn3d) |
| Wireframe | `LatheGeometry` + wireframe material | `threejs` scatter |
| Points | `BufferGeometry` + `PointsMaterial` | `rgl` scatter |
| Info | HTML overlay with KaTeX formula | `b.r.a.i.n.` |

### Data Flow

1. `eggProfile()` generates 2D cross-section: `y(x) = Term1(x) * (1 - Term21 * Term22(x))`
2. `createEggSurface()` feeds profile into `THREE.LatheGeometry` (surface of revolution)
3. `createEggPoints()` rotates profile into 3D point cloud via `eggPointCloud()`
4. `renderEgg()` dispatches to the active mode: it rebuilds the geometry and takes the kept material from `eggMaterial()`

### Parameters (from the paper)

Names follow the paper: egg length, maximum breadth, shift of the vertical axis, diameter at one quarter of the egg length. So do the symbols, except that the paper's D<sub>L/4</sub> is written `DL4` in code.

- **L** — egg length (1–20, default 8)
- **w** — shift of the vertical axis: distance between the position of maximum breadth and half-length; labelled "Axis shift" (1–20, default 1)
- **B** — maximum breadth (1–10, default 6)
- **DL4** — the paper's D<sub>L/4</sub>: diameter at one quarter of the egg length from the pointed end (1–10, default 4.5)
- **seq01** — distance between two cross-sections, fraction of L; labelled "Length step" (0.01–0.2, default 0.05)
- **seq02** — angular step in degrees; labelled "Angle step" (1–15, default 2)

The ranges are wider than what makes a consistent egg. Below the four sliders the page shows a hint when w ≥ L/2, B > L, D<sub>L/4</sub> > B, or the formula gives a negative radius, which is drawn as 0.

### Design System

Cyberpunk aesthetic shared with sibling projects:
- Background: `#0a0a0f`
- Accent: `#00f0ff` (cyan)
- Fonts: Orbitron (display), Share Tech Mono (body)
- CRT scanline overlay
- Glassmorphic panels with backdrop blur

## Deployment

GitHub Pages via Actions. Workflow at `.github/workflows/deploy-pages.yml` runs the tests and the build on push to main and deploys `dist/` using Pages artifact upload.

The deploy step is tried up to three times, because right after the upload GitHub's artifact listing can miss the new artifact (`No artifacts named "github-pages"`, [actions/deploy-pages#451](https://github.com/actions/deploy-pages/issues/451)). If a run still fails, start a new one with `gh workflow run deploy-pages.yml --ref main`; re-running the failed one uploads a second artifact, which the action refuses.

`.github/workflows/ci.yml` runs the tests, the build and the browser tests on every pull request; the deployment does not run the browser tests. Both workflows read the Node version from `.nvmrc`.

Dependabot (`.github/dependabot.yml`) checks once a month and keeps at most one version-update pull request open for the npm packages and one for the GitHub Actions, major versions included. It does not update `.nvmrc`. The tests do not judge how the egg looks, so look at the page before merging an update of `three`. The Pages actions run only in the deployment, so watch the deploy run after merging an update of them.

GitHub Settings → Pages → Source: "GitHub Actions"

## Archive

The original R Shiny app is preserved at `archive/shiny/eggplotr/` for reference.

## Session Continuity

If `CONTINUE_HERE.md` exists in the project root, read it at session start. It contains a structured handoff from a prior session: objective, completed work, in-progress state, next steps, and context. Act on it — acknowledge the continuation, summarize prior state, and propose resuming from the Next Steps section. If the file is older than 24 hours, flag this to the user before proceeding. Once it is consumed, archive a copy before deleting it: in the directory named by the nearest `Handoff archive:` line (in this file, a parent directory's `CLAUDE.md`, or `~/.claude/CLAUDE.md`), as `<YYYY-MM-DD>/egg_formula-CONTINUE_HERE.<UTC timestamp, like 2026-12-22T094520Z>.consumed.md`; without such a line, as `CONTINUE_HERE.prev.md` beside it. If the copy fails, keep the file.

## Style Notes

- Default egg color: `#e67e22` (orange)
- 100ms debounce on slider input to prevent excessive geometry rebuilds
- OrbitControls with damping for smooth camera interaction
- The iridescent animation can be paused, and starts paused with `prefers-reduced-motion`. Only this animation follows the preference.
- Animation (tumble, camera auto-rotation, iridescent scroll) advances by the time since the previous frame, at most 0.1 s per frame. The camera's damping, which also eases the auto-rotation in and out, is still applied per frame.
