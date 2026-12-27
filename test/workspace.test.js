import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { createAppServer } from '../server/index.js';
import { normalizeRouting, resolveRouting, routingTriggerLabel } from '../server/engine.js';
import {
  SUB_VIEWS,
  addRecord,
  createProject,
  createSampleData,
  deleteProject,
  getProjectWorkspace,
  normalizeWorkspace,
  scopeKeyForProject,
  updateProject
} from '../server/workspace.js';

test('workspace keeps Personal pinned first and supports campaign project CRUD', () => {
  const db = createSampleData();
  assert.equal(db.projects[0].id, 'personal');
  assert.equal(db.projects[0].pinned, true);

  const created = createProject(db, { title: 'Seed Fundraise', summary: 'Investor intros and calls.' });
  assert.equal(created.slug, 'seed-fundraise');
  assert.equal(created.pinned, false);
  assert.equal(scopeKeyForProject(created), 'project:seed-fundraise');
  assert.equal(db.projects[0].id, 'personal');

  const updated = updateProject(db, created.id, { title: 'Seed Round Q2' });
  assert.equal(updated.title, 'Seed Round Q2');

  assert.throws(() => deleteProject(db, 'personal'), /cannot be deleted/i);
  assert.deepEqual(deleteProject(db, created.id), { ok: true });
  assert.equal(db.projects.some(p => p.id === created.id), false);
});

test('workspace scopes the three rows (Messages, Calls, Contacts) per project', () => {
  assert.deepEqual(SUB_VIEWS, ['messages', 'calls', 'contacts']);
  const db = createSampleData();
  const campaign = createProject(db, { title: 'Advisory Campaign', summary: 'Board and advisory leads.' });

  addRecord(db, 'messages', { projectId: campaign.id, title: 'Follow up with Maya', contact: 'Maya', due: 'Today' });
  addRecord(db, 'calls', { projectId: campaign.id, title: 'Intro call with Maya', contact: 'Maya', when: 'Thu 15:00' });
  addRecord(db, 'contacts', { projectId: campaign.id, name: 'Maya Lin', role: 'Founder', circle: 'Advisors', company: 'Orbit', sector: 'Venture' });

  const ws = getProjectWorkspace(db, campaign.slug);
  assert.equal(ws.scopeKey, 'project:advisory-campaign');
  assert.equal(ws.counts.messages, 1);
  assert.equal(ws.counts.calls, 1);
  assert.equal(ws.counts.meetings, undefined);
  assert.equal(ws.counts.roles, undefined);
  assert.equal(ws.counts.contacts, 1);
  assert.equal(ws.counts.total, 3);

  const personalWs = getProjectWorkspace(db, 'personal');
  assert.equal(personalWs.views.contacts.some(c => c.name === 'Maya Lin'), false);

  deleteProject(db, campaign.id);
  for (const view of SUB_VIEWS) {
    assert.equal(db[view].some(item => item.projectId === campaign.id), false);
  }
});

test('normalizeWorkspace migrates legacy CRM files into pinned Personal workspace', () => {
  const legacy = {
    people: [{ id: 'p9', name: 'Taylor', role: 'Engineer', group: 'Shortlist', connections: [] }],
    communication: [
      { id: 'c1', title: 'Send deck', group: 'Follow-ups' },
      { id: 'c2', title: 'Sync call', group: 'Calls' },
      { id: 'c3', title: 'Lunch', group: 'Meetings' }
    ],
    opportunities: [{ id: 'o1', title: 'Staff Engineer', stage: 'Exploring' }]
  };
  const migrated = normalizeWorkspace(legacy);
  assert.equal(migrated.projects[0].id, 'personal');
  assert.equal(migrated.projects[0].pinned, true);
  assert.equal(migrated.messages.length, 1);
  assert.equal(migrated.calls.length, 2);
  assert.equal(migrated.meetings, undefined);
  assert.equal(migrated.roles, undefined);
  assert.equal(migrated.contacts.length, 1);
});

test('Input Engine routing produces clean trigger labels and resolves defaults', () => {
  assert.equal(routingTriggerLabel({ auto: true }), 'Auto');
  assert.equal(routingTriggerLabel({ auto: false, mode: 'fast', node: null }), 'Fast');
  assert.equal(routingTriggerLabel({ auto: false, mode: 'think', node: null }), 'Think');
  assert.equal(routingTriggerLabel({ auto: false, mode: null, node: 'pc' }), 'PC');
  assert.equal(routingTriggerLabel({ auto: false, mode: 'think', node: 'pc' }), 'Think · PC');
  assert.equal(routingTriggerLabel({ auto: false, mode: 'fast', node: 'pc' }), 'Fast · PC');
  assert.equal(routingTriggerLabel({ auto: false, mode: null, node: 'cloud' }), 'Cloud');
  assert.deepEqual(normalizeRouting({ auto: false, mode: null, node: null }), { auto: true, mode: null, node: null });

  const autoComplex = resolveRouting('Compare strategy across these connections', { auto: true });
  assert.equal(autoComplex.label, 'Auto');
  assert.equal(autoComplex.mode, 'think');
  assert.equal(autoComplex.node, 'cloud');

  const explicit = resolveRouting('Short note', { auto: false, mode: 'think', node: 'pc' });
  assert.equal(explicit.label, 'Think · PC');
  assert.equal(explicit.mode, 'think');
  assert.equal(explicit.node, 'pc');
});

