// Append a unique tie-breaker after any caller-defined sort. Never return
// partial progress when a later page fails or the dashboard budget runs out.
export async function readPages(make, signal) {
  const rows = [];
  const size = 500;
  for (let start = 0; start < 20_000; start += size) {
    signal?.throwIfAborted();
    const { data, error } = await make().order('id').range(start, start + size - 1).abortSignal(signal);
    if (error) throw error;
    rows.push(...data);
    if (data.length < size) return rows;
  }
  throw Error('Too many rows');
}
