# Inverting the Pyramid: Interactive Tactics Book

[![CI](https://github.com/byafnan/inverting-the-pyramid/actions/workflows/ci.yml/badge.svg)](https://github.com/byafnan/inverting-the-pyramid/actions/workflows/ci.yml)

Live site: [https://byafnan.github.io/inverting-the-pyramid/](https://byafnan.github.io/inverting-the-pyramid/)

A playful, visual-first interactive companion inspired by Jonathan Wilson's *Inverting the Pyramid* (2013 revised US edition). All 22 episodes (Prologue, Chapters 1 to 20, and Epilogue) are rewritten in short, plain-English story beats paired with an animated SVG tactics board.

It runs completely offline from one self-contained `index.html` file and works smoothly on desktop, tablet, and phone.

## What is inside

- **22 bite-sized episodes** grouped into 5 tactical acts (1863 to 2013).
- **Interactive SVG tactics board** that smoothly morphs formations (`1-1-8` through `4-3-3` false nine), shows passing and pressing arrows, and explains every player role on tap.
- **Step-by-step match replays** for classic tactical shifts including Hungary 6-3 England, Grande Inter's Catenaccio, Total Football, Sacchi's Milan, and Guardiola's false nine.
- **26 "Be the Manager" puzzles** with instant plain-English feedback.
- **3 reading layers**: witty main story beats, tap-to-peek glossary tooltips (26 terms), and expandable Coach's Deep Cut notes.
- **Formation Cabinet, badges, light/dark mode, and Reset progress** stored locally in your browser via `localStorage` (`itp_state_v1`).

## How to open locally

Double-click `index.html` in any modern browser. No server or install is needed.

## Build and test

Requires Node.js 18+.

```bash
node scripts/build.mjs
node tests/verify.mjs
```

`scripts/build.mjs` compiles `src/` into the single root `index.html` and validates JavaScript syntax. `tests/verify.mjs` checks all 22 episodes, formation IDs, glossary references, coordinates, puzzle structure, prose rules, and repository cleanliness.

## Repository layout

- `index.html` : compiled self-contained interactive book (ready for offline use or static hosting)
- `src/template.html` : semantic page shell and modals
- `src/styles.css` : Matchday Programme (light) and Floodlight Night (dark) themes
- `src/pitch.js` : SVG pitch engine, smooth formation morphing, arrows, and player inspection
- `src/app.js` : navigation, local progress state, glossary popovers, replays, puzzles, and theme toggle
- `src/data/formations.js` : 17 tactical shapes with coordinates and role duties
- `src/data/glossary.js` : 26 beginner-friendly football terms
- `src/data/act1.js` to `act5.js` : all 22 episodes
- `scripts/build.mjs` : zero-dependency bundler
- `tests/verify.mjs` : automated validation suite
- `docs/architecture.md` : technical notes and data schema

## Credit

This is an original, rewritten interactive companion inspired by Jonathan Wilson's *Inverting the Pyramid: The History of Soccer Tactics*. No prose from the published book is reproduced.

© Afnan Amirruddin. All rights reserved. Shared for viewing and learning.
