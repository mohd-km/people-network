import http from 'node:http';
import os from 'node:os';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { configuredProviders, failover } from './providers.js';
export function createWorker({ token = process.env.WORKER_TOKEN, maxConcurrency = Number(process.env.WORKER_CONCURRENCY || 1), execute = prompt => failover(configuredProviders(), prompt).then(r => r.result) } = {}) {
  if (!token) throw Error('WORKER_TOKEN is required');
  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1) throw Error('Invalid worker concurrency');
  let running = 0;
  return http.createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
    const a = Buffer.from(req.headers.authorization || ''), b = Buffer.from(`Bearer ${token}`);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return send(401, { error: 'Unauthorized' });
    if (req.method === 'GET' && req.url === '/health') return send(200, { healthy: true, freeBytes: os.freemem(), totalBytes: os.totalmem(), running, maxConcurrency });
    if (req.method !== 'POST' || req.url !== '/run') return send(404, { error: 'Not found' });
    if (running >= maxConcurrency) return send(503, { error: 'Worker is at capacity' });
    running++;
    try { let body = ''; for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 1024 * 1024) return send(413, { error: 'Request too large' }); } const job = JSON.parse(body); if (typeof job.prompt !== 'string' || !job.prompt.trim() || job.prompt.length > 25000) return send(400, { error: 'Invalid prompt' }); send(200, { result: await execute(job.prompt) }); }
    catch (e) { send(500, { error: e.message }); } finally { running--; }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { for (const line of (await readFile('.env', 'utf8')).split(/\r?\n/)) { const m = line.match(/^([A-Z_]+)=(.*)$/); if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim(); } } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const worker = createWorker(); worker.listen(Number(process.env.WORKER_PORT || 8787), process.env.WORKER_HOST || '127.0.0.1', () => console.log('Worker ready'));
}
