---
name: olt-finglish
description: Maintain private Persian-to-Finglish dictation, editable result, clipboard, spelling preferences and bounded AI conversion.
---

Read AGENTS.md and the public-app-review, app-shell and agent-integration skills before work.

- Route /finglish requires a signed-in session. Directory card is privateOnly and account-keyed. Maintain the exact OAuth return allowlist. The generic source bundle must never contain private messages or dictionary records.
- The browser microphone starts only on explicit interaction. MediaRecorder stops on cancellation, unmount or hiding the page. Recordings are ephemeral and bounded to 45 seconds or 1.2 MB. Stop & convert is the deliberate upload action. Typed text, including keyboard dictation, remains available if permission is denied.
- Supabase olt-finglish authenticates the user and reserves the existing administrator-granted AI quota for each upstream call; audio costs two calls, text one. Never expose API secrets, retain raw input in logs or enable history. Use a supported transcription model and preserve mixed Persian/English text, not translation. Do not auto-send, auto-copy or auto-read Messages.
- Explicit saved spelling pairs are scoped by account in local browser storage; they are not synced or automatically learned from messages. Clear individual/all preferences and disclose shared-browser risk. Send only the draft/recording and saved spellings.
- Run node --test tests/finglish.test.js and npm run verify; check denied permission, recording/cancel, clipboard fallback, sign-out, quota rejection and multilingual accuracy on an actual iPhone. Deploy the new Edge Function separately after preview and check API project model access without logging real recordings.
