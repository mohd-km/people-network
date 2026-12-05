import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { reply } from './engine.js';

const scopeHeader = 'x-chat-scope';

export function chatRoutes(directory) {
  const pending = new Map();

  async function history(file) {
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return [];
    }
  }

  return async function chat(req, res, path, readBody, json) {
    const scope = req.headers[scopeHeader];
    if (typeof scope !== 'string' || !/^[a-f0-9]{32}$/.test(scope)) {
      return json(res, 400, { error: 'A valid browser chat scope is required.' });
    }

    const file = join(directory, scope + '.json');
    if (req.method === 'GET' && path === '/api/chat') {
      return json(res, 200, { messages: await history(file) });
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

    const clear = path === '/api/chat/clear';
    const body = clear ? null : await readBody(req);
    const input = body?.text?.trim?.();
    const target = body?.replyTo;
    if (!clear && (!input || input.length > 20000 || (target != null && typeof target !== 'string'))) {
      return json(res, 400, { error: 'Enter a message of up to 20,000 characters and a valid reply target.' });
    }

    // Only one write runs per browser. A clear waits for earlier sends and deletes their result too.
    const operation = (pending.get(scope) || Promise.resolve()).then(async () => {
      if (clear) {
        await rm(file, { force: true });
        return json(res, 200, { messages: [] });
      }
      const messages = await history(file);
      const byId = new Map(messages.map(message => [message.id, message]));
      const quoted = byId.get(target);
      if (target != null && !quoted) {
        return json(res, 409, { error: 'That message is no longer in this history.' });
      }

      const context = [];
      for (let message = quoted; message && context.length < 12; message = byId.get(message.replyTo)) {
        context.push({ role: message.role, text: message.text.slice(0, 4000) });
      }
      const text = await reply(input, context.reverse());
      const user = { id: randomUUID(), role: 'user', text: input, replyTo: quoted?.id ?? null };
      const assistant = { id: randomUUID(), role: 'assistant', text, replyTo: user.id };
      messages.push(user, assistant);

      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(file + '.tmp', JSON.stringify(messages), { mode: 0o600 });
      await rename(file + '.tmp', file);
      return json(res, 200, { messages });
    });
    const tail = operation.catch(() => {});
    pending.set(scope, tail);
    try {
      return await operation;
    } finally {
      if (pending.get(scope) === tail) pending.delete(scope);
    }
  };
}
