import { createChat, formatRouteLabel } from './chat.js';

// Personal Network and People Graph: 100% browser-side project-centric interactive showcase
const state = {
  activeProjectId: 'personal',
  activeView: 'messages',
  pathFrom: 'mohammed',
  pathTo: 'rohan',
  projects: [
    {
      id: 'personal',
      slug: 'personal',
      title: 'Personal',
      pinned: true,
      summary: 'Everyday circles, mentors, coffee catch-ups, and warm introduction paths.',
    },
    {
      id: 'proj-ai-roles',
      slug: 'ai-systems-roles',
      title: 'AI Systems Roles',
      pinned: false,
      summary: 'Founding and staff applied AI systems roles explored through trusted bridges.',
    },
    {
      id: 'proj-collabs',
      slug: 'open-source-collabs',
      title: 'Open-Source Collabs',
      pinned: false,
      summary: 'Reproducible agent benchmarks, civic voice pilots, and developer tool sessions.',
    },
    {
      id: 'proj-advisory',
      slug: 'seed-advisory',
      title: 'Seed & Advisory',
      pinned: false,
      summary: 'Early-stage founder conversations and local-first developer tooling positioning.',
    },
  ],
  messages: [
    {
      id: 'm1',
      projectId: 'personal',
      name: 'Ananya Rao',
      role: 'Product Lead, FinGrid',
      date: 'Due Today',
      pillClass: 'badge-violet',
      context: 'Send the two-paragraph architecture note we discussed over coffee.',
      done: false,
    },
    {
      id: 'm2',
      projectId: 'proj-ai-roles',
      name: 'Meera Nair',
      role: 'Co-founder, Fieldwork',
      date: 'Mon, 8 Dec',
      pillClass: 'badge-sky',
      context: 'Follow up on the 3-month architecture sprint scope after her Munich trip.',
      done: false,
    },
    {
      id: 'm3',
      projectId: 'proj-collabs',
      name: 'Karthik Iyer',
      role: 'Systems Engineer, CloudScale',
      date: 'Thu, 4 Dec',
      pillClass: 'badge-amber',
      context: 'Share the benchmark numbers on single-node SQLite sync and trace format.',
      done: false,
    },
    {
      id: 'm4',
      projectId: 'proj-advisory',
      name: 'Nadia Patel',
      role: 'Partner, Seed Fund',
      date: 'Next Wed',
      pillClass: 'badge-violet',
      context: 'Send a concise two-line intro note after Meera connects us.',
      done: false,
    },
  ],
  calls: [
    {
      id: 'c1',
      projectId: 'proj-collabs',
      name: 'Dr. Vikram Sen',
      role: 'Research Lab Director',
      date: 'Tomorrow, 16:00 IST',
      pillClass: 'badge-sky',
      context: '25-min call on evaluation benchmarks for multi-agent handoffs.',
      done: false,
    },
    {
      id: 'c2',
      projectId: 'personal',
      name: 'Zoya Khan',
      role: 'Policy Fellow, CivicTech',
      date: 'Sat, 6 Dec, 11:30 IST',
      pillClass: 'badge-emerald',
      context: 'Informal catch-up on public-interest AI tooling and open-source governance.',
      done: false,
    },
    {
      id: 'c3',
      projectId: 'proj-ai-roles',
      name: 'Ananya Rao',
      role: 'Product Lead, FinGrid',
      date: 'Next Mon, 15:00 IST',
      pillClass: 'badge-violet',
      context: 'Technical call on approval gates and reliability for FinGrid Core.',
      done: false,
    },
  ],
  meetings: [
    {
      id: 'mt1',
      projectId: 'personal',
      name: 'Rohan Mehta',
      role: 'Staff Engineer, Payments',
      date: 'Next Tue, 18:00 IST',
      pillClass: 'badge-emerald',
      context: 'Coffee near Indiranagar to compare notes on local-first developer tools.',
      done: false,
    },
    {
      id: 'mt2',
      projectId: 'proj-advisory',
      name: 'Nadia Patel',
      role: 'Partner, Seed Fund',
      date: 'Last Week',
      pillClass: 'badge-amber',
      context: 'Brief panel Q&A after the builder meetup; Meera offered to connect us.',
      done: true,
    },
    {
      id: 'mt3',
      projectId: 'proj-collabs',
      name: 'Dr. Vikram Sen',
      role: 'Research Lab Director',
      date: 'Next Fri, 11:00 IST',
      pillClass: 'badge-sky',
      context: 'Working session on the open handoff benchmark schema.',
      done: false,
    },
  ],
  roles: [
    {
      id: 'o1',
      projectId: 'proj-ai-roles',
      category: 'Roles',
      title: 'Founding AI Systems Engineer',
      org: 'Fieldwork Labs',
      stage: 'Warm Intro',
      bridge: 'Bridge: Meera Nair',
      detail: 'Small team building offline-first field agents. Exploring scope for a 3-month architecture sprint.',
    },
    {
      id: 'o2',
      projectId: 'proj-ai-roles',
      category: 'Roles',
      title: 'Staff Applied AI Architect',
      org: 'FinGrid Core',
      stage: 'Active Chat',
      bridge: 'Bridge: Ananya Rao',
      detail: 'Second technical conversation scheduled next week focusing on reliability and approval gates.',
    },
    {
      id: 'o3',
      projectId: 'proj-collabs',
      category: 'Collaborations',
      title: 'Open Benchmark for Agent Handoffs',
      org: 'IITB Systems Group',
      stage: 'Active Chat',
      bridge: 'Bridge: Dr. Vikram Sen',
      detail: 'Co-authoring a lightweight reproducible test suite for cross-model task continuation.',
    },
    {
      id: 'o4',
      projectId: 'proj-collabs',
      category: 'Collaborations',
      title: 'Civic Voice Accessibility Pilot',
      org: 'CivicTech India',
      stage: 'Researching',
      bridge: 'Bridge: Zoya Khan',
      detail: 'Reviewing latency and privacy requirements for regional language voice intake.',
    },
    {
      id: 'o5',
      projectId: 'personal',
      category: 'Watchlist',
      title: 'Developer Tools Fellowship',
      org: 'Indus Open Grants',
      stage: 'Next Quarter',
      bridge: 'Bridge: Rohan Mehta',
      detail: 'Applications open in February; good fit for the open-source Personal Stack repos.',
    },
    {
      id: 'o6',
      projectId: 'proj-advisory',
      category: 'Watchlist',
      title: 'Enterprise Memory Advisory',
      org: 'Northstar Ventures',
      stage: 'Researching',
      bridge: 'Bridge: Nadia Patel',
      detail: 'Early note on how mid-sized teams adopt local-first agent workflows.',
    },
  ],
  contacts: [
    { id: 'mohammed', projectId: 'personal', name: 'Mohammed (You)', role: 'Builder & Systems Architect', circle: 'Shortlist', city: 'Bengaluru', last: 'Today', x: 90, y: 160 },
    { id: 'ananya', projectId: 'proj-ai-roles', name: 'Ananya Rao', role: 'Product Lead, FinGrid', circle: 'Product & AI Builders', city: 'Bengaluru', last: '2d ago', x: 225, y: 75 },
    { id: 'vikram', projectId: 'proj-collabs', name: 'Dr. Vikram Sen', role: 'Research Lab Director', circle: 'IIT Bombay Alumni', city: 'Mumbai', last: '5d ago', x: 225, y: 160 },
    { id: 'meera', projectId: 'proj-ai-roles', name: 'Meera Nair', role: 'Co-founder, Fieldwork', circle: 'Founders & Operators', city: 'Bengaluru', last: '1w ago', x: 225, y: 245 },
    { id: 'karthik', projectId: 'proj-collabs', name: 'Karthik Iyer', role: 'Systems Engineer, CloudScale', circle: 'IIT Bombay Alumni', city: 'Hyderabad', last: '4d ago', x: 390, y: 65 },
    { id: 'zoya', projectId: 'personal', name: 'Zoya Khan', role: 'Policy Fellow, CivicTech', circle: 'Policy & Research', city: 'Delhi', last: '2w ago', x: 390, y: 160 },
    { id: 'rohan', projectId: 'personal', name: 'Rohan Mehta', role: 'Staff Engineer, Payments', circle: 'Product & AI Builders', city: 'Bengaluru', last: '3w ago', x: 545, y: 105 },
    { id: 'nadia', projectId: 'proj-advisory', name: 'Nadia Patel', role: 'Partner, Seed Fund', circle: 'Founders & Operators', city: 'Mumbai', last: '1m ago', x: 545, y: 225 },
  ],
  edges: [
    { from: 'mohammed', to: 'ananya', why: 'Former hackathon teammates' },
    { from: 'mohammed', to: 'vikram', why: 'IIT Bombay research alumni' },
    { from: 'mohammed', to: 'meera', why: 'Bengaluru builder roundtable' },
    { from: 'ananya', to: 'karthik', why: 'Worked together at CloudScale' },
    { from: 'vikram', to: 'karthik', why: 'Co-advised two systems theses' },
    { from: 'vikram', to: 'zoya', why: 'Joint policy working group' },
    { from: 'meera', to: 'zoya', why: 'University debate circle' },
    { from: 'meera', to: 'nadia', why: 'Seed investor and advisor' },
    { from: 'karthik', to: 'rohan', why: 'Open-source maintainers' },
    { from: 'zoya', to: 'nadia', why: 'Annual tech policy panel' },
    { from: 'rohan', to: 'nadia', why: 'Angel syndicate co-investors' },
  ],
};

