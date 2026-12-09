import { runCli } from './cli-runner.js';

// Cooldowns live for the lifetime of the process and are shared between requests.
export class Ledger {
  constructor(now = Date.now) { this.now = now; this.until = new Map(); }
  available(id) { return (this.until.get(id) || 0) <= this.now(); }
  cooldown(id, ms = 60000) { this.until.set(id, this.now() + ms); }
}
export const ledger = new Ledger();
export const cliProviders = ['claude', 'codex', 'gemini', 'agy'];
export const apiProviders = ['openai', 'anthropic', 'gemini-api', 'ollama'];
export async function failover(providers, prompt, cooldowns = ledger) {
  const errors = [];
  for (const provider of providers) {
    if (!cooldowns.available(provider.id)) { errors.push(`${provider.id}: cooling down`); continue; }
    try { const result = await provider.run(prompt); if (!result?.trim()) throw Error('Empty response'); return { provider: provider.id, result }; }
    catch (e) { errors.push(`${provider.id}: ${e.message}`); if (e.status === 429 || /rate.?limit|quota exceeded|too many requests/i.test(e.message)) cooldowns.cooldown(provider.id, e.retryAfterMs ?? 60000); }
  }
  throw new Error(`All providers failed: ${errors.join('; ')}`);
}
export function configuredProviders(env = process.env) {
  const order = (env.PROVIDER_ORDER || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return [...new Set(order)].map(id => ({ id, run: prompt => runProvider(id, prompt, env) }));
}
export async function runProvider(id, prompt, env = process.env) {
  if (cliProviders.includes(id)) return runCli(prompt, id);
  if (id === 'cli') return runCli(prompt, env.LLM_CLI);
  const key = env[id === 'gemini-api' ? 'GEMINI_API_KEY' : `${id.toUpperCase()}_API_KEY`] || env.LLM_API_KEY;
  if (id !== 'ollama' && !key) throw Error(`Set ${id.toUpperCase()}_API_KEY`);
  let url, body; const headers = { 'content-type': 'application/json' };
  if (id === 'openai') { url = 'https://api.openai.com/v1/chat/completions'; headers.authorization = `Bearer ${key}`; body = { model: env.OPENAI_MODEL || env.LLM_MODEL || 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] }; }
  else if (id === 'anthropic') { url = 'https://api.anthropic.com/v1/messages'; headers['x-api-key'] = key; headers['anthropic-version'] = '2023-06-01'; body = { model: env.ANTHROPIC_MODEL || env.LLM_MODEL || 'claude-3-5-haiku-latest', max_tokens: 700, messages: [{ role: 'user', content: prompt }] }; }
  else if (id === 'gemini-api') { url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL || 'gemini-2.0-flash')}:generateContent`; headers['x-goog-api-key'] = env.GEMINI_API_KEY || key; body = { contents: [{ parts: [{ text: prompt }] }] }; }
  else if (id === 'ollama') { url = (env.OLLAMA_URL || 'http://127.0.0.1:11434') + '/api/chat'; body = { model: env.OLLAMA_MODEL || env.LLM_MODEL || 'llama3.2', stream: false, messages: [{ role: 'user', content: prompt }] }; }
  else throw Error(`Unsupported provider: ${id}`);
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  if (!response.ok) { const e = Error(`Provider returned ${response.status}`); e.status = response.status; const h = response.headers.get('retry-after'); if (h) { const n = Number(h); const delay = Number.isFinite(n) ? n * 1000 : Date.parse(h) - Date.now(); if (Number.isFinite(delay)) e.retryAfterMs = Math.max(0, delay); } throw e; }
  const j = await response.json(); return j.choices?.[0]?.message?.content || j.content?.[0]?.text || j.candidates?.[0]?.content?.parts?.[0]?.text || j.message?.content || '';
}
