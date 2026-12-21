# Architecture

## Overview

The project uses modular vanilla HTML, CSS, and JavaScript compiled by a zero-dependency Node script (`scripts/build.mjs`) into one self-contained `index.html`. There are no runtime frameworks, build toolchains, or external network dependencies.

## Data flow

1. `src/data/formations.js` attaches `window.FORMATIONS` (17 formations, each with 11 player coordinates on a 100 x 68 pitch).
2. `src/data/glossary.js` attaches `window.GLOSSARY` (20 plain-English term definitions).
3. `src/data/act1.js` through `act5.js` append episode objects to `window.EPISODES` in reading order (`prologue`, `ch01` to `ch20`, `epilogue`).
4. `src/pitch.js` exposes `window.PitchBoard`, an SVG renderer managing pooled player nodes, nearest-slot morph transitions, arrow trimming, and interactive role inspection.
5. `src/app.js` hydrates saved state from `localStorage` (`itp_state_v1`), renders the cover/episode views, binds replay/puzzle/glossary/modal controls, and manages keyboard navigation.

## Build pipeline

`node scripts/build.mjs` reads `src/template.html`, inlines `src/styles.css`, concatenates the JS modules in dependency order, checks syntax with `vm.Script`, and writes root `index.html`.

## Testing

`node tests/verify.mjs` runs inside a Node `vm` sandbox and checks:

- Built `index.html` exists, has no leftover placeholders, and passes inline JS syntax verification.
- All 22 episodes appear in exact order with valid `formationId` and `unlockFormation` references.
- Every `{{glossary-key}}` token resolves to `window.GLOSSARY`.
- Every puzzle has a unique `id`, at least 2 options, non-empty feedback, and exactly 1 `correct: true` option.
- All pitch coordinates stay within `x: 0..100` and `y: 0..68`.
- Prose rules pass across data modules (no em dashes, en dashes, semicolons, or banned filler words).
