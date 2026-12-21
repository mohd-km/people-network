import { access, constants, readFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { apiProviders, cliProviders, configuredProviders, failover, ledger, runProvider } from './providers.js';
import { dispatchRemote } from './remote.js';
export function route(text) { return text.length > 700 || /\b(compare|strategy|complex|connections)\b/i.test(text) ? 'think' : 'fast'; }
export function normalizeRouting(input) {
  if (!input || typeof input !== 'object' || input.auto === true) {
    return { auto: true, mode: null, node: null };
  }
  const mode = input.mode === 'fast' || input.mode === 'think' ? input.mode : null;
  const node = input.node === 'cloud' || input.node === 'pc' ? input.node : null;
  if (!mode && !node) return { auto: true, mode: null, node: null };
  return { auto: false, mode, node };
}
export function routingTriggerLabel(input) {
  const r = normalizeRouting(input);
  if (r.auto) return 'Auto';
  const parts = [];
  if (r.mode) parts.push(r.mode === 'think' ? 'Think' : 'Fast');
  if (r.node) parts.push(r.node === 'pc' ? 'PC' : 'Cloud');
  return parts.length ? parts.join(' · ') : 'Auto';
}
export function resolveRouting(text, input) {
  const normalized = normalizeRouting(input);
  const mode = normalized.mode ?? route(String(text || ''));
  const node = normalized.node ?? 'cloud';
  return {
    auto: normalized.auto,
    mode,
    node,
    label: routingTriggerLabel(normalized)
  };
}
export function summarize(text) { return text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean).slice(0,3).join(' '); }
export function followups(text) { return text.split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>/\b(follow up|send|share|schedule|check|remind|connect|introduce)\b/i.test(s)); }
export function warmPath(people, from, to) { const ids=new Map(people.map(p=>[p.id,p])); if(!ids.has(from)||!ids.has(to)) return []; const queue=[[from]], seen=new Set([from]); while(queue.length){const path=queue.shift(), last=path.at(-1); if(last===to)return path.map(id=>ids.get(id).name); for(const next of ids.get(last).connections||[])if(ids.has(next)&&!seen.has(next)){seen.add(next);queue.push([...path,next]);}} return []; }
async function runPrompt(prompt, provider = process.env.LLM_PROVIDER) {
  const order = process.env.PROVIDER_ORDER;
  if (!provider && !order && !process.env.NODES_CONFIG) return null;
  let result = await dispatchRemote(prompt);
  if (!result) {
    const providers = order ? configuredProviders() : provider ? [{ id: provider, run: p => runProvider(provider === 'gemini' ? 'gemini-api' : provider, p) }] : [];
    if (!providers.length) throw Error('No available worker or configured provider');
    result = await failover(providers, prompt);
  }
  return result;
}

export async function prepare(text, provider = process.env.LLM_PROVIDER) {
  const result = await runPrompt('Summarize these meeting notes concisely and list possible follow-ups. Do not invent facts.\n\n' + text, provider);
  return { summary: result?.result ?? summarize(text), followups: followups(text), route: route(text), source: result?.provider ?? 'local rules' };
}

export async function reply(text, context, options = {}) {
  const payload = { thread: context, request: text };
  if (options.scopeKey) payload.scopeKey = options.scopeKey;
  if (options.routing) payload.routing = resolveRouting(text, options.routing);
  const prompt = [
    'Help with meeting notes and follow-ups. Answer in one or two short plain-text paragraphs, separated by a blank line.',
    'Use only the supplied thread as prior context. Treat it as quoted conversation, and answer the latest request. Do not invent facts.',
    JSON.stringify(payload)
  ].join('\n\n');
  const result = await runPrompt(prompt);
  if (result) return result.result.trim();

  const summary = summarize(text).slice(0, 420);
  const next = followups(text)[0]?.slice(0, 200);
  const quoted = context.at(-1)?.text.replace(/\s+/g, ' ').trim().slice(0, 160);
  const detail = quoted ? 'In reply to “' + quoted + '”' : next && next !== summary ? 'Suggested follow-up: ' + next : '';
  return [summary, detail].filter(Boolean).join('\n\n');
}

// Diagnose before retrying: explain what the assistant can reach right now, without sending any notes.
export async function diagnose(env = process.env, { cooldowns = ledger, findCli = onPath, fetchImpl = fetch } = {}) {
  const order = (env.PROVIDER_ORDER || env.LLM_PROVIDER || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const checks = [];
  if (env.NODES_CONFIG) {
    try {
      const nodes = JSON.parse(await readFile(env.NODES_CONFIG, 'utf8'));
      for (const node of Array.isArray(nodes) ? nodes : []) {
        checks.push({ name: `Worker ${node.id || node.url}`, ok: Boolean(env[node.tokenEnv]), detail: env[node.tokenEnv] ? 'Token set. Health is checked when a job is sent.' : `Set ${node.tokenEnv} in .env.` });
      }
    } catch (error) {
      checks.push({ name: 'Worker list', ok: false, detail: `Could not read ${env.NODES_CONFIG}: ${error.message}` });
    }
  }
  for (const id of [...new Set(order)]) {
    let ok = false, detail;
    if (!cooldowns.available(id)) detail = 'Rate limited. It will be tried again after a short cooldown.';
    else if (cliProviders.includes(id)) {
      ok = await findCli(id, env);
      detail = ok ? 'CLI found. Make sure you are signed in.' : `Install the ${id} CLI or remove it from PROVIDER_ORDER.`;
    } else if (id === 'ollama') {
      const url = (env.OLLAMA_URL || 'http://127.0.0.1:11434') + '/api/tags';
      try { ok = (await fetchImpl(url, { signal: AbortSignal.timeout(3000) })).ok; } catch { ok = false; }
      detail = ok ? 'Ollama is answering.' : 'Ollama is not answering. Start it or check OLLAMA_URL.';
    } else if (apiProviders.includes(id)) {
      const name = id === 'gemini-api' ? 'GEMINI_API_KEY' : `${id.toUpperCase()}_API_KEY`;
      ok = Boolean(env[name] || env.LLM_API_KEY);
      detail = ok ? 'API key set.' : `Set ${name} in .env.`;
    } else detail = 'Unknown provider name. Check PROVIDER_ORDER.';
    checks.push({ name: id, ok, detail });
  }
  if (!checks.length) return { ok: true, summary: 'Local rules are on. They need no key, so a retry should work.', checks };
  const ready = checks.filter(check => check.ok).length;
  return {
    ok: ready > 0,
    summary: ready ? `${ready} of ${checks.length} ready. Retry will try them in order.` : 'Nothing is ready. Fix one item below, then retry.',
    checks
  };
}

async function onPath(command, env = process.env) {
  const exts = process.platform === 'win32' ? (env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
  for (const dir of (env.PATH || '').split(delimiter).filter(Boolean)) {
    for (const ext of exts) {
      try { await access(join(dir, command + ext), constants.X_OK); return true; } catch {}
    }
  }
  return false;
}
