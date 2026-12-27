import { randomUUID } from 'node:crypto';
import { groupItems, filterItems, normalizeGrouping, pulseSummary, replyDossier } from '../showcase/network-view.js';

export const SUB_VIEWS = ['messages', 'calls', 'contacts'];

export const PERSONAL_PROJECT = Object.freeze({
  id: 'personal',
  slug: 'personal',
  title: 'Personal',
  pinned: true,
  summary: 'Everyday personal circles, mentors, friends, and catch-ups.'
});

export function slugify(value) {
  const slug = String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'project';
}

export function scopeKeyForProject(project) {
  if (!project || project.id === 'personal' || project.slug === 'personal') return 'personal';
  return `project:${slugify(project.slug || project.title)}`;
}

export function createEmptyData() {
  return {
    projects: [{ ...PERSONAL_PROJECT }],
    messages: [],
    calls: [],
    contacts: []
  };
}

export function createSampleData() {
  return {
    projects: [
      { ...PERSONAL_PROJECT },
      {
        id: 'proj-product-roles',
        slug: 'product-roles',
        title: 'Product & Research Roles',
        pinned: false,
        summary: 'Exploring senior product research and design systems roles through trusted conversations.'
      },
      {
        id: 'proj-community-workshop',
        slug: 'community-workshop',
        title: 'Community Workshop',
        pinned: false,
        summary: 'Co-organizing a hands-on local-first tools session with fellow builders.'
      }
    ],
    messages: [
      {
        id: 'msg-1',
        projectId: 'personal',
        title: 'Share reading notes with Alex',
        contact: 'Alex Rivera',
        company: 'Studio Loop',
        sector: 'Design',
        due: 'Today',
        note: 'Send the two-paragraph summary from the design roundtable.',
        done: false
      },
      {
        id: 'msg-2',
        projectId: 'proj-product-roles',
        title: 'Thank Sam for the intro',
        contact: 'Sam Lee',
        company: 'Northstar Studio',
        sector: 'Research',
        due: 'Tomorrow',
        note: 'Follow up after the research lead introduction and share portfolio link.',
        done: false
      },
      {
        id: 'msg-3',
        projectId: 'proj-community-workshop',
        title: 'Confirm workshop outline with Jordan',
        contact: 'Jordan Kim',
        company: 'Local-First Collective',
        sector: 'Community',
        due: 'Thu',
        note: 'Share the 45-minute agenda and confirm demo laptop setup.',
        done: false
      }
    ],
    calls: [
      {
        id: 'call-1',
        projectId: 'personal',
        title: 'Catch up with Alex Rivera',
        contact: 'Alex Rivera',
        company: 'Studio Loop',
        sector: 'Design',
        when: 'Tomorrow, 16:00',
        note: 'Compare notes on personal knowledge workflows and studio projects.',
        done: false
      },
      {
        id: 'call-2',
        projectId: 'proj-product-roles',
        title: 'Intro call with Northstar Studio',
        contact: 'Sam Lee',
        company: 'Northstar Studio',
        sector: 'Research',
        when: 'Fri, 11:00',
        note: '25-minute conversation on research scope and team cadence.',
        done: false
      }
    ],
    contacts: [
      {
        id: 'p1',
        projectId: 'personal',
        name: 'Alex Rivera',
        role: 'Product designer',
        circle: 'Shortlist',
        company: 'Studio Loop',
        sector: 'Design',
        note: 'Met at the local-first design circle.',
        last: '2 days ago'
      },
      {
        id: 'p2',
        projectId: 'proj-product-roles',
        name: 'Sam Lee',
        role: 'Research lead, Northstar Studio',
        circle: 'Research peers',
        company: 'Northstar Studio',
        sector: 'Research',
        note: 'Leads the product research team.',
        last: '1 week ago'
      },
      {
        id: 'p3',
        projectId: 'proj-community-workshop',
        name: 'Jordan Kim',
        role: 'Founder, Local-First Collective',
        circle: 'Builders',
        company: 'Local-First Collective',
        sector: 'Community',
        note: 'Organizes monthly builder workshops.',
        last: '3 weeks ago'
      }
    ]
  };
}

