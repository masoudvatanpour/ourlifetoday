---
name: olt-dice-roller
description: "Maintain the public Dice Roller, including single-die and multi-dice rolls, die types, hold/release, callouts and the in-memory average chip."
---

# Dice Roller

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/DiceRoller.jsx`, `src/pages/DiceRoller.css`, `src/lib/dice.js`, `src/lib/apps.js` and the public `/dice` route in `src/App.jsx`. Dice Roller is a signed-out family tool in the Public directory group. Do not put it behind Google login, Studio access or Arcade's static game player.

- Keep **1 die** as a first-class choice beside 2–6 dice. Support d4, d6, d8, d10, d12, d20 and d100, defaulting to one d6. Use a single-viewport tabletop: compact `AppHeader`, recessed felt tray with dice and live result, a large **Roll** control under the tray, then Count and Type pills. Render molded ivory pip faces for d6 and sculpted numbered polyhedral SVG faces for the other dice. Animate a short staggered toss unless the visitor prefers reduced motion. Space rolls on desktop when focus is not already on a control. Tapping empty tray background also rolls; a die tap holds or releases and must not roll. Use the shared app header, panels, primary/quiet buttons and tokens.

- Let each die be held or released by tap, click or keyboard, and show **Release all** only while a die is held. Held dice keep their faces on the next roll and show a **Held** badge without shifting the face. If every die is held, disable Roll, label it **All dice held**, and highlight **Release all**. Show the live total, a breakdown when more than one die is in play, and callouts such as Doubles, Snake eyes, Boxcars, Natural 20 and Natural 1. After the first roll, show a subtle `Avg X.X · N rolls` chip with a quiet reset. Do not restore a roll-by-roll history card.

- Keep the running average, holds and totals in page memory only. Reset the chip on request, and reset it when count or die type changes. Do not write rolls to localStorage, an account, analytics or a server. Use `crypto.getRandomValues` rather than `Math.random`. Leave Arcade, private apps and other public routes unchanged.

- Run `node --test tests/dice.test.js tests/arcade.test.js tests/public-review.test.js`. Check signed-out `/dice`, the directory card, single-die and multi-dice rolls, hold/release, all-held guard, average chip reset, keyboard use, reduced motion, and mobile plus desktop layout.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