const notePresets = {
  ananya: `Met Ananya at Third Wave. FinGrid is struggling with agent approvals timing out when engineers are away from laptops. She asked how my local-first queue handles retries without duplicate sends. Next: send her the 2-paragraph architecture note by Thursday.`,
  vikram: `Call with Dr. Vikram Sen. Lab is benchmarking 3 open models on long-horizon coding tasks. They need cleaner failure logs between model handoffs. Next: share the redacted trace schema before Friday's call.`,
  meera: `Quick catch-up with Meera before her Munich trip. Fieldwork needs a reliable way for field staff to log voice notes offline and sync later. She offered to introduce me to Nadia Patel. Next: ping her on Monday after she lands.`,
};

const stageStyleMap = {
  'Warm Intro': 'stage-violet',
  'Active Chat': 'stage-emerald',
  'Researching': 'stage-sky',
  'Next Quarter': 'stage-amber',
};

const CHAT_STORAGE_PREFIX = 'people-network-demo-chat-v3::';
let chatInstance = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'campaign';
}

function scopeKeyFor(project) {
  return project.id === 'personal' ? 'personal' : `project:${project.slug}`;
}

function activeProject() {
  return state.projects.find((p) => p.id === state.activeProjectId) || state.projects[0];
}

function projectItems(view, projectId) {
  if (view === 'contacts') {
    return state.contacts.filter((c) => c.id !== 'mohammed' && (projectId === 'personal' ? c.projectId === 'personal' : c.projectId === projectId));
  }
  return (state[view] || []).filter((item) => item.projectId === projectId);
}

