---
name: olt-arcade
description: "Add or improve Little Wins Arcade games, game controls, artwork, catalog cards, levels, performance and mobile play."
---

# Little Wins Arcade

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Arcade is the standalone static site `public/games/`, served at `/games/`; the old `/game` redirects there. Inspect `public/games/index.html`, `public/games/player.js`, `public/games/player.css`, `public/games/tokens.css`, `public/games/primitives.css`, `public/games/game-shell.css`, `public/games/dpad.css` and the target game's directory before modifying it. Do not create a competing React route or require auth/backend. Game chrome tokens live in `tokens.css`; shared buttons, HUD, catalog cards, dialogs, press physics and reduced-motion live in `primitives.css`. Load tokens first and primitives last. Keep each game's canvas, board and personality in its own files. Pause `requestAnimationFrame` while the page is hidden or a game is paused in that game's own loop. The unused `loop.js` helper was removed because no title called it. Catalog and Workout share the back bar from `public/back-bar.css`, not a games-only stylesheet.

- Catalog each game once with a valid launch path and generic local card art; preserve category shortcuts inside the collapsed Browse categories disclosure, a compact Arcade title and count without redundant type tags, full-screen player, visible accessible exit/back, controls, and layout. Maintain desktop keyboard and mobile touch controls; a movement playfield has one labelled D-pad and a stats row above canvas. Handle pointer cancel, restart, win/loss, pause/unmount, responsive sizing and zoom. Recompute the game count only in `src/lib/apps.js` when adding titles.

- Build original games/assets, not replicas of existing titles. Never include family names, photos, identifying details, story art, trackers, chat prompts, or account information in public assets or fixtures. Keep public game state local and non-sensitive. Keep external requests and dependencies exceptional and review their consent implications.

- Run `node --test tests/arcade.test.js tests/snake.test.js`. Play each affected game through start, movement/touch, success/failure, restart and exit on desktop and narrow mobile; verify no third-party requests and no private records in the static build. Inspect `scripts/check-build.js` for required assets.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.

## Parking Practice

- Keep the simulator, button handling and fallback under `public/games/parking/`. The renderer in `src/parking/` is bundled by Vite into `games/parking/view.js` for this game only. The unbuilt static folder and browsers without WebGL 2 use the same simulation in plan view. Retain the local Three.js license alongside the build.
- The steering wheel accepts angular drags on the rim and lateral drags on the hub. Release to center. Keep multiple pointer IDs for the wheel and pedals. Check cancellation, camera changes, reduced motion, all level starts and return to the catalog. Progress and sound settings last only for the play session.
- Run `node --test tests/parking.test.js`. Update clean input paths when changing obstacles or handling. Verify on the built page as well as the fallback. Refresh the local catalog still from the rendered game if the scene changes.

## Dino Egg Adventure and Guinea Pig Café

- Each game has one reusable canvas and pad. The session logic is in `public/games/quest.js`, input, menus and the playable overhead map in `public/games/adventure.js`, and the optional Three.js renderer in `src/adventures/view.js`. Vite emits `games/world.js`. Preserve direct links, the embedded player and no-WebGL play.
- Run `node --test tests/adventures.test.js` for all eight routes and three shifts. Check camera drag, multi-touch, cancel, map, sound, wrong orders, pause and restart. Refresh the two local scene stills after visual changes.


## Courts, courses and boards

- Serve the built Arcade. Vite bundles Three.js scenes under `src/arcade/`, the chess.js engine and the optional invite transport. Keep Three.js and chess.js license files in the public build. Test controls and the WebGL fallback separately.
- Keep Basketball and Sailing simulation in their public game folders. Both use the same rules in 3D and plan view. Run `node --test tests/tabletop.test.js` for rules, shots and routes.
- Local board play needs no account or relay. Load the separate Realtime client only after explicit invitation or join. Never pass a session or match key to the server. Do not log invitation URLs. Validate incoming moves against the same rules as local play. Check two separate browser contexts, lost packets, reconnect, a third tab and exit. Use a synthetic relay during development.

