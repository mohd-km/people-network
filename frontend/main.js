import './style.css';
import './chat.css';
import { createChat } from './chat.js';
import { enableTabSwipe } from './tab-swipe.js';

const VIEWS = [
  { key: 'messages', label: 'Messages', singular: 'message', empty: 'No messages or follow-ups in this project yet.' },
  { key: 'calls', label: 'Calls', singular: 'call', empty: 'No calls scheduled or logged in this project yet.' },
  { key: 'meetings', label: 'Meetings', singular: 'meeting', empty: 'No meetings logged in this project yet.' },
  { key: 'roles', label: 'Roles', singular: 'role', empty: 'No roles or opportunities tracked in this project yet.' },
  { key: 'contacts', label: 'Contacts', singular: 'contact', empty: 'No contacts linked to this project yet.' }
];

const app = document.querySelector('#app');
let data = null;
let activeProjectId = null; // null = All Projects overview; string = open project workspace
let activeView = 'messages';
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
      note: 'Scoped to this workspace. Uses Option A Input Engine routing (Auto, Fast/Think, Cloud/PC).',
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
      { name: 'connections', label: 'Connected contact IDs (comma separated)', value: (item.connections || []).join(', '), placeholder: 'p1, p2' },
      { name: 'note', label: 'Notes', type: 'textarea', value: item.note || '', placeholder: 'How you met or shared context' }
    ];
  }
  if (viewKey === 'roles') {
    return [
      { name: 'title', label: 'Role or opportunity', value: item.title || '', required: true, placeholder: 'Principal Product Researcher' },
      { name: 'org', label: 'Organization', value: item.org || '', placeholder: 'Northstar Studio' },
      { name: 'stage', label: 'Stage', type: 'select', value: item.stage || 'Exploring', options: ['Exploring', 'Warm Intro', 'Discussing', 'Active Chat', 'Watching'] },
      { name: 'note', label: 'Notes', type: 'textarea', value: item.note || '', placeholder: 'Bridge contact and next step' }
    ];
  }
  return [
    { name: 'title', label: 'Title', value: item.title || '', required: true, placeholder: 'Catch up with Alex' },
    { name: 'contact', label: 'Contact', value: item.contact || '', placeholder: 'Alex Rivera' },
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
    <p class="lead">Open your pinned Personal workspace or any campaign card to manage its scoped Messages, Calls, Meetings, Roles, Contacts, and isolated project chat.</p>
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
              <span>${counts.meetings} Meetings</span>
              <span>${counts.roles} Roles</span>
              <span>${counts.contacts} Contacts</span>
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function renderActiveWorkspace(project) {
  const counts = getProjectCounts(project.id);
  const viewMeta = VIEWS.find(v => v.key === activeView) || VIEWS[0];
  const items = (data[viewMeta.key] || []).filter(item => item.projectId === project.id);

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

    <nav class="subview-nav" aria-label="Project sub-views">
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
        <input class="filter" id="record-filter" placeholder="Filter ${esc(viewMeta.label.toLowerCase())}" aria-label="Filter ${esc(viewMeta.label)}">
        <div class="items" id="record-list">
          ${items.map(item => `
            <article class="record-item ${item.done ? 'is-done' : ''}" data-search="${esc([item.name, item.title, item.role, item.org, item.contact, item.circle, item.stage, item.note].filter(Boolean).join(' '))}">
              <div class="record-copy">
                <div class="record-top">
                  <strong>${esc(item.name || item.title)}</strong>
                  ${item.stage ? `<span class="tag">${esc(item.stage)}</span>` : ''}
                  ${item.circle ? `<span class="tag">${esc(item.circle)}</span>` : ''}
                  ${item.due || item.when ? `<span class="meta-pill">${esc(item.due || item.when)}</span>` : ''}
                </div>
                ${item.role || item.org || item.contact ? `<p class="record-sub">${esc(item.role || item.org || item.contact)}</p>` : ''}
                ${item.note ? `<p class="record-note">${esc(item.note)}</p>` : ''}
              </div>
              <div class="actions">
                ${['messages', 'calls', 'meetings'].includes(viewMeta.key)
                  ? `<button type="button" class="toggle-done" data-id="${esc(item.id)}">${item.done ? 'Reopen' : 'Done'}</button>`
                  : ''}
                <button type="button" class="edit-record" data-id="${esc(item.id)}">Edit</button>
                <button type="button" class="delete-record" data-id="${esc(item.id)}">Delete</button>
              </div>
            </article>
          `).join('') || `<p class="empty">${esc(viewMeta.empty)}</p>`}
        </div>

        ${viewMeta.key === 'contacts' ? `
          <div class="warm-path-box">
            <h4>Warm path finder</h4>
            <p class="warm-path-copy">Find the shortest trusted path across all recorded contacts.</p>
            <div class="row">
              <select id="path-from" aria-label="Start contact">
                ${data.contacts.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
              </select>
              <select id="path-to" aria-label="Target contact">
                ${data.contacts.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
              </select>
              <button type="button" id="find-path">Find path</button>
            </div>
            <p id="path-result" class="path-result" aria-live="polite"></p>
          </div>
        ` : ''}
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
          { name: 'title', label: 'Project or campaign title', required: true, placeholder: 'Q1 Advisory Roles' },
          { name: 'summary', label: 'Summary', type: 'textarea', placeholder: 'What relationships, calls, and roles belong here?' }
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
        body: 'This removes the project card and its scoped messages, calls, meetings, roles, and contacts.',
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
      updateHash();
      render();
    };
  });

  const filterInput = document.querySelector('#record-filter');
  filterInput.oninput = () => {
    const q = filterInput.value.toLowerCase();
    document.querySelectorAll('#record-list article').forEach(el => {
      el.hidden = !el.dataset.search.toLowerCase().includes(q);
    });
  };

  document.querySelector('#add-record').onclick = async () => {
    const viewMeta = VIEWS.find(v => v.key === activeView);
    const values = await openFormModal({
      title: `Add ${viewMeta.singular} to ${project.title}`,
      submitLabel: `Add ${viewMeta.singular}`,
      fields: fieldsForView(activeView)
    });
    if (!values) return;
    const payload = { ...values, projectId: project.id };
    if (activeView === 'contacts') {
      payload.connections = (values.connections || '').split(',').map(s => s.trim()).filter(Boolean);
    }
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
      if (activeView === 'contacts') {
        payload.connections = (values.connections || '').split(',').map(s => s.trim()).filter(Boolean);
      }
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

  const pathBtn = document.querySelector('#find-path');
  if (pathBtn) {
    pathBtn.onclick = async () => {
      const from = document.querySelector('#path-from').value;
      const to = document.querySelector('#path-to').value;
      const res = await api(`path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&projectId=all`);
      document.querySelector('#path-result').textContent = res.path.length ? res.path.join(' → ') : 'No path recorded.';
    };
  }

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
              note: get('note'),
              connections: []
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
