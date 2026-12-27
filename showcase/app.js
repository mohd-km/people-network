import { createChat, formatRouteLabel } from './chat.js';
import { distinctValues, filterItems, groupItems, normalizeGrouping, normalizeView, pulseSummary, replyDossier } from './network-view.js?v=20261227';

// Personal Network and People Graph: 100% browser-side project-centric interactive showcase
const state = {
  activeProjectId: 'personal',
  activeView: 'messages',
  grouping: 'all',
  query: '',
  company: '',
  sector: '',
  openDossier: '',
  projects: [
    {
      id: 'personal',
      slug: 'personal',
      title: 'Personal',
      pinned: true,
      summary: 'Everyday circles, mentors, friends and coffee catch-ups.',
    },
    {
      id: 'proj-ai-roles',
      slug: 'ai-systems-roles',
      title: 'AI Systems Roles',
      pinned: false,
      summary: 'Founding and staff applied AI systems roles explored through trusted conversations.',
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
};

const ORGANISATIONS = {
  'Ananya Rao': ['FinGrid', 'Fintech'],
  'Meera Nair': ['Fieldwork', 'Field Operations'],
  'Dr. Vikram Sen': ['Applied Systems Lab', 'Research'],
  'Zoya Khan': ['CivicTech', 'Public Policy'],
  'Rohan Mehta': ['Paylane', 'Fintech'],
  'Karthik Iyer': ['CloudScale', 'Infrastructure'],
  'Nadia Patel': ['Northstar Seed Fund', 'Venture'],
  'Mohammed (You)': ['Independent', 'Software'],
};
for (const list of [state.messages, state.calls, state.contacts]) {
  for (const item of list) {
    const [company, sector] = ORGANISATIONS[item.name] || ['Independent', 'Other'];
    item.company = company;
    item.sector = sector;
  }
}

const notePresets = {
  ananya: `Met Ananya at Third Wave. FinGrid is struggling with agent approvals timing out when engineers are away from laptops. She asked how my local-first queue handles retries without duplicate sends. Next: send her the 2-paragraph architecture note by Thursday.`,
  vikram: `Call with Dr. Vikram Sen. Lab is benchmarking 3 open models on long-horizon coding tasks. They need cleaner failure logs between model handoffs. Next: share the redacted trace schema before Friday's call.`,
  meera: `Quick catch-up with Meera before her Munich trip. Fieldwork needs a reliable way for field staff to log voice notes offline and sync later. She offered to introduce me to Nadia Patel. Next: ping her on Monday after she lands.`,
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
    return state.contacts.filter((c) => c.id !== 'mohammed' && c.projectId === projectId);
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
        <p class="showcase-modal-copy">Creates a dedicated project card with its own three rows and isolated chat history.</p>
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

  ['messages', 'calls', 'contacts'].forEach((view) => {
    document.getElementById(`badge-${view}`).textContent = String(projectItems(view, proj.id).length);
  });
}

function renderPulse() {
  const proj = activeProject();
  const cards = pulseSummary({
    messages: projectItems('messages', proj.id),
    calls: projectItems('calls', proj.id),
    contacts: projectItems('contacts', proj.id),
  });
  document.getElementById('pulse-cards').innerHTML = cards
    .map(
      (card) => `
      <div class="pulse-card" data-pulse="${esc(card.id)}">
        <div class="pulse-value">${card.value}</div>
        <div class="pulse-label">${esc(card.label)}</div>
        <div class="pulse-note">${esc(card.note)}</div>
      </div>`
    )
    .join('');
}

function renderToolbar() {
  const proj = activeProject();
  const pool = projectItems(state.activeView, proj.id);
  const fill = (id, field, label) => {
    const select = document.getElementById(id);
    const values = distinctValues(pool, field);
    if (state[field] && !values.includes(state[field])) state[field] = '';
    select.innerHTML = `<option value="">${label}</option>` + values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
    select.value = state[field];
  };
  fill('filter-company', 'company', 'All companies');
  fill('filter-sector', 'sector', 'All sectors');
  document.getElementById('filter-search').value = state.query;
  document.querySelectorAll('[data-grouping]').forEach((btn) => {
    const active = btn.dataset.grouping === state.grouping;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function visibleItems(viewKey) {
  const proj = activeProject();
  return filterItems(projectItems(viewKey, proj.id), { query: state.query, company: state.company, sector: state.sector });
}

function groupedHtml(viewKey, renderItem) {
  const proj = activeProject();
  const groups = groupItems(visibleItems(viewKey), state.grouping);
  if (!groups.length) {
    return `<div class="empty-state">No ${viewKey} match in ${esc(proj.title)}. Clear the search or filters to see everything.</div>`;
  }
  return groups
    .map(
      (group) => `
      <section class="group-block" aria-label="${esc(group.label)}">
        ${state.grouping === 'all' ? '' : `<h4 class="group-head">${esc(group.label)} <span class="group-count">${group.items.length}</span></h4>`}
        <div class="group-items">${group.items.map(renderItem).join('')}</div>
      </section>`
    )
    .join('');
}

function renderCommList(viewKey) {
  const proj = activeProject();
  const container = document.getElementById(`list-${viewKey}`);
  container.innerHTML = groupedHtml(viewKey, (item) => {
    const dossier = viewKey === 'messages' && state.openDossier === item.id
      ? (() => {
          const d = replyDossier(item, { calls: projectItems('calls', proj.id), contacts: state.contacts });
          return `
          <dl class="dossier" aria-label="Reply dossier for ${esc(item.name)}">
            <div><dt>Who</dt><dd>${esc(d.who)}</dd></div>
            <div><dt>Organisation</dt><dd>${esc(d.company)} · ${esc(d.sector)}</dd></div>
            <div><dt>Last contact</dt><dd>${esc(d.lastContact)}</dd></div>
            <div><dt>Last call</dt><dd>${esc(d.lastCall)}</dd></div>
            <div><dt>What was promised</dt><dd>${esc(d.promised)}</dd></div>
          </dl>`;
        })()
      : '';
    return `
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
        ${dossier}
        <div class="comm-item-actions">
          <span class="comm-date">${esc(item.company)} · ${esc(item.sector)}</span>
          ${viewKey === 'messages' ? `<button type="button" class="mini-btn" data-toggle-dossier="${esc(item.id)}" aria-expanded="${state.openDossier === item.id}">${state.openDossier === item.id ? 'Hide dossier' : 'Reply dossier'}</button>` : ''}
          <button type="button" class="mini-btn ${item.done ? '' : 'mini-btn-accent'}" data-toggle-done="${viewKey}:${esc(item.id)}">
            ${item.done ? 'Reopen' : 'Mark done'}
          </button>
        </div>
      </div>`;
  });
}

function renderContacts() {
  const grid = document.getElementById('list-contacts');
  grid.innerHTML = groupedHtml('contacts', (c) => `
      <div class="person-card">
        <div>
          <div class="person-name">${esc(c.name)}</div>
          <div class="person-role">${esc(c.role)}</div>
          <div style="margin-top:8px;">
            <span class="badge badge-violet">${esc(c.circle)}</span>
          </div>
        </div>
        <div class="person-meta">
          <span>${esc(c.company)} · ${esc(c.city)} · ${esc(c.last)}</span>
        </div>
      </div>`);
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
  renderActiveProjectBar();
}

function renderWorkspace() {
  const proj = activeProject();
  state.grouping = normalizeGrouping(state.grouping);
  state.activeView = normalizeView(state.activeView);
  renderProjectCards();
  renderActiveProjectBar();
  renderPulse();
  renderToolbar();
  renderCommList('messages');
  renderCommList('calls');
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
  const chatTextarea = chatInstance.querySelector('textarea');
  const fitChatTextarea = () => {
    chatTextarea.style.height = 'auto';
    chatTextarea.style.height = `${Math.max(76, chatTextarea.scrollHeight + 2)}px`;
  };
  chatTextarea.value = notePresets.ananya;
  chatTextarea.addEventListener('input', fitChatTextarea);
  requestAnimationFrame(fitChatTextarea);
  window.addEventListener('resize', fitChatTextarea);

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
    ['messages', 'calls', 'contacts'].forEach((k) => {
      state[k] = state[k].filter((item) => item.projectId !== proj.id);
    });
    sessionStorage.removeItem(CHAT_STORAGE_PREFIX + scopeKeyFor(proj));
    state.activeProjectId = 'personal';
    renderWorkspace();
  });

  // Row tabs
  document.querySelectorAll('.app-tabs-5 .app-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeView = normalizeView(btn.dataset.view);
      renderToolbar();
      syncSubView();
    });
  });

  // Mark done / reopen in messages and calls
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
    const dossierBtn = e.target.closest('[data-toggle-dossier]');
    if (dossierBtn) {
      const id = dossierBtn.dataset.toggleDossier;
      state.openDossier = state.openDossier === id ? '' : id;
      renderCommList('messages');
    }
  });

  // Grouping, search and filters
  document.querySelectorAll('[data-grouping]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.grouping = normalizeGrouping(btn.dataset.grouping);
      renderWorkspace();
    });
  });
  document.getElementById('filter-search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderCommList('messages');
    renderCommList('calls');
    renderContacts();
  });
  document.getElementById('filter-company').addEventListener('change', (e) => {
    state.company = e.target.value;
    renderWorkspace();
  });
  document.getElementById('filter-sector').addEventListener('change', (e) => {
    state.sector = e.target.value;
    renderWorkspace();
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

  // Mobile horizontal swipe between the three rows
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