/* Custom in-app modals (zero native window.confirm / alert / prompt) */
function openConfirmModal({ title, body, confirmLabel = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    const dialog = document.getElementById('showcase-modal');
    dialog.innerHTML = `
      <form method="dialog" class="showcase-modal-card">
        <h3>${esc(title)}</h3>
        <p class="showcase-modal-copy">${esc(body)}</p>
        <div class="showcase-modal-actions">
          <button type="button" class="mini-btn" data-modal-cancel>Cancel</button>
          <button type="submit" class="mini-btn ${danger ? 'btn-danger-solid' : 'mini-btn-accent'}">${esc(confirmLabel)}</button>
        </div>
      </form>
    `;
    const finish = (val) => {
      if (dialog.open) dialog.close();
      resolve(val);
    };
    dialog.querySelector('[data-modal-cancel]').onclick = () => finish(false);
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      finish(true);
    };
    dialog.oncancel = () => resolve(false);
    dialog.showModal();
  });
}

function openNewProjectModal() {
  return new Promise((resolve) => {
    const dialog = document.getElementById('showcase-modal');
    dialog.innerHTML = `
      <form class="showcase-modal-card">
        <h3>New campaign workspace</h3>
        <p class="showcase-modal-copy">Creates a dedicated project card with its own 5 sub-views and isolated chat history.</p>
        <div class="showcase-modal-fields">
          <div>
            <label class="field-label" for="new-proj-title">Campaign or project title</label>
            <input id="new-proj-title" name="title" class="note-textarea" required placeholder="Q2 Builder Workshop" />
          </div>
          <div>
            <label class="field-label" for="new-proj-summary">Summary</label>
            <textarea id="new-proj-summary" name="summary" rows="2" class="note-textarea" placeholder="Contacts, calls, and follow-ups for this campaign"></textarea>
          </div>
        </div>
        <div class="showcase-modal-actions">
          <button type="button" class="mini-btn" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn-primary btn-sm">Create project</button>
        </div>
      </form>
    `;
    const finish = (val) => {
      if (dialog.open) dialog.close();
      resolve(val);
    };
    dialog.querySelector('[data-modal-cancel]').onclick = () => finish(null);
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const title = String(fd.get('title') || '').trim();
      const summary = String(fd.get('summary') || '').trim();
      if (!title) return;
      finish({ title, summary });
    };
    dialog.oncancel = () => resolve(null);
    dialog.showModal();
  });
}

