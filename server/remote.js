import { readFile } from 'node:fs/promises';
export async function dispatchRemote(prompt, file = process.env.NODES_CONFIG, env = process.env) {
  if (!file) return null;
  const nodes = JSON.parse(await readFile(file, 'utf8'));
  if (!Array.isArray(nodes)) throw Error('Node configuration must be an array');
  for (const n of nodes) {
    const token = env[n.tokenEnv]; if (!token || !n.url) continue;
    const headers = { authorization: `Bearer ${token}` }; let health;
    try { const r = await fetch(new URL('/health', n.url), { headers, signal: AbortSignal.timeout(5000) }); if (!r.ok) continue; health = await r.json(); } catch { continue; }
    if (!health.healthy || !Number.isFinite(health.freeBytes) || health.freeBytes < (n.minFreeBytes || 0) || !Number.isFinite(health.running) || !Number.isFinite(health.maxConcurrency) || health.running >= Math.min(n.concurrency || 1, health.maxConcurrency)) continue;
    // Do not retry a dispatched job: a timeout does not prove it did not run.
    const r = await fetch(new URL('/run', n.url), { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ prompt }), signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw Error(`Worker returned ${r.status}`);
    const result = (await r.json()).result; if (typeof result !== 'string' || !result.trim()) throw Error('Worker returned an empty result');
    return { provider: `node:${n.id}`, result };
  }
  return null;
}
