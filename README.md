# BRASSLINE GP

[![Make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![Rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Wsz-h/brassline-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![Reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Wsz-h/brassline-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A clockwork-harbour kart Grand Prix built as a self-contained browser game. Race three original circuits, master charged drifts, collect six clockwork items, and use stored energy to open the brass shortcuts.

## Play locally

Use Node.js 22.18 or newer. From this directory, start the local static server with `node serve.mjs`, then open `http://127.0.0.1:4173` in a browser. The game and its Three.js module are stored in `game/` and run without network access.

Drive with W/A/S/D or the arrow keys. Hold the left mouse button and drag across the track to steer. Hold Shift while steering to drift, press Space to use an item, press E to take an open shortcut, and press V to change the camera. Escape pauses the race. On touch screens, use the on-screen controls.

## Build the entry folder

Use `MAKEFUN_OUTPUT_DIR=submission node main.ts` for a local build. In the contest runner, `node main.ts` writes `game/`, `screenshots/`, and the official `dossier.json` to `/output`.

The entry uses the make.fun kit's `buildDossier` function. The original kit file is kept at `vendor/makefun-game.ts`.