function buildSimulatedReply(user, messages, scopeKey) {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const raw = user.text.trim();
  const sentences = raw.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const nextLine = sentences.find((s) => /^next:/i.test(s));
  const summary = sentences.filter((s) => s !== nextLine).slice(0, 2).join(' ').slice(0, 280) || raw.slice(0, 280);

  let rootQuoted = byId.get(user.replyTo);
  while (rootQuoted?.replyTo && byId.has(rootQuoted.replyTo)) {
    rootQuoted = byId.get(rootQuoted.replyTo);
  }
  const quotedTask = rootQuoted?.text?.match(/(?:^|\s)Next:\s*([^.!?]+)/i)?.[1];
  const fileNames = (user.attachments || []).map((f) => f.name);
  const fileNote = fileNames.length ? `Attached (${fileNames.length}): ${fileNames.join(', ')}.` : '';
  const routeLabel = user.routing?.label || formatRouteLabel(user.routing);
  const routeNote = `Project ${scopeKey} · Route: ${routeLabel}.`;
  const followUp = quotedTask
    ? `From the quoted thread, the agreed next step was to ${quotedTask.trim().slice(0, 180)}.`
    : nextLine
      ? `Suggested follow-up: ${nextLine.replace(/^next:\s*/i, '').slice(0, 200)}`
      : '';

  return [summary, fileNote, followUp, routeNote].filter(Boolean).join('\n\n');
}

async function prototypeChat(action, payload = {}) {
  const scopeKey = payload.scopeKey || scopeKeyFor(activeProject());
  const storageKey = CHAT_STORAGE_PREFIX + scopeKey;
  const messages = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
  if (action === 'history') return { scopeKey, messages };
  if (action === 'clear') {
    sessionStorage.removeItem(storageKey);
    return { scopeKey, messages: [] };
  }
  if (action === 'diagnose') {
    return {
      ok: true,
      summary: `Project (${scopeKey}) is ready in browser demo mode.`,
      checks: [
        { name: 'Local rules', ok: true, detail: 'Active in this browser tab with isolated per-project chat storage.' },
        { name: 'Shared Input Engine', ok: true, detail: 'Supports Auto, Fast or Think mode, and Cloud or PC node routing.' },
      ],
    };
  }

  const byId = new Map(messages.map((m) => [m.id, m]));
  let user;
  if (action === 'send') {
    const clientId = payload.clientMessageId;
    user = clientId && messages.find((m) => m.role === 'user' && m.clientMessageId === clientId);
    if (user?.status === 'delivered') return { scopeKey, messages };
    if (!user) {
      user = {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2),
        role: 'user',
        text: payload.text,
        replyTo: payload.replyTo ?? null,
        clientMessageId: clientId,
        attachments: payload.attachments?.length ? payload.attachments : undefined,
        routing: payload.routing || { auto: true, mode: null, node: null, label: 'Auto' },
        status: 'delivered',
      };
      messages.push(user);
    }
  } else if (action === 'edit') {
    user = byId.get(payload.id);
    if (!user || user.role !== 'user') throw Object.assign(new Error('That message is no longer in this history.'), { status: 409 });
    user.text = payload.text;
    user.edited = true;
    if (payload.routing) user.routing = payload.routing;
    user.status = 'delivered';
  } else if (action === 'retry') {
    user = byId.get(payload.id);
    if (!user || user.role !== 'user') throw Object.assign(new Error('That message is no longer in this history.'), { status: 409 });
    user.status = 'delivered';
    delete user.error;
  }

  const oldReplyIdx = messages.findIndex((m) => m.role === 'assistant' && m.replyTo === user.id);
  if (oldReplyIdx >= 0) messages.splice(oldReplyIdx, 1);
  const replyText = buildSimulatedReply(user, messages, scopeKey);
  messages.splice(messages.indexOf(user) + 1, 0, {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-a-' + Math.random().toString(16).slice(2),
    role: 'assistant',
    replyTo: user.id,
    routing: user.routing,
    text: replyText,
  });

  sessionStorage.setItem(storageKey, JSON.stringify(messages));
  return { scopeKey, messages };
}

