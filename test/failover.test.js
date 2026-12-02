import test from 'node:test';
import assert from 'node:assert/strict';
import { Ledger, failover, configuredProviders } from '../server/providers.js';
test('failover skips a rate-limited provider until its cooldown ends', async () => {
  let now = 1000, attempts = 0; const ledger = new Ledger(() => now);
  const providers = [{ id: 'first', run: async () => { attempts++; const e = Error('rate limit'); e.status = 429; e.retryAfterMs = 5000; throw e; } }, { id: 'second', run: async () => 'done' }];
  assert.equal((await failover(providers, 'note', ledger)).provider, 'second');
  await failover(providers, 'note', ledger); assert.equal(attempts, 1);
  now += 5001; await failover(providers, 'note', ledger); assert.equal(attempts, 2);
});
test('provider order is respected and all errors are reported', async () => {
  assert.deepEqual(configuredProviders({ PROVIDER_ORDER: 'claude, codex,claude,ollama' }).map(p => p.id), ['claude','codex','ollama']);
  await assert.rejects(failover([{id:'one',run:async()=>{throw Error('down')}}], 'note', new Ledger()), /one: down/);
});
