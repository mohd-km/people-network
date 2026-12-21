import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { diagnose, reply, resolveRouting } from './engine.js';

const scopeHeader = 'x-chat-scope';
const scopeKeyHeader = 'x-chat-scope-key';
const scopeKeyPattern = /^[a-z0-9][a-z0-9:_-]{0,63}$/i;
const maxText = 20000;
const maxFiles = 5;
const maxFileText = 20000;
const textTypes = /^(text\/|application\/(json|csv)$)/;

export function parseScopeKey(raw) {
  if (raw == null || raw === '') return null;
  const value = String(raw).trim();
  if (!scopeKeyPattern.test(value)) {
    throw Object.assign(Error('Invalid chat scopeKey. Use letters, numbers, colons, hyphens, or underscores.'), { status: 400 });
  }
  return value.toLowerCase();
}

// Attachments travel as metadata. Text files (txt, md, csv, json) also carry their contents.
export function cleanAttachments(list) {
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > maxFiles) throw Object.assign(Error(`Attach up to ${maxFiles} files at a time.`), { status: 400 });
  return list.map(item => {
    const name = String(item?.name ?? '').trim().slice(0, 200);
    if (!name) throw Object.assign(Error('Each attachment needs a file name.'), { status: 400 });
    const type = String(item.type ?? '').slice(0, 100);
    const size = Number.isFinite(item.size) && item.size >= 0 ? Math.round(item.size) : 0;
    const text = typeof item.text === 'string' && textTypes.test(type) ? item.text.slice(0, maxFileText) : undefined;
    return text === undefined ? { name, type, size } : { name, type, size, text };
  });
}

