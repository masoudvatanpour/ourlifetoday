import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

// Serve the legacy gym import only after Supabase verifies Studio membership.
// Personal workout entries never pass through this endpoint or Git.
export default async function workout(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const authorization = req.headers.authorization;
  if (req.method !== 'GET' || !authorization?.startsWith('Bearer ')) return res.status(401).end();
  try {
    const result = await fetch(process.env.VITE_SUPABASE_URL + '/rest/v1/studio_access?select=user_id', {
      headers: { authorization, apikey: process.env.VITE_SUPABASE_ANON_KEY },
      redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!result.ok || !(await result.json())?.[0]?.user_id) return res.status(403).end();
    res.setHeader('Content-Type', 'application/json');
    return res.end(await readFile(join(process.cwd(), 'public/workout/data.json')));
  } catch { return res.status(503).end(); }
}