function renderProjectCards() {
  const container = document.getElementById('project-cards');
  container.innerHTML = state.projects
    .map((proj) => {
      const total =
        projectItems('messages', proj.id).length +
        projectItems('calls', proj.id).length +
        projectItems('meetings', proj.id).length +
        projectItems('roles', proj.id).length +
        projectItems('contacts', proj.id).length;
      const active = proj.id === state.activeProjectId;
      return `
        <button type="button" class="proj-card ${active ? 'is-active' : ''}" data-select-project="${esc(proj.id)}" aria-pressed="${active}">
          <div class="proj-card-top">
            <span class="proj-card-title">${esc(proj.title)}</span>
            ${proj.pinned ? '<span class="badge badge-violet">Pinned</span>' : ''}
          </div>
          <p class="proj-card-summary">${esc(proj.summary)}</p>
          <div class="proj-card-meta">
            <span class="proj-scope-pill">${esc(scopeKeyFor(proj))}</span>
            <span>${total} items</span>
          </div>
        </button>
      `;
    })
    .join('');
}

function renderActiveProjectBar() {
  const proj = activeProject();
  const scopeKey = scopeKeyFor(proj);
  document.getElementById('window-address').textContent = `people-network.local / ${proj.slug} / ${state.activeView}`;
  document.getElementById('mobile-scope-badge').textContent = scopeKey;

  document.getElementById('active-project-bar').innerHTML = `
    <div>
      <h3 class="workspace-active-title">${esc(proj.title)} ${proj.pinned ? '<span class="badge badge-violet" style="margin-left:6px;">Pinned</span>' : ''}</h3>
      <p class="workspace-active-summary">${esc(proj.summary)}</p>
    </div>
    <div class="workspace-active-actions">
      <span class="proj-scope-pill">chat: ${esc(scopeKey)}</span>
      ${proj.pinned ? '' : `<button type="button" class="mini-btn mini-btn-danger" data-delete-project="${esc(proj.id)}">Delete campaign</button>`}
    </div>
  `;

  ['messages', 'calls', 'meetings', 'roles', 'contacts'].forEach((view) => {
    document.getElementById(`badge-${view}`).textContent = String(projectItems(view, proj.id).length);
  });
}

function renderCommList(viewKey) {
  const proj = activeProject();
  const items = projectItems(viewKey, proj.id);
  const container = document.getElementById(`list-${viewKey}`);
  if (!items.length) {
    container.innerHTML = `<div class="empty-state">No ${viewKey} in ${esc(proj.title)} yet.</div>`;
    return;
  }
  container.innerHTML = items
    .map(
      (item) => `
      <div class="comm-item ${item.done ? 'is-done' : ''}">
        <div class="comm-item-top">
          <div>
            <div class="comm-name">${esc(item.name)}</div>
            <div class="comm-role">${esc(item.role)}</div>
          </div>
          <span class="badge ${item.done ? 'badge-emerald' : item.pillClass}">
            ${item.done ? 'Done' : esc(item.date)}
          </span>
        </div>
        <p class="comm-context">${esc(item.context)}</p>
        <div class="comm-item-actions">
          <span class="comm-date">${esc(item.date)}</span>
          <button type="button" class="mini-btn ${item.done ? '' : 'mini-btn-accent'}" data-toggle-done="${viewKey}:${esc(item.id)}">
            ${item.done ? 'Reopen' : 'Mark done'}
          </button>
        </div>
      </div>
    `
    )
    .join('');
}

function renderRoles() {
  const proj = activeProject();
  const items = projectItems('roles', proj.id);
  const grid = document.getElementById('list-roles');
  if (!items.length) {
    grid.innerHTML = `<div class="empty-state">No roles or opportunities tracked in ${esc(proj.title)} yet.</div>`;
    return;
  }
  grid.innerHTML = items
    .map(
      (opp) => `
      <article class="opp-card">
        <div>
          <div class="opp-card-head">
            <div>
              <h3 class="opp-title">${esc(opp.title)}</h3>
              <div class="opp-org">${esc(opp.org)} · ${esc(opp.category)}</div>
            </div>
            <span class="stage-pill ${stageStyleMap[opp.stage] || 'stage-sky'}">${esc(opp.stage)}</span>
          </div>
          <p class="opp-detail" style="margin-top:10px;">${esc(opp.detail)}</p>
        </div>
        <div class="opp-footer">
          <span class="opp-bridge">${esc(opp.bridge)}</span>
          <select class="stage-select" aria-label="Change stage for ${esc(opp.title)}" data-opp-stage="${esc(opp.id)}">
            ${Object.keys(stageStyleMap)
              .map((st) => `<option value="${st}" ${st === opp.stage ? 'selected' : ''}>${st}</option>`)
              .join('')}
          </select>
        </div>
      </article>
    `
    )
    .join('');
}

