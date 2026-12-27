// Pure helpers for the three-row workspace: grouping, searchable filters, reply dossiers and the Pulse summary.
// No DOM access, so the same logic runs in the browser showcase and in unit tests.

export const SUB_VIEWS = ['messages', 'calls', 'contacts'];
export const GROUPINGS = ['all', 'company', 'sector'];

export function normalizeView(view) {
  return SUB_VIEWS.includes(view) ? view : 'messages';
}

export function normalizeGrouping(mode) {
  return GROUPINGS.includes(mode) ? mode : 'all';
}

function haystack(item) {
  return [item.name, item.title, item.contact, item.role, item.company, item.sector, item.context, item.note, item.circle, item.city]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function filterItems(items, { query = '', company = '', sector = '' } = {}) {
  const q = String(query).trim().toLowerCase();
  return items.filter((item) => {
    if (company && item.company !== company) return false;
    if (sector && item.sector !== sector) return false;
    return !q || haystack(item).includes(q);
  });
}

export function distinctValues(items, field) {
  return [...new Set(items.map((item) => item[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function groupItems(items, mode = 'all') {
  const grouping = normalizeGrouping(mode);
  if (grouping === 'all') return items.length ? [{ key: 'all', label: 'All', items }] : [];
  const field = grouping === 'company' ? 'company' : 'sector';
  const buckets = new Map();
  for (const item of items) {
    const key = item[field] || 'Other';
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(item);
  }
  return [...buckets.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([key, list]) => ({ key, label: key, items: list }));
}

export function replyDossier(message, { calls = [], contacts = [] } = {}) {
  const name = message.name || message.contact || '';
  const person = contacts.find((c) => c.name === name);
  const lastCall = calls.find((c) => (c.name || c.contact) === name);
  const role = message.role || (person && person.role) || '';
  return {
    who: role ? `${name}, ${role}` : name,
    company: message.company || '',
    sector: message.sector || '',
    lastContact: person ? person.last : 'No earlier contact recorded',
    lastCall: lastCall ? `${lastCall.date || lastCall.when}: ${lastCall.context || lastCall.note || lastCall.title}` : 'No call on record',
    promised: message.context || message.note || message.title || '',
  };
}

export function pulseSummary({ messages = [], calls = [], contacts = [] } = {}) {
  const open = (list) => list.filter((item) => !item.done);
  const organisations = new Set([...messages, ...calls, ...contacts].map((item) => item.company).filter(Boolean));
  return [
    { id: 'replies', label: 'Replies waiting', value: open(messages).length, note: 'Messages not yet marked done' },
    { id: 'calls', label: 'Calls ahead', value: open(calls).length, note: 'Scheduled and not yet done' },
    { id: 'organisations', label: 'Organisations', value: organisations.size, note: 'Distinct companies in this workspace' },
  ];
}
