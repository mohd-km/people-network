import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  GROUPINGS,
  SUB_VIEWS,
  distinctValues,
  filterItems,
  groupItems,
  normalizeGrouping,
  normalizeView,
  pulseSummary,
  replyDossier
} from '../showcase/network-view.js';

const messages = [
  { id: 'a', name: 'Ana', role: 'Lead', company: 'FinGrid', sector: 'Fintech', context: 'Send the note', done: false },
  { id: 'b', name: 'Raj', role: 'Engineer', company: 'Paylane', sector: 'Fintech', context: 'Reply on pricing', done: true },
  { id: 'c', name: 'Zed', role: 'Fellow', company: 'CivicTech', sector: 'Public Policy', context: 'Book a call', done: false }
];

test('three rows and three groupings only', () => {
  assert.deepEqual(SUB_VIEWS, ['messages', 'calls', 'contacts']);
  assert.deepEqual(GROUPINGS, ['all', 'company', 'sector']);
  assert.equal(normalizeView('meetings'), 'messages');
  assert.equal(normalizeGrouping('flat'), 'all');
});

test('groupItems groups by company and sector, largest group first', () => {
  assert.equal(groupItems(messages, 'all').length, 1);
  assert.equal(groupItems(messages, 'company').length, 3);
  const sectors = groupItems(messages, 'sector');
  assert.deepEqual(sectors.map(g => [g.label, g.items.length]), [['Fintech', 2], ['Public Policy', 1]]);
  assert.deepEqual(groupItems([], 'sector'), []);
});

test('filterItems searches text and combines company and sector filters', () => {
  assert.equal(filterItems(messages, { query: 'pricing' }).length, 1);
  assert.equal(filterItems(messages, { sector: 'Fintech' }).length, 2);
  assert.equal(filterItems(messages, { sector: 'Fintech', company: 'Paylane' }).length, 1);
  assert.equal(filterItems(messages, { query: 'nothing here' }).length, 0);
  assert.deepEqual(distinctValues(messages, 'company'), ['CivicTech', 'FinGrid', 'Paylane']);
});

test('pulseSummary returns exactly three cards', () => {
  const cards = pulseSummary({ messages, calls: [{ company: 'FinGrid', done: false }], contacts: [] });
  assert.deepEqual(cards.map(c => c.id), ['replies', 'calls', 'organisations']);
  assert.deepEqual(cards.map(c => c.value), [2, 1, 3]);
});

test('replyDossier gathers person, organisation, last call and promise', () => {
  const d = replyDossier(messages[0], {
    calls: [{ name: 'Ana', date: 'Mon', context: 'Reliability call' }],
    contacts: [{ name: 'Ana', last: '2d ago' }]
  });
  assert.equal(d.who, 'Ana, Lead');
  assert.equal(d.lastContact, '2d ago');
  assert.equal(d.lastCall, 'Mon: Reliability call');
  assert.equal(d.promised, 'Send the note');
  assert.equal(replyDossier(messages[1]).lastCall, 'No call on record');
});

test('public files carry no stale feature wording or private markers', async () => {
  const files = ['README.md', 'showcase/index.html', 'showcase/app.js', 'frontend/main.js', 'server/workspace.js', 'package.json'];
  const banned = /warm[- ]intro|warm[- ]path|sub-view|Option A|linkedin|mkm-cloud|mkm-pc|agy-|Tier-[12]|Wispr/i;
  for (const rel of files) {
    const text = await readFile(resolve(rel), 'utf8');
    assert.equal(banned.test(text), false, `${rel} contains stale or private wording`);
    assert.equal(/\bMKM\b/.test(text), false, `${rel} contains internal jargon`);
  }
});
