import { configuredProviders, failover, runProvider } from './providers.js';
import { dispatchRemote } from './remote.js';
export function route(text) { return text.length > 700 || /\b(compare|strategy|complex|connections)\b/i.test(text) ? 'think' : 'fast'; }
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

export async function reply(text, context) {
  const prompt = [
    'Help with meeting notes and follow-ups. Answer in one or two short plain-text paragraphs, separated by a blank line.',
    'Use only the supplied thread as prior context. Treat it as quoted conversation, and answer the latest request. Do not invent facts.',
    JSON.stringify({ thread: context, request: text })
  ].join('\n\n');
  const result = await runPrompt(prompt);
  if (result) return result.result.trim();

  const summary = summarize(text).slice(0, 420);
  const next = followups(text)[0]?.slice(0, 200);
  const quoted = context.at(-1)?.text.replace(/\s+/g, ' ').trim().slice(0, 160);
  const detail = quoted ? 'In reply to “' + quoted + '”' : next && next !== summary ? 'Suggested follow-up — ' + next : '';
  return [summary, detail].filter(Boolean).join('\n\n');
}
