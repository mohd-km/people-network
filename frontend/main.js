import './style.css';
import './chat.css';
import { createChat } from './chat.js';
import { enableTabSwipe } from './tab-swipe.js';
import { distinctValues, filterItems, groupItems, normalizeGrouping, pulseSummary, replyDossier } from '../showcase/network-view.js';

const VIEWS = [
  { key: 'messages', label: 'Messages', singular: 'message', empty: 'No messages or follow-ups in this project yet.' },
  { key: 'calls', label: 'Calls', singular: 'call', empty: 'No calls scheduled or logged in this project yet.' },
  { key: 'contacts', label: 'Contacts', singular: 'contact', empty: 'No contacts linked to this project yet.' }
];

const app = document.querySelector('#app');
let data = null;
let activeProjectId = null; // null = All Projects overview; string = open project workspace
let activeView = 'messages';
let grouping = 'all';
let searchQuery = '';
let companyFilter = '';
let sectorFilter = '';
let openDossierId = '';
let chatWidget = null;

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function getBrowserScope() {
  let scope = localStorage.getItem('notes-chat-scope');
  if (!/^[a-f0-9]{32}$/.test(scope ?? '')) {
    scope = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('notes-chat-scope', scope);
  }
  return scope;
}

async function api(path, options = {}) {
  const res = await fetch('/api/' + path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const body = await res.json();
  if (!res.ok) throw Object.assign(new Error(body.error || 'Request failed'), { status: res.status, messages: body.messages });
  return body;
}

function scopeKeyFor(project) {
  if (!project || project.id === 'personal' || project.slug === 'personal') return 'personal';
  return `project:${project.slug}`;
}

function ensureChat(project) {
  const scope = getBrowserScope();
  const scopeKey = scopeKeyFor(project);
  if (!chatWidget) {
    chatWidget = createChat({
      scopeKey,
      title: project.title,
      note: 'Scoped to this workspace. Uses Input Engine routing (Auto, Fast/Think, Cloud/PC).',
      onConfirmClear: (title, key) => openConfirmModal({
        title: `Clear ${title} chat?`,
        body: `This clears only the chat history for ${title} (${key}). Other project chats and workspace records stay intact.`,
        confirmLabel: 'Clear history',
        danger: true
      }),
      request(action, payload = {}) {
        const key = payload.scopeKey || scopeKey;
        const headers = { 'Content-Type': 'application/json', 'X-Chat-Scope': scope, 'X-Chat-Scope-Key': key };
        if (action === 'history') return api(`chat?scopeKey=${encodeURIComponent(key)}`, { headers });
        if (action === 'clear') return api('chat/clear', { method: 'POST', headers, body: JSON.stringify({ scopeKey: key }) });
        if (action === 'diagnose') return api('chat/diagnose', { headers });
        const path = action === 'edit' ? 'chat/edit' : action === 'retry' ? 'chat/retry' : 'chat';
        return api(path, { method: 'POST', headers, body: JSON.stringify({ ...payload, scopeKey: key }) });
      }
    });
  } else {
    void chatWidget.setScope(scopeKey, project.title);
  }
  return chatWidget;
}

/* Custom in-app modals (zero native window.confirm / alert / prompt) */
function createModalShell() {
  let dialog = document.querySelector('#app-modal');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'app-modal';
    dialog.className = 'app-modal';
    document.body.append(dialog);
  }
  return dialog;
}

function openConfirmModal({ title, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false }) {
  return new Promise(resolve => {
    const dialog = createModalShell();
    dialog.innerHTML = `
      <form method="dialog" class="modal-card">
        <h3>${esc(title)}</h3>
        <p class="modal-body">${esc(body)}</p>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-modal-cancel>${esc(cancelLabel)}</button>
          <button type="submit" class="${danger ? 'btn-danger' : 'btn-primary'}" data-modal-confirm>${esc(confirmLabel)}</button>
        </div>
      </form>
    `;
    const finish = value => {
      if (dialog.open) dialog.close();
      resolve(value);
    };
    dialog.querySelector('[data-modal-cancel]').onclick = () => finish(false);
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      finish(true);
    };
    dialog.oncancel = () => resolve(false);
    dialog.showModal();
  });
}

