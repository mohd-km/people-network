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

test('chat supports attachments, edit sent, delivery status, diagnose, and retry', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'network-chat-extra-'));
  t.after(() => rm(directory, { recursive: true, force: true }));

  const route = chatRoutes(directory);
  const scope = 'c'.repeat(32);
  let shouldFail = false;
  const seen = [];
  const provider = createServer(async (req, res) => {
    if (req.url === '/api/tags') {
      res.end(JSON.stringify({ models: [] }));
      return;
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const prompt = JSON.parse(raw).messages[0].content;
    seen.push(JSON.parse(prompt.split('\n\n').at(-1)));
    if (shouldFail) {
      res.writeHead(503);
      res.end('provider unavailable');
      return;
    }
    res.end(JSON.stringify({ message: { content: 'Reply #' + seen.length } }));
  });
  await new Promise(resolve => provider.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => provider.close(resolve)));

  const originalEnv = process.env;
  process.env = { ...originalEnv, PROVIDER_ORDER: 'ollama', OLLAMA_URL: 'http://127.0.0.1:' + provider.address().port };
  delete process.env.NODES_CONFIG;
  t.after(() => { process.env = originalEnv; });

  async function send({ method = 'POST', path = '/api/chat', body } = {}) {
    return route({ method, headers: { 'x-chat-scope': scope } }, null, path, async () => body,
      (_res, status, value) => ({ status, ...value }));
  }

  // Send with text and binary attachments plus clientMessageId idempotency
  const attached = await send({
    body: {
      text: 'Review these notes.',
      clientMessageId: 'msg-1',
      attachments: [
        { name: 'agenda.md', type: 'text/markdown', size: 22, text: 'Discuss roadmap next.' },
        { name: 'chart.png', type: 'image/png', size: 1024 }
      ]
    }
  });
  assert.equal(attached.status, 200);
  assert.equal(attached.messages[0].status, 'delivered');
  assert.equal(attached.messages[0].attachments.length, 2);
  assert.match(seen[0].request, /Attached file agenda\.md:\nDiscuss roadmap next\./);
  assert.match(seen[0].request, /Attached file chart\.png \(image\/png, not read as text\)/);

  // Repeated send with same clientMessageId does not duplicate
  const dup = await send({ body: { text: 'Review these notes.', clientMessageId: 'msg-1' } });
  assert.equal(dup.status, 200);
  assert.equal(dup.messages.length, 2);
  assert.equal(seen.length, 1);

  // Edit sent replaces the paired assistant reply in place
  const edited = await send({ path: '/api/chat/edit', body: { id: attached.messages[0].id, text: 'Updated notes.' } });
  assert.equal(edited.status, 200);
  assert.equal(edited.messages.length, 2);
  assert.equal(edited.messages[0].text, 'Updated notes.');
  assert.equal(edited.messages[0].edited, true);
  assert.equal(edited.messages[1].text, 'Reply #2');

  // Failed delivery records failed status and error, then Retry recovers
  shouldFail = true;
  const failed = await send({ body: { text: 'Will fail first.', clientMessageId: 'msg-2' } });
  assert.equal(failed.status, 502);
  const failedMsg = failed.messages.at(-1);
  assert.equal(failedMsg.status, 'failed');
  assert.ok(failedMsg.error);

  const diag = await send({ method: 'GET', path: '/api/chat/diagnose' });
  assert.equal(diag.status, 200);
  assert.equal(Array.isArray(diag.checks), true);

  shouldFail = false;
  const retried = await send({ path: '/api/chat/retry', body: { id: failedMsg.id } });
  assert.equal(retried.status, 200);
  assert.equal(retried.messages.at(-2).status, 'delivered');
  assert.equal(retried.messages.at(-1).role, 'assistant');

  // Rejects more than 5 attachments
  const tooMany = await send({
    body: {
      text: 'Too many files',
      attachments: Array.from({ length: 6 }, (_, i) => ({ name: `f${i}.txt`, type: 'text/plain', size: 1 }))
    }
  });
  assert.equal(tooMany.status, 400);
});
