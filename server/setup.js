import { readFile, writeFile, chmod } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
let old = ''; try { old = await readFile('.env', 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
if (process.argv.includes('--check')) { console.log('.env: ' + (old ? 'present' : 'not configured')); console.log('Set PROVIDER_ORDER to enable failover; NODES_CONFIG enables remote workers.'); process.exit(0); }
if (!stdin.isTTY) { console.error('Interactive terminal required. Use --check to inspect setup.'); process.exit(1); }
const rl = createInterface({ input: stdin, output: stdout });
try {
  console.log('Leave the order blank to use local rules.');
  const order = (await rl.question('Provider order (example: claude,codex,gemini,agy,openai,ollama): ')).trim();
  if (order && !order.split(',').every(x => ['claude','codex','gemini','agy','openai','anthropic','gemini-api','ollama'].includes(x.trim()))) throw Error('Unsupported provider');
  const nodeFile = (await rl.question('Node configuration file (optional): ')).trim();
  if (/[\r\n]/.test(order + nodeFile)) throw Error('Newlines are not allowed');
  const values = { PROVIDER_ORDER: order, NODES_CONFIG: nodeFile };
  const lines = old.split(/\r?\n/).filter(line => line && !/^(PROVIDER_ORDER|NODES_CONFIG)=/.test(line));
  for (const [key, value] of Object.entries(values)) lines.push(`${key}=${value}`);
  await writeFile('.env', lines.join('\n') + '\n', { mode: 0o600 }); await chmod('.env', 0o600);
  console.log('Saved .env. Add API keys and worker tokens there if needed.');
} finally { rl.close(); }