test('HTTP API serves project workspaces, scoped chats with scopeKey isolation, and Input Engine routing', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'people-network-http-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const server = await createAppServer({ demo: true, dataDir: dir });
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  t.after(() => new Promise(resolveClose => server.close(resolveClose)));

  const base = `http://127.0.0.1:${server.address().port}`;
  const browserScope = 'd'.repeat(32);

  // Verify project workspace endpoint
  const wsRes = await fetch(`${base}/api/projects/product-roles/workspace`);
  assert.equal(wsRes.status, 200);
  const ws = await wsRes.json();
  assert.equal(ws.scopeKey, 'project:product-roles');
  assert.ok(Array.isArray(ws.views.messages));
  assert.ok(Array.isArray(ws.views.calls));
  assert.equal(ws.views.meetings, undefined);
  assert.equal(ws.views.roles, undefined);
  assert.equal(ws.pulse.length, 3);
  assert.ok(Array.isArray(ws.views.contacts));

  // Send a message in Personal scoped chat with Think · PC routing
  const sendPersonal = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Chat-Scope': browserScope, 'X-Chat-Scope-Key': 'personal' },
    body: JSON.stringify({
      text: 'Share notes with Alex after coffee.',
      scopeKey: 'personal',
      routing: { auto: false, mode: 'think', node: 'pc' }
    })
  });
  assert.equal(sendPersonal.status, 200);
  const personalChat = await sendPersonal.json();
  assert.equal(personalChat.scopeKey, 'personal');
  assert.equal(personalChat.messages.length, 2);
  assert.equal(personalChat.messages[0].routing.label, 'Think · PC');
  assert.equal(personalChat.messages[1].routing.node, 'pc');

  // Send a message in project:product-roles scoped chat
  const sendProject = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Chat-Scope': browserScope, 'X-Chat-Scope-Key': 'project:product-roles' },
    body: JSON.stringify({
      text: 'Prepare two questions for Northstar Studio.',
      scopeKey: 'project:product-roles',
      routing: { auto: true }
    })
  });
  assert.equal(sendProject.status, 200);
  const projectChat = await sendProject.json();
  assert.equal(projectChat.scopeKey, 'project:product-roles');
  assert.equal(projectChat.messages.length, 2);
  assert.equal(projectChat.messages[0].routing.label, 'Auto');

  // Clearing project:product-roles chat does NOT clear personal chat
  const clearProject = await fetch(`${base}/api/chat/clear`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Chat-Scope': browserScope, 'X-Chat-Scope-Key': 'project:product-roles' },
    body: JSON.stringify({ scopeKey: 'project:product-roles' })
  });
  assert.equal(clearProject.status, 200);
  assert.deepEqual((await clearProject.json()).messages, []);

  const personalAfter = await (await fetch(`${base}/api/chat?scopeKey=personal`, {
    headers: { 'X-Chat-Scope': browserScope }
  })).json();
  assert.equal(personalAfter.messages.length, 2);

  // Rejects invalid scopeKey
  const badScope = await fetch(`${base}/api/chat?scopeKey=../escape`, {
    headers: { 'X-Chat-Scope': browserScope }
  });
  assert.equal(badScope.status, 400);
});

test('frontend contains zero native window.confirm, window.alert, or window.prompt dialogs', async () => {
  const files = ['frontend/main.js', 'frontend/chat.js'];
  for (const rel of files) {
    const src = await readFile(resolve(rel), 'utf8');
    assert.equal(/\b(window\.)?(confirm|alert|prompt)\s*\(/.test(src), false, `${rel} should not call native browser dialogs`);
  }
});

test('workspace endpoint groups by company or sector, filters, and serves reply dossiers', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'people-network-groups-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const server = await createAppServer({ demo: true, dataDir: dir });
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
  t.after(() => new Promise(resolveClose => server.close(resolveClose)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const byCompany = await (await fetch(`${base}/api/projects/personal/workspace?group=company`)).json();
  assert.equal(byCompany.grouping, 'company');
  assert.ok(byCompany.groups.messages.every(g => g.label && g.items.length));

  const filtered = await (await fetch(`${base}/api/projects/personal/workspace?q=alex&sector=Design`)).json();
  assert.ok(filtered.groups.messages[0].items.every(i => i.contact === 'Alex Rivera'));

  const dossier = await (await fetch(`${base}/api/messages/msg-1/dossier`)).json();
  assert.equal(dossier.company, 'Studio Loop');
  assert.match(dossier.promised, /summary/i);
  assert.equal((await fetch(`${base}/api/messages/nope/dossier`)).status, 404);
  assert.equal((await fetch(`${base}/api/meetings`)).status, 404);
  assert.equal((await fetch(`${base}/api/path?from=p1&to=p3`)).status, 404);
});