export function sortProjects(projects) {
  return [...projects].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (a.id === 'personal') return -1;
    if (b.id === 'personal') return 1;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
}

export function normalizeWorkspace(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const projects = Array.isArray(input.projects)
    ? input.projects.map(p => ({
        id: String(p.id || randomUUID()),
        slug: p.id === 'personal' ? 'personal' : slugify(p.slug || p.title),
        title: String(p.title || 'Untitled project').trim().slice(0, 120),
        pinned: p.id === 'personal' ? true : Boolean(p.pinned),
        summary: String(p.summary || '').trim().slice(0, 400)
      }))
    : [];

  if (!projects.some(p => p.id === 'personal')) {
    projects.unshift({ ...PERSONAL_PROJECT });
  }

  const validProjectIds = new Set(projects.map(p => p.id));
  const ensureProjectId = id => (validProjectIds.has(id) ? id : 'personal');

  const messages = Array.isArray(input.messages)
    ? input.messages.map(item => ({ ...item, projectId: ensureProjectId(item.projectId) }))
    : [];
  const calls = Array.isArray(input.calls)
    ? input.calls.map(item => ({ ...item, projectId: ensureProjectId(item.projectId) }))
    : [];
  const contacts = Array.isArray(input.contacts)
    ? input.contacts.map(item => ({
        ...item,
        projectId: ensureProjectId(item.projectId)
      }))
    : [];

  // Migrate legacy CRM collections if present and new views are empty. Meetings fold into Calls.
  if (!messages.length && !calls.length && Array.isArray(input.communication)) {
    for (const item of input.communication) {
      const group = String(item.group || '').toLowerCase();
      const normalized = {
        id: item.id || randomUUID(),
        projectId: 'personal',
        title: item.title || 'Note',
        note: item.note || '',
        done: Boolean(item.done)
      };
      if (group === 'calls') calls.push(normalized);
      else if (group === 'meetings') calls.push(normalized);
      else messages.push(normalized);
    }
  }
  if (!contacts.length && Array.isArray(input.people)) {
    for (const item of input.people) {
      contacts.push({
        id: item.id || randomUUID(),
        projectId: 'personal',
        name: item.name || 'Contact',
        role: item.role || '',
        circle: item.group || 'Contacts',
        note: item.note || ''
      });
    }
  }

  return {
    projects: sortProjects(projects),
    messages,
    calls,
    contacts
  };
}

export function getProjectCounts(db, projectId) {
  const counts = {};
  let total = 0;
  for (const view of SUB_VIEWS) {
    const count = (db[view] || []).filter(item => item.projectId === projectId).length;
    counts[view] = count;
    total += count;
  }
  counts.total = total;
  return counts;
}

export function getProjectWorkspace(db, projectIdOrSlug, options = {}) {
  const key = String(projectIdOrSlug || 'personal').trim().toLowerCase();
  const project = db.projects.find(p => p.id.toLowerCase() === key || p.slug.toLowerCase() === key);
  if (!project) return null;

  const views = {};
  const counts = {};
  let total = 0;
  for (const view of SUB_VIEWS) {
    const items = (db[view] || []).filter(item => item.projectId === project.id);
    views[view] = items;
    counts[view] = items.length;
    total += items.length;
  }
  counts.total = total;

  const grouping = normalizeGrouping(options.group);
  const filter = { query: options.q || '', company: options.company || '', sector: options.sector || '' };
  const groups = {};
  for (const view of SUB_VIEWS) {
    groups[view] = groupItems(filterItems(views[view], filter), grouping);
  }

  return {
    project,
    scopeKey: scopeKeyForProject(project),
    views,
    counts,
    grouping,
    groups,
    pulse: pulseSummary(views)
  };
}

export function getReplyDossier(db, messageId) {
  const message = db.messages.find(item => item.id === messageId);
  if (!message) throw Object.assign(Error('Not found.'), { status: 404 });
  const calls = db.calls.filter(item => item.projectId === message.projectId);
  return replyDossier(message, { calls, contacts: db.contacts });
}

