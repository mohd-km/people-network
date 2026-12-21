import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatRoutes } from './chat.js';
import { prepare, warmPath } from './engine.js';
import {
  SUB_VIEWS,
  addRecord,
  createEmptyData,
  createProject,
  createSampleData,
  deleteProject,
  deleteRecord,
  getProjectWorkspace,
  normalizeWorkspace,
  updateProject,
  updateRecord
} from './workspace.js';

export async function loadDotEnv(envPath = '.env') {
  try {
    const env = await readFile(envPath, 'utf8');
    for (const line of env.split('\n')) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    }
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

function json(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(obj));
}

async function readBody(req) {
  let s = '';
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 1e6) throw Object.assign(Error('Request too large'), { status: 413 });
  }
  return JSON.parse(s || '{}');
}

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json'
};

export async function createAppServer({ demo = false, dataDir = resolve('data'), distDir = resolve('dist') } = {}) {
  await mkdir(dataDir, { recursive: true });
  const file = resolve(dataDir, demo ? 'demo.json' : 'crm.json');
  let db;
  try {
    db = normalizeWorkspace(JSON.parse(await readFile(file, 'utf8')));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    db = demo ? createSampleData() : createEmptyData();
    await save();
  }

  async function save() {
    const temp = file + '.tmp';
    await writeFile(temp, JSON.stringify(db, null, 2), { mode: 0o600 });
    await rename(temp, file);
  }

  let serial = Promise.resolve();
  function mutate(fn) {
    const operation = serial.then(async () => {
      const result = await fn();
      await save();
      return result;
    });
    serial = operation.catch(() => {});
    return operation;
  }

  const chat = chatRoutes(resolve(dataDir, demo ? 'demo-chat' : 'chat'));

  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://localhost');
      if (req.url.startsWith('/api/')) {
        if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) {
          return json(res, 403, { error: 'Origin rejected' });
        }
        if (u.pathname === '/api/chat' || u.pathname.startsWith('/api/chat/')) {
          return await chat(req, res, u.pathname, readBody, json);
        }
        if (req.method === 'GET' && u.pathname === '/api/health') {
          return json(res, 200, { ok: true, demo });
        }
        if (req.method === 'GET' && u.pathname === '/api/data') {
          return json(res, 200, db);
        }
        if (req.method === 'GET' && u.pathname === '/api/projects') {
          return json(res, 200, { projects: db.projects });
        }

        const wsMatch = u.pathname.match(/^\/api\/projects\/([\w-]+)\/workspace$/);
        if (req.method === 'GET' && wsMatch) {
          const workspace = getProjectWorkspace(db, wsMatch[1]);
          if (!workspace) return json(res, 404, { error: 'Project not found.' });
          return json(res, 200, workspace);
        }

        const projMatch = u.pathname.match(/^\/api\/projects(?:\/([\w-]+))?$/);
        if (projMatch && ['POST', 'PATCH', 'DELETE'].includes(req.method)) {
          const body = req.method === 'DELETE' ? {} : await readBody(req);
          const result = await mutate(() => {
            if (req.method === 'POST') return createProject(db, body);
            if (req.method === 'PATCH') return updateProject(db, projMatch[1], body);
            return deleteProject(db, projMatch[1]);
          });
          return json(res, 200, result);
        }

        if (req.method === 'GET' && u.pathname === '/api/path') {
          const projectId = u.searchParams.get('projectId');
          const pool = projectId && projectId !== 'all'
            ? db.contacts.filter(c => c.projectId === projectId)
            : db.contacts;
          const path = warmPath(pool.length ? pool : db.contacts, u.searchParams.get('from'), u.searchParams.get('to'));
          return json(res, 200, { path });
        }

        if (req.method === 'POST' && u.pathname === '/api/prepare') {
          const b = await readBody(req);
          if (typeof b.text !== 'string' || b.text.length > 20000) {
            return json(res, 400, { error: 'Notes must be text under 20,000 characters' });
          }
          return json(res, 200, await prepare(b.text));
        }

        const viewMatch = u.pathname.match(/^\/api\/(messages|calls|meetings|roles|contacts)(?:\/([\w-]+))?$/);
        if (viewMatch) {
          const view = viewMatch[1];
          const id = viewMatch[2];
          if (req.method === 'GET' && !id) {
            const projectId = u.searchParams.get('projectId');
            const items = projectId ? db[view].filter(x => x.projectId === projectId) : db[view];
            return json(res, 200, { items });
          }
          if (['POST', 'PATCH', 'DELETE'].includes(req.method)) {
            const body = req.method === 'DELETE' ? {} : await readBody(req);
            const result = await mutate(() => {
              if (req.method === 'POST') return addRecord(db, view, body);
              if (req.method === 'PATCH') return updateRecord(db, view, id, body);
              return deleteRecord(db, view, id);
            });
            return json(res, 200, result);
          }
        }

        return json(res, 404, { error: 'Not found' });
      }

      if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed' });
      const pathname = decodeURIComponent(u.pathname);
      const targetPath = resolve(distDir, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!targetPath.startsWith(resolve(distDir) + '/')) return json(res, 403, { error: 'Forbidden' });
      const content = await readFile(targetPath);
      res.writeHead(200, {
        'Content-Type': mimeTypes[extname(targetPath)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(content);
    } catch (e) {
      const status = e.status || (e.code === 'ENOENT' ? 404 : 400);
      json(res, status, { error: e.message });
    }
  });

  return server;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await loadDotEnv();
  const demo = process.argv.includes('--demo');
  const port = Number(process.env.PORT || 3000);
  const server = await createAppServer({ demo });
  server.listen(port, '127.0.0.1', () => {
    console.log(`People Network ready at http://127.0.0.1:${port} (${demo ? 'demo' : 'personal'})`);
  });
}
