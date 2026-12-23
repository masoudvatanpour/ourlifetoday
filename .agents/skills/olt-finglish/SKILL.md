---
name: olt-finglish
description: Maintain private Finglish voice-to-text, transliteration, preferences, and quota boundaries.
---

# Finglish

Read AGENTS.md, the public-app-review skill, and the app shell, Studio access and agent integration skills. Finglish is a Studio-only tool, not an English translation service or system keyboard.

- Route: `/studio/finglish`, lazy-loaded after authentication, with Studio membership checked again on entry. Derive the directory card only from the authorized Studio catalog; display it once in My apps immediately after enabled Workouts. Do not add it to the public manifest or duplicate it in My Studio. Preserve the OAuth return allowlist.
- UI: `src/pages/Finglish.jsx` and `Finglish.css`. Tap explicitly to record; Stop & convert sends a recording, while the 45-second timeout only prepares it. Discard and navigation stop all tracks and suppress late callbacks. Text-only input is always available. The result is editable and copied only on explicit request. No automatic send.
- `src/lib/finglishAudio.js` normalizes recorded MP4/WebM to mono PCM16 WAV, maximum 45 seconds at 16 kHz. The server validates the exact WAV header, byte count and sample rate before consuming quota. No unbounded uploads. Audio and message drafts are ephemeral.
- `olt-finglish` authenticates the end-user JWT, rejects anonymous users, checks Studio membership, reserves the existing account-based shared AI quota, accepts bounded text or WAV, and requests transcription (for audio) followed by Latin-letter romanization. No content is persisted server-side. Never log the input or raw provider errors or embed a provider key in the client. Confirm model access and the real-device quality of Persian and mixed English speech before claiming these work.
- Dictionary: at most 40 explicit spelling pairs, browser storage scoped by account; delete individual entries or clear all. It is not training or chat history and does not sync. Preserve the notice and never save message drafts as preferences automatically. Separate accounts require separately provisioned Studio and AI access.
- Deploy the function separately from the frontend, with JWT verification enabled, and test a signed-out request. Validate actual iPhone microphone permissions, recording, deny/cancel, screen hide, editing/copy, and provider availability with synthetic or consented samples. Run `npm run verify`. Update privacy/help and the public review for changes. Apple Shortcuts and native keyboards are future clients, not part of this release.