export function createProject(db, input = {}) {
  const title = String(input.title ?? '').trim().slice(0, 120);
  if (!title) throw Object.assign(Error('Project title is required.'), { status: 400 });
  const baseSlug = slugify(input.slug || title);
  let slug = baseSlug;
  let suffix = 2;
  while (db.projects.some(p => p.slug === slug)) {
    slug = `${baseSlug}-${suffix++}`;
  }
  const project = {
    id: `proj-${slug}`,
    slug,
    title,
    pinned: false,
    summary: String(input.summary ?? '').trim().slice(0, 400)
  };
  db.projects = sortProjects([...db.projects, project]);
  return project;
}

export function updateProject(db, id, patch = {}) {
  const project = db.projects.find(p => p.id === id);
  if (!project) throw Object.assign(Error('Project not found.'), { status: 404 });
  if (patch.title !== undefined) {
    const title = String(patch.title).trim().slice(0, 120);
    if (!title) throw Object.assign(Error('Project title cannot be empty.'), { status: 400 });
    project.title = title;
  }
  if (patch.summary !== undefined) {
    project.summary = String(patch.summary).trim().slice(0, 400);
  }
  if (patch.pinned !== undefined && project.id !== 'personal') {
    project.pinned = Boolean(patch.pinned);
  }
  db.projects = sortProjects(db.projects);
  return project;
}

export function deleteProject(db, id) {
  const idx = db.projects.findIndex(p => p.id === id);
  if (idx < 0) throw Object.assign(Error('Project not found.'), { status: 404 });
  if (db.projects[idx].id === 'personal' || db.projects[idx].pinned) {
    throw Object.assign(Error('The pinned Personal workspace cannot be deleted.'), { status: 400 });
  }
  db.projects.splice(idx, 1);
  for (const view of SUB_VIEWS) {
    db[view] = (db[view] || []).filter(item => item.projectId !== id);
  }
  return { ok: true };
}

export function addRecord(db, view, input = {}) {
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown view.'), { status: 404 });
  const projectId = db.projects.some(p => p.id === input.projectId) ? input.projectId : 'personal';
  const base = {
    id: randomUUID(),
    projectId,
    note: String(input.note ?? '').trim().slice(0, 2000)
  };
  let item;
  if (view === 'contacts') {
    const name = String(input.name ?? input.title ?? '').trim().slice(0, 120);
    if (!name) throw Object.assign(Error('Contact name is required.'), { status: 400 });
    item = {
      ...base,
      name,
      role: String(input.role ?? '').trim().slice(0, 120),
      circle: String(input.circle ?? 'Contacts').trim().slice(0, 80),
      company: String(input.company ?? '').trim().slice(0, 120),
      sector: String(input.sector ?? '').trim().slice(0, 80)
    };
  } else {
    const title = String(input.title ?? '').trim().slice(0, 160);
    if (!title) throw Object.assign(Error('Title is required.'), { status: 400 });
    item = { ...base, title };
    item.contact = String(input.contact ?? '').trim().slice(0, 120);
    item.company = String(input.company ?? '').trim().slice(0, 120);
    item.sector = String(input.sector ?? '').trim().slice(0, 80);
    if (view === 'messages') item.due = String(input.due ?? '').trim().slice(0, 60);
    else item.when = String(input.when ?? '').trim().slice(0, 60);
    item.done = Boolean(input.done);
  }
  db[view].push(item);
  return item;
}

export function updateRecord(db, view, id, patch = {}) {
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown view.'), { status: 404 });
  const list = db[view];
  const idx = list.findIndex(item => item.id === id);
  if (idx < 0) throw Object.assign(Error('Not found.'), { status: 404 });
  const next = { ...list[idx], ...patch, id };
  if (next.projectId && !db.projects.some(p => p.id === next.projectId)) {
    next.projectId = list[idx].projectId;
  }
  list[idx] = next;
  return next;
}

export function deleteRecord(db, view, id) {
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown view.'), { status: 404 });
  const list = db[view];
  const idx = list.findIndex(item => item.id === id);
  if (idx < 0) throw Object.assign(Error('Not found.'), { status: 404 });
  list.splice(idx, 1);
  return { ok: true };
}
