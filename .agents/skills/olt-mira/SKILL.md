---
name: olt-mira
description: Maintain the Studio owner’s opt-in live Mira calls, controls and data limits.
---
Keep the bottom-right All Apps launcher and /studio/mira owner-only. Start is the only trigger for SDK, billing or mic. Keep camera and visitor ID off. Disconnect on hide, close, timeout, sign-out and unmount. Restrict read_app by the local selection, current role and row ownership. Do not pass page contents or private credentials. Keep the Nuance key in Supabase Edge secrets. Apply the mira_sessions migration before deploying olt-mira with JWT verification. Six claims per UTC day include failed starts. The five minute duration is requested by the browser, not a server spending guarantee. Run node --test tests/mira.test.js and npm run verify. Check denied mic, audio autoplay recovery, captions and teardown on iOS with an adult owner before expanding.

Use the authenticated client and existing row policies on studio_list, personal_reminders, library_tracker_items and daily_counters. Filtering on owner_id triggers 42501 there. Recheck column grants and row policies on schema changes. Only show allowlisted app labels and safe outcome categories in memory. Never log returned records or provider transcripts.