## Plush Claw

Keep touch and keyboard input and the plan view in `public/games/claw/`. The same simulation drives the Three.js renderer in `src/arcade/claw.js`. Run `node --test tests/claw.test.js` and check an off-center slip, a clean delivery and replay after the tray empties.

The tray now settles a seeded, randomized two-layer pile before play. Keep gravity, 3-D toy contact, claw segment contacts and the spring/load-based grip shared by both renderers. Do not restore directional instructions, proximity rings or a success-color indicator; a neutral shadow is fine. Tests should include settling after support removal, a clean capture, a marginal slip, misses and a full clear.

The premium machine uses pinned, locally bundled Cannon ES (MIT) in `src/arcade/claw-physics.js`, with shared dimensions in `src/arcade/claw-shapes.js`. Three.js renders the same independent rigid bodies and motorized hinge poses; the plan view uses that same compiled simulation. Do not attach toys to the claw, translate a toy to a target, or allow the motor to override collision constraints. Keep the 120 Hz fixed timestep, finite motor torque and contact regression tests. The toy compound spheres are conservative approximations of fabric; inward visual deformation is not a full soft-body solver. Test chute delivery, misses, slips, crowded penetration, 360-degree camera orbit, camera-relative input, pause/restart, and mobile layout. The engine is packaged with its license and never calls a third-party service.

The 30-second aim clock counts visible, unpaused play time and starts a physical drop at zero; pause and the trophy dialog suspend the clock. The taller cabinet, solid single-piece prongs (pivoting only at the claw head), 22 plushies and glass chute guard share physical and rendered dimensions. Award trophies only from physically delivered toys; anonymous variant counts persist in local browser storage with an explicit Clear collection action and notice. Restart does not clear trophies. No account sync; denied storage falls back to session memory. Test expiry, manual drop, pause, collection reopen/reload and clearing as well as chute delivery.

## Pinball · Solar Rush and Lunar Relay

Keep the fixed-step simulation in public/games/pinball/physics.mjs and the WebGL scene in src/arcade/pinball.js. Use the Vite pinball/view.js entry and the shared player. Test independent pointers, charge cancellation, orbit, warp, multiball drains and score reconciliation with tests/pinball.test.js and a touch device. Only one numeric browser best score per table persists. Keep the existing `solarBest` key and use `lunarBest` for Lunar Relay.

Pinball binds the two flippers by ID in `src/arcade/pinball-controls.js`. Keep Nudge separate. Lane shifts happen once on a press. Exercise the gold launch zone, three distinct stars, timed five-bumper rush, two multiball jackpots plus a ramp or warp return, and the once-only drain bonus. Use the game event kinds in `src/arcade/pinball-audio.js` for local Web Audio effects. Keep audio gesture-initiated, optional, and quiet on mute, pause or hide. Test the visual cues with reduced motion and without audio.

Keep one Arcade card. The base path opens the chooser in `public/games/pinball/tables.js`. The links `?table=solar` and `?table=lunar` load the selected scene in a fresh document. Regenerate local WebP previews from the rendered playfields if they change. Test switching before launch, from pause and after game over, plus Escape and focus return after navigating inside the player.

For Lunar Relay, run `node --test tests/lunar-relay.test.js`. Keep the raised returns and extra flipper in `src/arcade/lunar-relay.js` and the shared scene aligned with the physics layout. Confirm that one right press moves both right flippers and shifts lanes once, both ramps return, and six bumper hits charge the core for a 7,500-point award and 15 seconds of double scoring.

## Arcade play flow

Keep the game count in All Apps only. Keep Browse categories anchored and Memory Match settings below its board. Use the shared player victory cue at successful transitions with a meaningful result available to assistive technology. Keep scores above play and group controls below it in both orientations. Pinball keeps table navigation above and only two independent flippers below.

Chess computer play uses the bundled chess.js rules in a local module worker. Terminate pending replies on undo, reset and online play. Replay the move history to preserve draw rules and validate the reply on the main board. Run the opponent and multiplayer tests together.
