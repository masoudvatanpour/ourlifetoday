---
name: olt-arcade
description: "Add or improve Little Wins Arcade games, game controls, artwork, catalog cards, levels, performance and mobile play."
---

# Little Wins Arcade

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Arcade is the standalone static site `public/games/`, served at `/games/`; the old `/game` redirects there. Inspect `public/games/index.html`, `public/games/player.js`, `public/games/player.css`, `public/games/game-shell.css`, `public/games/dpad.css` and the target game's directory before modifying it. Do not create a competing React route or require auth/backend.

- Catalog each game once with a valid launch path and generic local card art; preserve category shortcuts inside the collapsed Browse categories disclosure, a compact Arcade title and count without redundant type tags, full-screen player, visible accessible exit/back, controls, and layout. Maintain desktop keyboard and mobile touch controls; a movement playfield has one labelled D-pad and a stats row above canvas. Handle pointer cancel, restart, win/loss, pause/unmount, responsive sizing and zoom. Recompute game count in the catalog and `src/lib/apps.js` when adding titles.

- Build original games/assets, not replicas of existing titles. Never include family names, photos, identifying details, story art, trackers, chat prompts, or account information in public assets or fixtures. Keep public game state local and non-sensitive. Keep external requests and dependencies exceptional and review their consent implications.

- Run `node --test tests/arcade.test.js tests/snake.test.js`. Play each affected game through start, movement/touch, success/failure, restart and exit on desktop and narrow mobile; verify no third-party requests and no private records in the static build. Inspect `scripts/check-build.js` for required assets.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

## Parking Practice

- Keep the simulator, button handling and fallback under `public/games/parking/`. The renderer in `src/parking/` is bundled by Vite into `games/parking/view.js` for this game only. The unbuilt static folder and browsers without WebGL 2 use the same simulation in plan view. Retain the local Three.js license alongside the build.
- Its single labelled directional pad is split into two thumb groups for simultaneous steering and pedals. Check cancellation, camera changes, reduced motion, all level starts and return to the catalog. Progress and sound settings last only for the play session.
- Run `node --test tests/parking.test.js`. Update clean input paths when changing obstacles or handling. Verify on the built page as well as the fallback. Refresh the local catalog still from the rendered game if the scene changes.

## Dino Egg Adventure and Guinea Pig Café

- Each game has one reusable canvas and pad. The session logic is in `public/games/quest.js`, input, menus and the playable overhead map in `public/games/adventure.js`, and the optional Three.js renderer in `src/adventures/view.js`. Vite emits `games/world.js`. Preserve direct links, the embedded player and no-WebGL play.
- Run `node --test tests/adventures.test.js` for all eight routes and three shifts. Check camera drag, multi-touch, cancel, map, sound, wrong orders, pause and restart. Refresh the two local scene stills after visual changes.
