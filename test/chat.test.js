import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chatRoutes } from '../server/chat.js';

test('chat carries only the quoted branch and clears only the requesting browser', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'network-chat-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const route = chatRoutes(directory);
  const scope = 'a'.repeat(32);
  const otherScope = 'b'.repeat(32);
  const prompts = [];
  const provider = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const prompt = JSON.parse(raw).messages[0].content;
    prompts.push(JSON.parse(prompt.split('\n\n').at(-1)));
    res.end(JSON.stringify({ message: { content: 'A short answer.' } }));
  });
  await new Promise(resolve => provider.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => provider.close(resolve)));
  const originalEnv = process.env;
  process.env = { ...originalEnv, PROVIDER_ORDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:' + provider.address().port };
  delete process.env.NODES_CONFIG;
  t.after(() => { process.env = originalEnv; });

  async function send({ method = 'POST', path = '/api/chat', body, browser = scope } = {}) {
    return route({ method, headers: { 'x-chat-scope': browser } }, null, path, async () => body,
      (_res, status, value) => ({ status, ...value }));
  }

  const first = await send({ body: { text: 'Plan a workshop.' } });
  assert.equal(first.status, 200);
  assert.deepEqual(prompts[0].thread, []);
  const [user, answer] = first.messages;
  await send({ body: { text: 'Prepare for a second meeting.' } });
  assert.deepEqual(prompts[1].thread, []);

  const followup = await send({ body: { text: 'What should I ask?', replyTo: answer.id } });
  assert.deepEqual(prompts[2].thread, [
    { role: 'user', text: user.text },
    { role: 'assistant', text: answer.text }
  ]);
  assert.equal(followup.messages.at(-2).replyTo, answer.id);

  assert.equal((await send({ body: { text: 'Cannot read this quote', replyTo: user.id }, browser: otherScope })).status, 409);
  await send({ body: { text: 'Other browser' }, browser: otherScope });
  assert.deepEqual(await send({ path: '/api/chat/clear' }), { status: 200, messages: [] });
  assert.deepEqual((await send({ method: 'GET' })).messages, []);
  assert.equal((await send({ method: 'GET', browser: otherScope })).messages[0].text, 'Other browser');
});