function renderContacts() {
  const proj = activeProject();
  const items = projectItems('contacts', proj.id);
  const grid = document.getElementById('list-contacts');
  if (!items.length) {
    grid.innerHTML = `<div class="empty-state">No contacts assigned to ${esc(proj.title)} yet. Use the warm-path graph below to trace across all circles.</div>`;
    return;
  }
  grid.innerHTML = items
    .map(
      (c) => `
      <div class="person-card">
        <div>
          <div class="person-name">${esc(c.name)}</div>
          <div class="person-role">${esc(c.role)}</div>
          <div style="margin-top:8px;">
            <span class="badge badge-violet">${esc(c.circle)}</span>
          </div>
        </div>
        <div class="person-meta">
          <span>${esc(c.city)} · ${esc(c.last)}</span>
          <button type="button" class="mini-btn mini-btn-accent" data-set-target="${esc(c.id)}">Trace path</button>
        </div>
      </div>
    `
    )
    .join('');
}

function findShortestPath(startId, targetId) {
  if (startId === targetId) return [startId];
  const adj = new Map();
  state.contacts.forEach((c) => adj.set(c.id, []));
  state.edges.forEach((e) => {
    adj.get(e.from).push(e.to);
    adj.get(e.to).push(e.from);
  });

  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    for (const neighbor of adj.get(last) || []) {
      if (neighbor === targetId) return [...path, neighbor];
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push([...path, neighbor]);
      }
    }
  }
  return [];
}