function openNoticeModal({ title, body }) {
  return new Promise(resolve => {
    const dialog = createModalShell();
    dialog.innerHTML = `
      <form method="dialog" class="modal-card">
        <h3>${esc(title)}</h3>
        <p class="modal-body">${esc(body)}</p>
        <div class="modal-actions">
          <button type="submit" class="btn-primary">Close</button>
        </div>
      </form>
    `;
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      dialog.close();
      resolve();
    };
    dialog.oncancel = () => resolve();
    dialog.showModal();
  });
}

function openFormModal({ title, fields, submitLabel = 'Save' }) {
  return new Promise(resolve => {
    const dialog = createModalShell();
    dialog.innerHTML = `
      <form class="modal-card">
        <h3>${esc(title)}</h3>
        <div class="modal-fields">
          ${fields.map(f => `
            <label class="modal-field">
              <span>${esc(f.label)}</span>
              ${f.type === 'textarea'
                ? `<textarea name="${esc(f.name)}" rows="3" placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''}>${esc(f.value || '')}</textarea>`
                : f.type === 'select'
                  ? `<select name="${esc(f.name)}">${(f.options || []).map(opt => `<option value="${esc(opt)}" ${opt === f.value ? 'selected' : ''}>${esc(opt)}</option>`).join('')}</select>`
                  : `<input type="${esc(f.type || 'text')}" name="${esc(f.name)}" value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''}>`
              }
            </label>
          `).join('')}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn-primary">${esc(submitLabel)}</button>
        </div>
      </form>
    `;
    const finish = value => {
      if (dialog.open) dialog.close();
      resolve(value);
    };
    dialog.querySelector('[data-modal-cancel]').onclick = () => finish(null);
    dialog.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const fd = new FormData(event.currentTarget);
      const out = {};
      for (const f of fields) out[f.name] = String(fd.get(f.name) ?? '').trim();
      finish(out);
    };
    dialog.oncancel = () => resolve(null);
    dialog.showModal();
  });
}

function getProjectCounts(projectId) {
  const counts = {};
  let total = 0;
  for (const v of VIEWS) {
    const n = (data[v.key] || []).filter(item => item.projectId === projectId).length;
    counts[v.key] = n;
    total += n;
  }
  counts.total = total;
  return counts;
}

function updateHash() {
  const url = new URL(location.href);
  if (!activeProjectId) {
    url.hash = '';
  } else {
    const proj = data?.projects?.find(p => p.id === activeProjectId);
    url.hash = proj ? `${proj.slug}/${activeView}` : '';
  }
  history.replaceState(null, '', url);
}

