import { configuredProviders, failover, runProvider } from './providers.js';
import { dispatchRemote } from './remote.js';
export function route(text) { return text.length > 700 || /\b(compare|strategy|complex|connections)\b/i.test(text) ? 'think' : 'fast'; }
export function summarize(text) { return text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean).slice(0,3).join(' '); }
export function followups(text) { return text.split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(s=>/\b(follow up|send|share|schedule|check|remind|connect|introduce)\b/i.test(s)); }
export function warmPath(people, from, to) { const ids=new Map(people.map(p=>[p.id,p])); if(!ids.has(from)||!ids.has(to)) return []; const queue=[[from]], seen=new Set([from]); while(queue.length){const path=queue.shift(), last=path.at(-1); if(last===to)return path.map(id=>ids.get(id).name); for(const next of ids.get(last).connections||[])if(ids.has(next)&&!seen.has(next)){seen.add(next);queue.push([...path,next]);}} return []; }
export async function prepare(text, provider = process.env.LLM_PROVIDER) {
  const prompt = 'Summarize these meeting notes concisely and list possible follow-ups. Do not invent facts.\n\n' + text;
  const order = process.env.PROVIDER_ORDER;
  if (!provider && !order && !process.env.NODES_CONFIG) return { summary: summarize(text), followups: followups(text), route: route(text), source: 'local rules' };
  let result = await dispatchRemote(prompt);
  if (!result) {
    const providers = order ? configuredProviders() : provider ? [{ id: provider, run: p => runProvider(provider === 'gemini' ? 'gemini-api' : provider, p) }] : [];
    if (!providers.length) throw Error('No available worker or configured provider');
    result = await failover(providers, prompt);
  }
  return { summary: result.result, followups: followups(text), route: route(text), source: result.provider };
}