function getEdgeWhy(a, b) {
  const found = state.edges.find((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
  return found ? found.why : 'Shared circle';
}

function renderWarmGraph() {
  const svg = document.getElementById('warm-path-svg');
  const path = findShortestPath(state.pathFrom, state.pathTo);
  const pathNodes = new Set(path);
  const pathEdgeKeys = new Set();
  for (let i = 0; i < path.length - 1; i += 1) {
    pathEdgeKeys.add(`${path[i]}:${path[i + 1]}`);
    pathEdgeKeys.add(`${path[i + 1]}:${path[i]}`);
  }

  const byId = new Map(state.contacts.map((c) => [c.id, c]));

  const edgesSvg = state.edges
    .map((e) => {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      const active = pathEdgeKeys.has(`${e.from}:${e.to}`);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${active ? '#7c3aed' : '#d4d4d8'}" stroke-width="${active ? '3.5' : '1.6'}" stroke-dasharray="${active ? 'none' : '4 4'}" />`;
    })
    .join('');

  const nodesSvg = state.contacts
    .map((c) => {
      const isStart = c.id === state.pathFrom;
      const isTarget = c.id === state.pathTo;
      const inPath = pathNodes.has(c.id);
      let fill = '#ffffff';
      let stroke = '#9ca3af';
      let textFill = '#111111';
      if (isStart) {
        fill = '#7c3aed';
        stroke = '#5b21b6';
        textFill = '#ffffff';
      } else if (isTarget) {
        fill = '#059669';
        stroke = '#047857';
        textFill = '#ffffff';
      } else if (inPath) {
        fill = '#f5f3ff';
        stroke = '#7c3aed';
        textFill = '#5b21b6';
      }

      const shortName = c.name.split(' ')[0] === 'Dr.' ? 'Dr. Vikram' : c.name.split(' ')[0];
      return `
        <g class="graph-node" data-node-id="${c.id}">
          <circle cx="${c.x}" cy="${c.y}" r="${inPath ? 24 : 20}" fill="${fill}" stroke="${stroke}" stroke-width="${inPath ? 3 : 1.8}" />
          <text x="${c.x}" y="${c.y + 4}" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="${textFill}">${shortName}</text>
          <text x="${c.x}" y="${c.y + 39}" text-anchor="middle" font-family="Inter, sans-serif" font-size="10.5" fill="#4b5563">${c.circle === 'Shortlist' ? 'Owner' : c.circle.split(' ')[0]}</text>
        </g>
      `;
    })
    .join('');

  svg.innerHTML = `${edgesSvg}${nodesSvg}`;

  const summaryEl = document.getElementById('path-summary');
  if (path.length <= 1) {
    summaryEl.innerHTML = `
      <span class="badge badge-amber">Same contact</span>
      <h3 class="path-hops-title">Select two different contacts</h3>
      <p class="path-note">Pick a start person and a target person to trace the shortest warm introduction path across your circles.</p>
    `;
    return;
  }

  const hops = path.length - 1;
  const stepsHtml = path
    .map((id, idx) => {
      const c = byId.get(id);
      const bridgeReason = idx < path.length - 1 ? `<div style="font-size:11.5px;color:#6b7280;margin-left:30px;">via ${getEdgeWhy(id, path[idx + 1])}</div>` : '';
      return `
        <div>
          <div class="path-step">
            <span class="path-step-num">${idx + 1}</span>
            <span>${esc(c.name)}</span>
          </div>
          ${bridgeReason}
        </div>
      `;
    })
    .join('');

  summaryEl.innerHTML = `
    <div>
      <span class="badge badge-emerald">${hops} ${hops === 1 ? 'hop' : 'hops'} warm path</span>
      <h3 class="path-hops-title" style="margin-top:8px;">${esc(byId.get(path[0]).name)} to ${esc(byId.get(path[path.length - 1]).name)}</h3>
    </div>
    <div class="path-chain">${stepsHtml}</div>
    <p class="path-note">Ask ${esc(byId.get(path[1]).name)} for a short 1-to-1 context note before reaching out.</p>
  `;
}

function populateGraphSelects() {
  const fromSelect = document.getElementById('path-from');
  const toSelect = document.getElementById('path-to');
  const opts = state.contacts.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  fromSelect.innerHTML = opts;
  toSelect.innerHTML = opts;
  fromSelect.value = state.pathFrom;
  toSelect.value = state.pathTo;
}

function syncSubView() {
  document.querySelectorAll('.app-tabs-5 .app-tab').forEach((btn) => {
    const active = btn.dataset.view === state.activeView;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.subview-column .tab-panel').forEach((panel) => {
    panel.classList.toggle('is-active', panel.id === `panel-${state.activeView}`);
  });
  document.getElementById('warm-path-workbench').hidden = state.activeView !== 'contacts';
  renderActiveProjectBar();
}

function renderWorkspace() {
  const proj = activeProject();
  renderProjectCards();
  renderActiveProjectBar();
  renderCommList('messages');
  renderCommList('calls');
  renderCommList('meetings');
  renderRoles();
  renderContacts();
  syncSubView();
  if (chatInstance) {
    void chatInstance.setScope(scopeKeyFor(proj), proj.title);
  }
}

function init() {
  const initialProj = activeProject();
  chatInstance = createChat({
    scopeKey: scopeKeyFor(initialProj),
    title: initialProj.title,
    note: 'Simulated replies run locally per project. Test Auto, Fast, Think, or PC routing, History, quoted replies, attachments, and modal Clear.',
    onConfirmClear: (title, key) =>
      openConfirmModal({
        title: `Clear ${title} chat?`,
        body: `This clears only the chat history for ${title} (${key}). Other projects and workspace records stay intact.`,
        confirmLabel: 'Clear history',
        danger: true,
      }),
    request: prototypeChat,
  });
  document.getElementById('prototype-chat').append(chatInstance);
  chatInstance.querySelector('textarea').value = notePresets.ananya;

  populateGraphSelects();
  renderWarmGraph();
  renderWorkspace();

  // Select project card
  document.getElementById('project-cards').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-select-project]');
    if (!btn) return;
    state.activeProjectId = btn.dataset.selectProject;
    renderWorkspace();
  });

  // New project modal
  document.getElementById('btn-new-project').addEventListener('click', async () => {
    const values = await openNewProjectModal();
    if (!values) return;
    const slug = slugify(values.title);
    const id = 'proj-' + slug + '-' + Date.now().toString(36).slice(-3);
    state.projects.push({
      id,
      slug,
      title: values.title,
      pinned: false,
      summary: values.summary || 'Project campaign workspace.',
    });
    state.activeProjectId = id;
    state.activeView = 'messages';
    renderWorkspace();
  });

  // Delete campaign modal
  document.getElementById('active-project-bar').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-project]');
    if (!btn) return;
    const proj = state.projects.find((p) => p.id === btn.dataset.deleteProject);
    if (!proj || proj.pinned) return;
    const ok = await openConfirmModal({
      title: `Delete ${proj.title}?`,
      body: `This removes the ${proj.title} campaign card and its items from this browser demo.`,
      confirmLabel: 'Delete campaign',
      danger: true,
    });
    if (!ok) return;
    state.projects = state.projects.filter((p) => p.id !== proj.id);
    ['messages', 'calls', 'meetings', 'roles'].forEach((k) => {
      state[k] = state[k].filter((item) => item.projectId !== proj.id);
    });
    sessionStorage.removeItem(CHAT_STORAGE_PREFIX + scopeKeyFor(proj));
    state.activeProjectId = 'personal';
    renderWorkspace();
  });

  // 5 sub-view tabs
  document.querySelectorAll('.app-tabs-5 .app-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeView = btn.dataset.view;
      syncSubView();
    });
  });

  // Mark done / reopen in messages, calls, meetings
  document.querySelector('.subview-column').addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-done]');
    if (toggleBtn) {
      const [viewKey, id] = toggleBtn.dataset.toggleDone.split(':');
      const item = (state[viewKey] || []).find((x) => x.id === id);
      if (item) {
        item.done = !item.done;
        renderCommList(viewKey);
      }
      return;
    }
    const targetBtn = e.target.closest('[data-set-target]');
    if (targetBtn) {
      state.pathFrom = 'mohammed';
      state.pathTo = targetBtn.dataset.setTarget;
      document.getElementById('path-from').value = state.pathFrom;
      document.getElementById('path-to').value = state.pathTo;
      renderWarmGraph();
      document.getElementById('warm-path-workbench').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  // Role stage change
  document.getElementById('list-roles').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-opp-stage]');
    if (!sel) return;
    const opp = state.roles.find((o) => o.id === sel.dataset.oppStage);
    if (opp) {
      opp.stage = sel.value;
      renderRoles();
    }
  });

  // Sample presets
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
      const textarea = chatInstance.querySelector('textarea');
      textarea.value = notePresets[btn.dataset.preset] || '';
      textarea.focus();
    });
  });

  // Warm-path graph controls
  document.getElementById('path-from').addEventListener('change', (e) => {
    state.pathFrom = e.target.value;
    renderWarmGraph();
  });
  document.getElementById('path-to').addEventListener('change', (e) => {
    state.pathTo = e.target.value;
    renderWarmGraph();
  });
  document.querySelectorAll('[data-pair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [from, to] = btn.dataset.pair.split(':');
      state.pathFrom = from;
      state.pathTo = to;
      document.getElementById('path-from').value = from;
      document.getElementById('path-to').value = to;
      renderWarmGraph();
    });
  });
  document.getElementById('warm-path-svg').addEventListener('click', (e) => {
    const node = e.target.closest('[data-node-id]');
    if (!node) return;
    const id = node.getAttribute('data-node-id');
    if (id && id !== state.pathFrom) {
      state.pathTo = id;
      document.getElementById('path-to').value = id;
      renderWarmGraph();
    }
  });

  // Mobile horizontal swipe between 5 sub-views
  const appShell = document.querySelector('.app-shell');
  if (appShell) {
    const interactiveSel = 'input, textarea, select, button, a, label, audio, video, iframe, [contenteditable]:not([contenteditable="false"]), [role="slider"]';
    const mobileQuery = window.matchMedia('(max-width: 768px), (pointer: coarse)');
    let swipeStart;
    appShell.addEventListener('touchstart', (event) => {
      swipeStart = undefined;
      if (!mobileQuery.matches || event.touches.length !== 1 || !(event.target instanceof Element)) return;
      if (event.target.closest(interactiveSel)) return;
      const { identifier, clientX, clientY } = event.touches[0];
      if (clientX < 24 || clientX > window.innerWidth - 24) return;
      swipeStart = { identifier, clientX, clientY, time: performance.now() };
    }, { passive: true });
    appShell.addEventListener('touchcancel', () => { swipeStart = undefined; }, { passive: true });
    appShell.addEventListener('touchend', (event) => {
      const start = swipeStart;
      swipeStart = undefined;
      if (!start || event.touches.length || event.changedTouches.length !== 1) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.clientX;
      const dy = touch.clientY - start.clientY;
      if (touch.identifier !== start.identifier || performance.now() - start.time > 600 ||
          Math.abs(dx) < 65 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
      const tabs = Array.from(document.querySelectorAll('.app-tabs-5 .app-tab'));
      const current = tabs.findIndex((t) => t.classList.contains('is-active'));
      const next = tabs[current + (dx < 0 ? 1 : -1)];
      if (next) next.click();
    }, { passive: true });
  }
}

init();
