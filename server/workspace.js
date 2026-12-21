import { randomUUID } from 'node:crypto';

export const SUB_VIEWS = ['messages', 'calls', 'meetings', 'roles', 'contacts'];

export const PERSONAL_PROJECT = Object.freeze({
  id: 'personal',
  slug: 'personal',
  title: 'Personal',
  pinned: true,
  summary: 'Everyday personal circles, mentors, friends, and warm introduction paths.'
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
    meetings: [],
    roles: [],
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
        summary: 'Exploring senior product research and design systems roles through warm introductions.'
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
        due: 'Today',
        note: 'Send the two-paragraph summary from the design roundtable.',
        done: false
      },
      {
        id: 'msg-2',
        projectId: 'proj-product-roles',
        title: 'Thank Sam for the intro',
        contact: 'Sam Lee',
        due: 'Tomorrow',
        note: 'Follow up after the research lead introduction and share portfolio link.',
        done: false
      },
      {
        id: 'msg-3',
        projectId: 'proj-community-workshop',
        title: 'Confirm workshop outline with Jordan',
        contact: 'Jordan Kim',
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
        when: 'Tomorrow, 16:00',
        note: 'Compare notes on personal knowledge workflows and studio projects.',
        done: false
      },
      {
        id: 'call-2',
        projectId: 'proj-product-roles',
        title: 'Intro call with Northstar Studio',
        contact: 'Sam Lee',
        when: 'Fri, 11:00',
        note: '25-minute conversation on research scope and team cadence.',
        done: false
      }
    ],
    meetings: [
      {
        id: 'meet-1',
        projectId: 'personal',
        title: 'Research circle coffee',
        contact: 'Alex Rivera',
        when: 'Next Tue, 18:00',
        note: 'Small group exchanging notes on humane personal software.',
        done: false
      },
      {
        id: 'meet-2',
        projectId: 'proj-community-workshop',
        title: 'Venue walk-through with Jordan',
        contact: 'Jordan Kim',
        when: 'Next Thu, 17:30',
        note: 'Check seating, projector adapter, and quiet recording corner.',
        done: false
      }
    ],
    roles: [
      {
        id: 'role-1',
        projectId: 'proj-product-roles',
        title: 'Principal Product Researcher',
        org: 'Northstar Studio',
        stage: 'Warm Intro',
        note: 'Review the role brief and prepare two case study questions.'
      },
      {
        id: 'role-2',
        projectId: 'proj-community-workshop',
        title: 'Workshop Co-Host',
        org: 'Local-First Collective',
        stage: 'Discussing',
        note: 'Outline a 60-minute collaborative session with live demos.'
      },
      {
        id: 'role-3',
        projectId: 'personal',
        title: 'Independent Design Advisory',
        org: 'Early-Stage Collective',
        stage: 'Watching',
        note: 'Keep on watchlist for next quarter collaborations.'
      }
    ],
    contacts: [
      {
        id: 'p1',
        projectId: 'personal',
        name: 'Alex Rivera',
        role: 'Product designer',
        circle: 'Shortlist',
        note: 'Met at the local-first design circle.',
        connections: ['p2']
      },
      {
        id: 'p2',
        projectId: 'proj-product-roles',
        name: 'Sam Lee',
        role: 'Research lead, Northstar Studio',
        circle: 'Research peers',
        note: 'Bridge to the product research team.',
        connections: ['p1', 'p3']
      },
      {
        id: 'p3',
        projectId: 'proj-community-workshop',
        name: 'Jordan Kim',
        role: 'Founder, Local-First Collective',
        circle: 'Builders',
        note: 'Organizes monthly builder workshops.',
        connections: ['p2']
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
  const meetings = Array.isArray(input.meetings)
    ? input.meetings.map(item => ({ ...item, projectId: ensureProjectId(item.projectId) }))
    : [];
  const roles = Array.isArray(input.roles)
    ? input.roles.map(item => ({ ...item, projectId: ensureProjectId(item.projectId) }))
    : [];
  const contacts = Array.isArray(input.contacts)
    ? input.contacts.map(item => ({
        ...item,
        projectId: ensureProjectId(item.projectId),
        connections: Array.isArray(item.connections) ? item.connections : []
      }))
    : [];

  // Migrate legacy 3-tab CRM collections if present and new views are empty
  if (!messages.length && !calls.length && !meetings.length && Array.isArray(input.communication)) {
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
      else if (group === 'meetings') meetings.push(normalized);
      else messages.push(normalized);
    }
  }
  if (!roles.length && Array.isArray(input.opportunities)) {
    for (const item of input.opportunities) {
      roles.push({
        id: item.id || randomUUID(),
        projectId: 'personal',
        title: item.title || 'Role',
        stage: item.stage || 'Exploring',
        note: item.note || ''
      });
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
        note: item.note || '',
        connections: Array.isArray(item.connections) ? item.connections : []
      });
    }
  }

  return {
    projects: sortProjects(projects),
    messages,
    calls,
    meetings,
    roles,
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

export function getProjectWorkspace(db, projectIdOrSlug) {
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

  return {
    project,
    scopeKey: scopeKeyForProject(project),
    views,
    counts
  };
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
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown sub-view.'), { status: 404 });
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
      connections: Array.isArray(input.connections)
        ? input.connections.map(s => String(s).trim()).filter(Boolean)
        : []
    };
  } else {
    const title = String(input.title ?? '').trim().slice(0, 160);
    if (!title) throw Object.assign(Error('Title is required.'), { status: 400 });
    item = { ...base, title };
    if (view === 'roles') {
      item.org = String(input.org ?? '').trim().slice(0, 120);
      item.stage = String(input.stage ?? 'Exploring').trim().slice(0, 60);
    } else {
      item.contact = String(input.contact ?? '').trim().slice(0, 120);
      if (view === 'messages') item.due = String(input.due ?? '').trim().slice(0, 60);
      else item.when = String(input.when ?? '').trim().slice(0, 60);
      item.done = Boolean(input.done);
    }
  }
  db[view].push(item);
  return item;
}

export function updateRecord(db, view, id, patch = {}) {
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown sub-view.'), { status: 404 });
  const list = db[view];
  const idx = list.findIndex(item => item.id === id);
  if (idx < 0) throw Object.assign(Error('Not found.'), { status: 404 });
  const next = { ...list[idx], ...patch, id };
  if (next.projectId && !db.projects.some(p => p.id === next.projectId)) {
    next.projectId = list[idx].projectId;
  }
  if (view === 'contacts' && patch.connections !== undefined) {
    next.connections = Array.isArray(patch.connections)
      ? patch.connections.map(s => String(s).trim()).filter(Boolean)
      : [];
  }
  list[idx] = next;
  return next;
}

export function deleteRecord(db, view, id) {
  if (!SUB_VIEWS.includes(view)) throw Object.assign(Error('Unknown sub-view.'), { status: 404 });
  const list = db[view];
  const idx = list.findIndex(item => item.id === id);
  if (idx < 0) throw Object.assign(Error('Not found.'), { status: 404 });
  list.splice(idx, 1);
  return { ok: true };
}
