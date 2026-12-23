---
name: olt-piano-coach
description: "Maintain Studio Piano Coach lessons, keyboard/MIDI, pitch detection, local microphone audio, tempo, note scoring and accessibility."
---

# Piano Coach

Read the repository's [AGENTS.md](../../../AGENTS.md) and use the existing [public-app-review skill](../public-app-review/SKILL.md) before planning and before finishing a material change. This skill adds app-specific engineering guidance; it does not replace the 20-point review. Treat code and migrations at the current revision as authoritative if behavior changes.

## Maintenance workflow

- Start at `src/pages/Piano.jsx`, `src/pages/Piano.css`, `src/lib/piano.js`, `src/lib/pianoAudio.js` and `tests/piano.test.js`. `/studio/piano` mounts practice only after Studio access is confirmed.

- Keep practice local and ephemeral: no recordings, uploads, AI calls or practice-history persistence in the current pilot. Request mic/MIDI only after an explicit gesture; manage permission denial, unsupported browsers and disconnected inputs. Stop listeners/tracks/audio on exercise change, page hide, completion, leaving or stop; avoid pull-to-refresh interrupting a session.

- Test note identification and monophonic pitch/harmonics at supported sample rates. Reject short noise, held/repeated events and MIDI releases; a wrong note must not skip target, finished exercise must not continue scoring. Tempo estimates depend on valid consecutive notes rather than an invented accuracy claim. Preserve keyboard and touch practice, visible focus, progress not conveyed solely by color.

- Run `node --test tests/piano.test.js tests/pull-to-refresh.test.js tests/public-review.test.js`. Exercise on-screen keys, hardware keyboard, permission denied, device disconnect, stop/restart, completion and tab switching. Do not add copyrighted sheet music or personal recordings in public code.

## Finish

Run `npm run verify` on Node 24, update the public review record if evidence or behavior changes, and report verified tests and unresolved deployment or account checks. Work with synthetic data and never publish real personal records, credentials or private assets. Follow the repository's PR/preview workflow; migration/function deployment is separate from a web build.