function restoreFromUrl() {
  const hash = location.hash.replace(/^#\/?/, '').trim();
  const params = new URLSearchParams(location.search);
  const projParam = params.get('project') || hash.split('/')[0];
  const viewParam = params.get('view') || hash.split('/')[1];
  if (projParam && data?.projects) {
    const found = data.projects.find(p => p.id === projParam || p.slug === projParam);
    if (found) activeProjectId = found.id;
  }
  if (viewParam && VIEWS.some(v => v.key === viewParam.toLowerCase())) {
    activeView = viewParam.toLowerCase();
  }
}

function fieldsForView(viewKey, item = {}) {
  if (viewKey === 'contacts') {
    return [
      { name: 'name', label: 'Name', value: item.name || '', required: true, placeholder: 'Alex Rivera' },
      { name: 'role', label: 'Role', value: item.role || '', placeholder: 'Product designer' },
      { name: 'circle', label: 'Circle', value: item.circle || 'Contacts', placeholder: 'Shortlist, Alumni, Builders' },
      { name: 'company', label: 'Company', value: item.company || '', placeholder: 'Northstar Studio' },
      { name: 'sector', label: 'Sector', value: item.sector || '', placeholder: 'Design' },
      { name: 'note', label: 'Notes', type: 'textarea', value: item.note || '', placeholder: 'How you met or shared context' }
    ];
  }
  return [
    { name: 'title', label: 'Title', value: item.title || '', required: true, placeholder: 'Catch up with Alex' },
    { name: 'contact', label: 'Contact', value: item.contact || '', placeholder: 'Alex Rivera' },
    { name: 'company', label: 'Company', value: item.company || '', placeholder: 'Northstar Studio' },
    { name: 'sector', label: 'Sector', value: item.sector || '', placeholder: 'Design' },
    { name: viewKey === 'messages' ? 'due' : 'when', label: viewKey === 'messages' ? 'Due' : 'When', value: item.due || item.when || '', placeholder: 'Tomorrow, 16:00' },
    { name: 'note', label: 'Notes', type: 'textarea', value: item.note || '', placeholder: 'Context or preparation points' }
  ];
}

function renderProjectOverview() {
  return `
    <div class="sectionhead">
      <div>
        <span class="eyebrow">PROJECT-CENTRIC WORKSPACE</span>
        <h2>Personal &amp; Campaigns</h2>
      </div>
      <button type="button" class="btn-primary" id="new-project">+ New project</button>
    </div>
    <p class="lead">Open your pinned Personal workspace or any campaign card to manage its scoped Messages, Calls, Contacts, and isolated project chat.</p>
    <div class="project-grid">
      ${data.projects.map(project => {
        const counts = getProjectCounts(project.id);
        return `
          <article class="project-card ${project.pinned ? 'is-pinned' : ''}" data-open-project="${esc(project.id)}" tabindex="0" role="button" aria-label="Open ${esc(project.title)} workspace">
            <div class="project-card-top">
              <div>
                <h3>${esc(project.title)}</h3>
                <span class="scope-tag">${esc(scopeKeyFor(project))}</span>
              </div>
              ${project.pinned ? '<span class="pin-badge">Pinned</span>' : ''}
            </div>
            <p class="project-summary">${esc(project.summary || 'Scoped relationship workspace.')}</p>
            <div class="project-counts">
              <span>${counts.messages} Messages</span>
              <span>${counts.calls} Calls</span>
              <span>${counts.contacts} Contacts</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function renderDossier(item, project) {
  const d = replyDossier(item, {
    calls: (data.calls || []).filter(c => c.projectId === project.id),
    contacts: data.contacts || []
  });
  return `
    <dl class="dossier" aria-label="Reply dossier for ${esc(item.contact || item.title)}">
      <div><dt>Who</dt><dd>${esc(d.who)}</dd></div>
      <div><dt>Organisation</dt><dd>${esc(d.company || 'Not recorded')}${d.sector ? ` · ${esc(d.sector)}` : ''}</dd></div>
      <div><dt>Last contact</dt><dd>${esc(d.lastContact)}</dd></div>
      <div><dt>Last call</dt><dd>${esc(d.lastCall)}</dd></div>
      <div><dt>What was promised</dt><dd>${esc(d.promised)}</dd></div>
    </dl>
  `;
}

function renderActiveWorkspace(project) {
  const counts = getProjectCounts(project.id);
  const viewMeta = VIEWS.find(v => v.key === activeView) || VIEWS[0];
  const pool = (data[viewMeta.key] || []).filter(item => item.projectId === project.id);
  const items = filterItems(pool, { query: searchQuery, company: companyFilter, sector: sectorFilter });
  const groups = groupItems(items, grouping);
  const pulse = pulseSummary({
    messages: (data.messages || []).filter(item => item.projectId === project.id),
    calls: (data.calls || []).filter(item => item.projectId === project.id),
    contacts: (data.contacts || []).filter(item => item.projectId === project.id)
  });
  const companies = distinctValues(pool, 'company');
  const sectors = distinctValues(pool, 'sector');

  return `
    <div class="workspace-bar">
      <button type="button" class="back-btn" id="back-to-projects">← All projects</button>
      <div class="workspace-actions">
        <button type="button" id="edit-project">Edit project</button>
        ${project.pinned ? '' : '<button type="button" class="btn-danger-ghost" id="delete-project">Delete project</button>'}
      </div>
    </div>

    <div class="workspace-head">
      <div>
        <div class="workspace-title-row">
          <h2>${esc(project.title)}</h2>
          ${project.pinned ? '<span class="pin-badge">Pinned</span>' : ''}
          <span class="scope-tag">${esc(scopeKeyFor(project))}</span>
        </div>
        <p class="lead">${esc(project.summary || 'Scoped relationship workspace.')}</p>
      </div>
    </div>

    <div class="pulse-cards" aria-label="Pulse summary">
      ${pulse.map(card => `
        <div class="pulse-card" data-pulse="${esc(card.id)}">
          <div class="pulse-value">${card.value}</div>
          <div class="pulse-label">${esc(card.label)}</div>
          <div class="pulse-note">${esc(card.note)}</div>
        </div>
      `).join('')}
    </div>

    <nav class="subview-nav" aria-label="Workspace rows">
      ${VIEWS.map(v => `
        <button type="button" data-view="${v.key}" class="${activeView === v.key ? 'active' : ''}">
          ${v.label} <span class="tab-count">${counts[v.key]}</span>
        </button>
      `).join('')}
    </nav>

    <div class="workspace-grid">
      <section class="subview-panel">
        <div class="panel-head">
          <h3>${viewMeta.label}</h3>
          <div class="panel-actions">
            ${viewMeta.key === 'contacts' ? '<label class="import">Import CSV<input id="csv" type="file" accept=".csv,text/csv" hidden></label>' : ''}
            <button type="button" class="btn-primary" id="add-record">+ Add ${viewMeta.singular}</button>
          </div>
        </div>
        <div class="view-toolbar" role="group" aria-label="Group and filter">
          <div class="seg" role="group" aria-label="Group by">
            ${['all', 'company', 'sector'].map(g => `<button type="button" class="seg-btn ${grouping === g ? 'active' : ''}" data-grouping="${g}" aria-pressed="${grouping === g}">${g[0].toUpperCase() + g.slice(1)}</button>`).join('')}
          </div>
          <input class="filter" id="record-filter" value="${esc(searchQuery)}" placeholder="Search ${esc(viewMeta.label.toLowerCase())}" aria-label="Search ${esc(viewMeta.label)}">
          <select id="filter-company" aria-label="Filter by company">
            <option value="">All companies</option>
            ${companies.map(c => `<option value="${esc(c)}" ${c === companyFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <select id="filter-sector" aria-label="Filter by sector">
            <option value="">All sectors</option>
            ${sectors.map(c => `<option value="${esc(c)}" ${c === sectorFilter ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div class="items" id="record-list">
          ${groups.map(group => `
            <div class="group-block">
              ${grouping === 'all' ? '' : `<h4 class="group-head">${esc(group.label)} <span class="group-count">${group.items.length}</span></h4>`}
              ${group.items.map(item => `
            <article class="record-item ${item.done ? 'is-done' : ''}">
              <div class="record-copy">
                <div class="record-top">
                  <strong>${esc(item.name || item.title)}</strong>
                  ${item.circle ? `<span class="tag">${esc(item.circle)}</span>` : ''}
                  ${item.company ? `<span class="tag">${esc(item.company)}</span>` : ''}
                  ${item.due || item.when ? `<span class="meta-pill">${esc(item.due || item.when)}</span>` : ''}
                </div>
                ${item.role || item.contact ? `<p class="record-sub">${esc(item.role || item.contact)}${item.sector ? ` · ${esc(item.sector)}` : ''}</p>` : ''}
                ${item.note ? `<p class="record-note">${esc(item.note)}</p>` : ''}
                ${viewMeta.key === 'messages' && openDossierId === item.id ? renderDossier(item, project) : ''}
              </div>
              <div class="actions">
                ${viewMeta.key === 'messages' ? `<button type="button" class="toggle-dossier" data-id="${esc(item.id)}" aria-expanded="${openDossierId === item.id}">${openDossierId === item.id ? 'Hide dossier' : 'Reply dossier'}</button>` : ''}
                ${['messages', 'calls'].includes(viewMeta.key)
                  ? `<button type="button" class="toggle-done" data-id="${esc(item.id)}">${item.done ? 'Reopen' : 'Done'}</button>`
                  : ''}
                <button type="button" class="edit-record" data-id="${esc(item.id)}">Edit</button>
                <button type="button" class="delete-record" data-id="${esc(item.id)}">Delete</button>
              </div>
            </article>
              `).join('')}
            </div>
          `).join('') || `<p class="empty">${esc(pool.length ? 'Nothing matches the search or filters.' : viewMeta.empty)}</p>`}
        </div>
      </section>

      <aside class="chat-panel">
        <div id="scoped-chat"></div>
      </aside>
    </div>
  `;
}

function render() {
  const project = activeProjectId ? data.projects.find(p => p.id === activeProjectId) : null;
  if (activeProjectId && !project) activeProjectId = null;

  app.innerHTML = `
    <div class="shell">
      <header>
        <div class="brand-click" id="brand-home" role="button" tabindex="0">
          <span class="eyebrow">PERSONAL NETWORK &amp; PEOPLE GRAPH</span>
          <h1>People <em>Network</em></h1>
        </div>
        <div class="header-actions">
          <button type="button" id="theme" aria-label="Toggle light or dark mode">◐</button>
        </div>
      </header>
      <main>
        ${project ? renderActiveWorkspace(project) : renderProjectOverview()}
      </main>
      <footer>Made for meaningful connections.</footer>
    </div>
  `;

  bind(project);

  if (project) {
    const slot = document.querySelector('#scoped-chat');
    if (slot) slot.append(ensureChat(project));
  }
}

function bind(project) {
  document.querySelector('#theme').onclick = () => {
    document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  };

  const homeBtn = document.querySelector('#brand-home');
  const goHome = () => {
    activeProjectId = null;
    updateHash();
    render();
  };
  homeBtn.onclick = goHome;
  homeBtn.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); } };

  if (!project) {
    document.querySelectorAll('[data-open-project]').forEach(card => {
      const open = () => {
        activeProjectId = card.dataset.openProject;
        activeView = 'messages';
        updateHash();
        render();
      };
      card.onclick = open;
      card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    });

    document.querySelector('#new-project').onclick = async () => {
      const values = await openFormModal({
        title: 'New project workspace',
        submitLabel: 'Create project',
        fields: [
          { name: 'title', label: 'Project or campaign title', required: true, placeholder: 'Q1 Advisory Conversations' },
          { name: 'summary', label: 'Summary', type: 'textarea', placeholder: 'Which people, messages, and calls belong here?' }
        ]
      });
      if (!values) return;
      const created = await api('projects', { method: 'POST', body: JSON.stringify(values) });
      activeProjectId = created.id;
      activeView = 'messages';
      await load();
      updateHash();
    };
    return;
  }

  document.querySelector('#back-to-projects').onclick = goHome;

  document.querySelector('#edit-project').onclick = async () => {
    const values = await openFormModal({
      title: `Edit ${project.title}`,
      submitLabel: 'Save changes',
      fields: [
        { name: 'title', label: 'Title', value: project.title, required: true },
        { name: 'summary', label: 'Summary', type: 'textarea', value: project.summary || '' }
      ]
    });
    if (!values) return;
    await api(`projects/${project.id}`, { method: 'PATCH', body: JSON.stringify(values) });
    await load();
  };

  const deleteProjBtn = document.querySelector('#delete-project');
  if (deleteProjBtn) {
    deleteProjBtn.onclick = async () => {
      const ok = await openConfirmModal({
        title: `Delete ${project.title}?`,
        body: 'This removes the project card and its scoped messages, calls, and contacts.',
        confirmLabel: 'Delete project',
        danger: true
      });
      if (!ok) return;
      await api(`projects/${project.id}`, { method: 'DELETE' });
      activeProjectId = null;
      await load();
      updateHash();
    };
  }

  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.onclick = () => {
      activeView = btn.dataset.view;
      companyFilter = '';
      sectorFilter = '';
      updateHash();
      render();
    };
  });

  document.querySelectorAll('[data-grouping]').forEach(btn => {
    btn.onclick = () => {
      grouping = normalizeGrouping(btn.dataset.grouping);
      render();
    };
  });
  const filterInput = document.querySelector('#record-filter');
  filterInput.oninput = () => {
    searchQuery = filterInput.value;
    render();
    const next = document.querySelector('#record-filter');
    next.focus();
    next.setSelectionRange(next.value.length, next.value.length);
  };
  document.querySelector('#filter-company').onchange = e => { companyFilter = e.target.value; render(); };
  document.querySelector('#filter-sector').onchange = e => { sectorFilter = e.target.value; render(); };
  document.querySelectorAll('.toggle-dossier').forEach(btn => {
    btn.onclick = () => {
      openDossierId = openDossierId === btn.dataset.id ? '' : btn.dataset.id;
      render();
    };
  });

  document.querySelector('#add-record').onclick = async () => {
    const viewMeta = VIEWS.find(v => v.key === activeView);
    const values = await openFormModal({
      title: `Add ${viewMeta.singular} to ${project.title}`,
      submitLabel: `Add ${viewMeta.singular}`,
      fields: fieldsForView(activeView)
    });
    if (!values) return;
    const payload = { ...values, projectId: project.id };
    await api(activeView, { method: 'POST', body: JSON.stringify(payload) });
    await load();
  };

  document.querySelectorAll('.toggle-done').forEach(btn => {
    btn.onclick = async () => {
      const item = data[activeView].find(x => x.id === btn.dataset.id);
      if (!item) return;
      await api(`${activeView}/${item.id}`, { method: 'PATCH', body: JSON.stringify({ done: !item.done }) });
      await load();
    };
  });

  document.querySelectorAll('.edit-record').forEach(btn => {
    btn.onclick = async () => {
      const item = data[activeView].find(x => x.id === btn.dataset.id);
      if (!item) return;
      const viewMeta = VIEWS.find(v => v.key === activeView);
      const values = await openFormModal({
        title: `Edit ${viewMeta.singular}`,
        submitLabel: 'Save changes',
        fields: fieldsForView(activeView, item)
      });
      if (!values) return;
      const payload = { ...values };
      await api(`${activeView}/${item.id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      await load();
    };
  });

  document.querySelectorAll('.delete-record').forEach(btn => {
    btn.onclick = async () => {
      const item = data[activeView].find(x => x.id === btn.dataset.id);
      if (!item) return;
      const ok = await openConfirmModal({
        title: 'Delete record?',
        body: `Remove "${item.name || item.title}" from ${project.title}?`,
        confirmLabel: 'Delete',
        danger: true
      });
      if (!ok) return;
      await api(`${activeView}/${item.id}`, { method: 'DELETE' });
      await load();
    };
  });

  const csvInput = document.querySelector('#csv');
  if (csvInput) {
    csvInput.onchange = async () => {
      try {
        const rows = parseCSV(await csvInput.files[0].text());
        const headers = rows.shift().map(x => x.trim().toLowerCase());
        const n = headers.indexOf('name');
        if (n < 0) throw Error('CSV needs a name column.');
        for (const row of rows) {
          if (!row[n]?.trim()) continue;
          const get = k => row[headers.indexOf(k)] || '';
          await api('contacts', {
            method: 'POST',
            body: JSON.stringify({
              projectId: project.id,
              name: row[n].trim(),
              role: get('role'),
              circle: get('circle') || 'Contacts',
              company: get('company'),
              sector: get('sector'),
              note: get('note')
            })
          });
        }
        await load();
      } catch (e) {
        await openNoticeModal({ title: 'CSV import issue', body: e.message });
      }
    };
  }
}

function parseCSV(s) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) {
      row.push(cell); cell = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw Error('Unclosed quote in CSV.');
  row.push(cell);
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

async function load() {
  data = await api('data');
  if (activeProjectId === null && location.hash) restoreFromUrl();
  render();
}

if (localStorage.getItem('theme') === 'dark') document.documentElement.classList.add('dark');
enableTabSwipe({ panel: 'main', tabs: 'nav.subview-nav button[data-view]', active: '.active' });
load().catch(e => { app.textContent = 'Could not load workspace: ' + e.message; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