function promptText(message) {
  const files = (message.attachments || []).map(file =>
    file.text ? `Attached file ${file.name}:\n${file.text}` : `Attached file ${file.name} (${file.type || 'unknown type'}, not read as text)`);
  return [message.text, ...files].join('\n\n');
}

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

  // Build the quoted branch for a user message, oldest first.
  function contextFor(user, byId) {
    const context = [];
    for (let message = byId.get(user.replyTo); message && context.length < 12; message = byId.get(message.replyTo)) {
      context.push({ role: message.role, text: message.text.slice(0, 4000) });
    }
    return context.reverse();
  }

  // Ask for an answer to one user message and place it right after that message.
  async function answer(messages, user, scopeKey) {
    const byId = new Map(messages.map(message => [message.id, message]));
    const old = messages.findIndex(message => message.role === 'assistant' && message.replyTo === user.id);
    if (old >= 0) messages.splice(old, 1);
    try {
      const options = {};
      if (scopeKey) options.scopeKey = scopeKey;
      if (user.routing) options.routing = user.routing;
      const text = await reply(promptText(user), contextFor(user, byId), options);
      user.status = 'delivered';
      delete user.error;
      const assistantMessage = { id: randomUUID(), role: 'assistant', text, replyTo: user.id };
      if (user.routing) assistantMessage.routing = user.routing;
      messages.splice(messages.indexOf(user) + 1, 0, assistantMessage);
      return true;
    } catch (error) {
      user.status = 'failed';
      user.error = String(error.message || 'The assistant did not answer.').slice(0, 500);
      return false;
    }
  }

  return async function chat(req, res, path, readBody, json) {
    const scope = req.headers[scopeHeader];
    if (typeof scope !== 'string' || !/^[a-f0-9]{32}$/.test(scope)) {
      return json(res, 400, { error: 'A valid browser chat scope is required.' });
    }

    const reqUrl = req.url ? new URL(req.url, 'http://localhost') : null;
    const queryScopeKey = reqUrl?.searchParams.get('scopeKey');
    const headerScopeKey = req.headers[scopeKeyHeader];

    if (req.method === 'GET' && path === '/api/chat') {
      let scopeKey;
      try {
        scopeKey = parseScopeKey(headerScopeKey ?? queryScopeKey);
      } catch (error) {
        return json(res, error.status || 400, { error: error.message });
      }
      const file = scopeKey
        ? join(directory, `${scope}__${scopeKey.replace(/[^a-z0-9_-]/g, '_')}.json`)
        : join(directory, scope + '.json');
      const messages = await history(file);
      return json(res, 200, scopeKey ? { scopeKey, messages } : { messages });
    }
    if (req.method === 'GET' && path === '/api/chat/diagnose') {
      return json(res, 200, await diagnose());
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed' });

    const action = { '/api/chat': 'send', '/api/chat/clear': 'clear', '/api/chat/edit': 'edit', '/api/chat/retry': 'retry' }[path];
    if (!action) return json(res, 404, { error: 'Not found' });
    const body = action === 'clear' ? (await readBody(req).catch(() => ({}))) : await readBody(req);

    let scopeKey;
    try {
      scopeKey = parseScopeKey(body?.scopeKey ?? headerScopeKey ?? queryScopeKey);
    } catch (error) {
      return json(res, error.status || 400, { error: error.message });
    }

    const file = scopeKey
      ? join(directory, `${scope}__${scopeKey.replace(/[^a-z0-9_-]/g, '_')}.json`)
      : join(directory, scope + '.json');
    const lockKey = `${scope}::${scopeKey ?? ''}`;

    const input = body?.text?.trim?.();
    const target = body?.replyTo;
    if ((action === 'send' || action === 'edit') && (!input || input.length > maxText)) {
      return json(res, 400, { error: 'Enter a message of up to 20,000 characters.' });
    }
    if (target != null && typeof target !== 'string') return json(res, 400, { error: 'Choose a valid message to reply to.' });
    if ((action === 'edit' || action === 'retry') && typeof body?.id !== 'string') return json(res, 400, { error: 'Choose a message.' });
    const clientId = typeof body?.clientMessageId === 'string' ? body.clientMessageId.slice(0, 80) : undefined;
    const routing = body?.routing ? resolveRouting(input || '', body.routing) : undefined;

    let attachments;
    try {
      attachments = action === 'send' ? cleanAttachments(body.attachments) : undefined;
    } catch (error) {
      return json(res, error.status || 400, { error: error.message });
    }

    // Only one write runs per browser + scopeKey. A clear waits for earlier sends and deletes their result too.
    const operation = (pending.get(lockKey) || Promise.resolve()).then(async () => {
      if (action === 'clear') {
        await rm(file, { force: true });
        return json(res, 200, scopeKey ? { scopeKey, messages: [] } : { messages: [] });
      }
      const messages = await history(file);
      const byId = new Map(messages.map(message => [message.id, message]));
      let user;

      if (action === 'send') {
        // A repeated send with the same client ID is a retry, never a duplicate.
        user = clientId && messages.find(message => message.role === 'user' && message.clientMessageId === clientId);
        if (user?.status === 'delivered') return json(res, 200, scopeKey ? { scopeKey, messages } : { messages });
        if (!user) {
          if (target != null && !byId.has(target)) return json(res, 409, { error: 'That message is no longer in this history.' });
          user = { id: randomUUID(), role: 'user', text: input, replyTo: target ?? null, createdAt: new Date().toISOString() };
          if (clientId) user.clientMessageId = clientId;
          if (attachments.length) user.attachments = attachments;
          if (routing) user.routing = routing;
          messages.push(user);
        }
      } else {
        user = byId.get(body.id);
        if (!user || user.role !== 'user') return json(res, 409, { error: 'That message is no longer in this history.' });
        if (action === 'retry' && user.status !== 'failed') return json(res, 200, scopeKey ? { scopeKey, messages } : { messages });
        if (action === 'edit') {
          user.text = input;
          user.edited = true;
          if (routing) user.routing = routing;
        }
      }

      const ok = await answer(messages, user, scopeKey);
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(file + '.tmp', JSON.stringify(messages), { mode: 0o600 });
      await rename(file + '.tmp', file);
      const payload = scopeKey ? { scopeKey, messages } : { messages };
      return ok ? json(res, 200, payload) : json(res, 502, { error: user.error, ...payload });
    });
    const tail = operation.catch(() => {});
    pending.set(lockKey, tail);
    try {
      return await operation;
    } finally {
      if (pending.get(lockKey) === tail) pending.delete(lockKey);
    }
  };
}
