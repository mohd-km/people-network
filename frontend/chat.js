const trashIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>';
const plusIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const chevronIcon = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
const delivery = {
  sending: ['Sending', 'M8 4.5V8l2.5 1.5 M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0'],
  delivered: ['Delivered', 'm1 8 3 3 7-7 M8 11l7-7'],
  failed: ['Not delivered', 'M8 3v6 M8 12.5v.1']
};
const maxFiles = 5;
const maxBytes = 8 * 1024 * 1024;
const textFile = /\.(txt|md|markdown|csv|json)$/i;
export const attachAccept = '.txt,.md,.markdown,.csv,.json,.pdf,.png,.jpg,.jpeg,.webp';

export function formatRouteLabel(routing) {
  if (!routing || routing.auto || (!routing.mode && !routing.node)) return 'Auto';
  const parts = [];
  if (routing.mode) parts.push(routing.mode === 'think' ? 'Think' : 'Fast');
  if (routing.node) parts.push(routing.node === 'pc' ? 'PC' : 'Cloud');
  return parts.length ? parts.join(' · ') : 'Auto';
}

function preview(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 140 ? line.slice(0, 139) + '…' : line;
}

function sizeLabel(bytes) {
  if (!bytes) return '';
  return bytes < 1024 ? bytes + ' B' : bytes < 1048576 ? Math.round(bytes / 1024) + ' KB' : Math.round(bytes / 1048576) + ' MB';
}

function newId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
}

// Read text files so the assistant can use them. Other files are listed by name only.
export async function readAttachment(file) {
  if (file.size > maxBytes) throw Error(`${file.name} is larger than 8 MB.`);
  const type = file.type || (textFile.test(file.name) ? 'text/plain' : '');
  const item = { name: file.name, type, size: file.size };
  if (textFile.test(file.name) || /^text\//.test(type)) {
    item.type = /json$/i.test(file.name) ? 'application/json' : /csv$/i.test(file.name) ? 'text/csv' : type.startsWith('text/') ? type : 'text/plain';
    item.text = (await file.text()).slice(0, 20000);
  }
  return item;
}

export function createChat({ request, note, scopeKey = 'personal', title = 'Personal', onConfirmClear } = {}) {
  let currentScopeKey = scopeKey;
  let currentTitle = title;
  let routing = { auto: true, mode: null, node: null };

  const root = document.createElement('section');
  root.className = 'input-engine';
  root.innerHTML = `
    <div class="chat-heading">
      <div class="chat-heading-title">
        <h3 class="chat-title"></h3>
        <span class="chat-scope-badge"></span>
      </div>
      <button type="button" class="chat-open" aria-haspopup="dialog">History</button>
    </div>
    <div class="chat-latest" aria-live="polite"></div>
    <div class="chat-inline"></div>
    <small class="chat-note"></small>
    <dialog class="chat-history" aria-label="Chat history">
      <div class="chat-history-screen">
        <div class="chat-heading chat-history-header">
          <div class="chat-heading-title">
            <h2 class="chat-history-title">History</h2>
            <span class="chat-scope-badge chat-history-scope"></span>
          </div>
          <div class="chat-history-actions">
            <button type="button" class="chat-clear" title="Clear history" aria-label="Clear history">${trashIcon}</button>
            <button type="button" class="chat-close" autofocus>Close</button>
          </div>
        </div>
        <div class="chat-stream" aria-label="Messages"></div>
        <div class="chat-dock"></div>
      </div>
    </dialog>
    <dialog class="chat-confirm-modal" aria-labelledby="chat-clear-heading">
      <div class="chat-modal-card">
        <h3 id="chat-clear-heading">Clear scoped chat history?</h3>
        <p class="chat-modal-copy"></p>
        <div class="chat-modal-actions">
          <button type="button" class="chat-modal-cancel">Cancel</button>
          <button type="button" class="chat-modal-confirm">Clear history</button>
        </div>
      </div>
    </dialog>
  `;
  const find = selector => root.querySelector(selector);
  const dialog = find('.chat-history');
  const confirmModal = find('.chat-confirm-modal');
  const stream = find('.chat-stream');
  const latest = find('.chat-latest');
  const clear = find('.chat-clear');
  const open = find('.chat-open');
  const titleEl = find('.chat-title');
  const scopeBadgeEl = find('.chat-scope-badge');
  const historyScopeEl = find('.chat-history-scope');
  find('.chat-note').textContent = note || '';

  const form = document.createElement('form');
  form.className = 'chat-form';
  form.innerHTML = `
    <div class="chat-quote" hidden>
      <div><strong></strong><span></span></div>
      <button type="button" aria-label="Cancel" title="Cancel">×</button>
    </div>
    <div class="chat-files" hidden></div>
    <div class="chat-input-row">
      <input class="chat-file-input" type="file" accept="${attachAccept}" multiple hidden>
      <button type="button" class="chat-attach" aria-label="Attach files" title="Attach files">${plusIcon}</button>
      <textarea rows="2" maxlength="20000" required aria-label="Message" placeholder="Add notes, prep a call, or ask a follow-up in this workspace"></textarea>
      <div class="chat-route-wrap">
        <button type="button" class="chat-route-trigger" aria-haspopup="menu" aria-expanded="false" title="Input Engine routing">
          <span class="chat-route-label">Auto</span>${chevronIcon}
        </button>
        <div class="chat-route-popover" role="menu" hidden>
          <button type="button" class="route-auto-btn is-active" data-route-auto="true" role="menuitemradio" aria-checked="true">
            <span>Auto</span>
            <small>Smart default</small>
          </button>
          <div class="route-group">
            <span class="route-group-label">Mode</span>
            <div class="route-segment">
              <button type="button" class="route-opt" data-route-mode="fast">Fast</button>
              <button type="button" class="route-opt" data-route-mode="think">Think</button>
            </div>
          </div>
          <div class="route-group">
            <span class="route-group-label">Node</span>
            <div class="route-segment">
              <button type="button" class="route-opt" data-route-node="cloud">Cloud</button>
              <button type="button" class="route-opt" data-route-node="pc">PC</button>
            </div>
          </div>
        </div>
      </div>
      <button class="chat-send" type="submit">Send</button>
    </div>
    <p class="chat-status" role="status"></p>
    <div class="chat-diagnosis" role="status" hidden></div>
  `;
  const input = form.querySelector('textarea');
  const send = form.querySelector('.chat-send');
  const quote = form.querySelector('.chat-quote');
  const status = form.querySelector('.chat-status');
  const filesRow = form.querySelector('.chat-files');
  const fileInput = form.querySelector('.chat-file-input');
  const attach = form.querySelector('.chat-attach');
  const diagnosis = form.querySelector('.chat-diagnosis');
  const routeTrigger = form.querySelector('.chat-route-trigger');
  const routeLabel = form.querySelector('.chat-route-label');
  const routePopover = form.querySelector('.chat-route-popover');
  find('.chat-inline').append(form);

  let messages = [];
  let replyTo = null;
  let editing = null;
  let files = [];
  let busy = false;

  function syncScopeHeader() {
    titleEl.textContent = `${currentTitle} chat`;
    scopeBadgeEl.textContent = currentScopeKey;
    historyScopeEl.textContent = currentScopeKey;
  }

  function syncRoutingUI() {
    const label = formatRouteLabel(routing);
    routeLabel.textContent = label;
    routeTrigger.classList.toggle('is-custom', !routing.auto);
    const autoBtn = routePopover.querySelector('[data-route-auto]');
    autoBtn.classList.toggle('is-active', routing.auto);
    autoBtn.setAttribute('aria-checked', String(routing.auto));
    routePopover.querySelectorAll('[data-route-mode]').forEach(btn => {
      const active = !routing.auto && routing.mode === btn.dataset.routeMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    routePopover.querySelectorAll('[data-route-node]').forEach(btn => {
      const active = !routing.auto && routing.node === btn.dataset.routeNode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function closeRoutePopover() {
    routePopover.hidden = true;
    routeTrigger.setAttribute('aria-expanded', 'false');
  }

  routeTrigger.onclick = event => {
    event.stopPropagation();
    const opening = routePopover.hidden;
    routePopover.hidden = !opening;
    routeTrigger.setAttribute('aria-expanded', String(opening));
  };

  routePopover.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.routeAuto) {
      routing = { auto: true, mode: null, node: null };
      syncRoutingUI();
      closeRoutePopover();
      return;
    }
    if (target.dataset.routeMode) {
      const nextMode = routing.mode === target.dataset.routeMode ? null : target.dataset.routeMode;
      routing = {
        auto: !nextMode && !routing.node,
        mode: nextMode,
        node: routing.node
      };
      syncRoutingUI();
      return;
    }
    if (target.dataset.routeNode) {
      const nextNode = routing.node === target.dataset.routeNode ? null : target.dataset.routeNode;
      routing = {
        auto: !routing.mode && !nextNode,
        mode: routing.mode,
        node: nextNode
      };
      syncRoutingUI();
    }
  });

  document.addEventListener('click', event => {
    if (!routePopover.hidden && !form.querySelector('.chat-route-wrap').contains(event.target)) {
      closeRoutePopover();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !routePopover.hidden) {
      closeRoutePopover();
      routeTrigger.focus();
    }
  });

  function setQuote(label, text) {
    quote.hidden = !label;
    if (!label) return;
    quote.querySelector('strong').textContent = label;
    quote.querySelector('span').textContent = preview(text);
  }

  function chooseReply(message) {
    replyTo = message;
    if (message) editing = null;
    setQuote(message && (message.role === 'user' ? 'Replying to you' : 'Replying to the assistant'), message?.text ?? '');
  }

  function chooseEdit(message) {
    editing = message;
    replyTo = null;
    files = [];
    renderFiles();
    setQuote(message && 'Editing your message', message?.text ?? '');
    if (message) input.value = message.text;
    send.textContent = message ? 'Save' : 'Send';
    attach.disabled = busy || Boolean(message);
  }

  function renderFiles() {
    filesRow.hidden = !files.length;
    filesRow.replaceChildren(...files.map((file, index) => {
      const chip = document.createElement('span');
      chip.className = 'chat-file';
      chip.textContent = file.name + (file.size ? ' · ' + sizeLabel(file.size) : '');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Remove ' + file.name);
      remove.onclick = () => {
        files.splice(index, 1);
        renderFiles();
      };
      chip.append(remove);
      return chip;
    }));
  }

  function tick(message) {
    const state = message.status in delivery ? message.status : '';
    if (!state) return null;
    const [label, path] = delivery[state];
    const mark = document.createElement('span');
    mark.className = 'chat-tick chat-tick-' + state;
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', label);
    mark.title = label;
    mark.innerHTML = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
    return mark;
  }

  function action(label, className, onclick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = label;
    button.disabled = busy;
    button.onclick = onclick;
    return button;
  }

  function bubble(message, byId) {
    const item = document.createElement('div');
    item.className = 'chat-bubble chat-bubble-' + message.role;
    const headerRow = document.createElement('div');
    headerRow.className = 'chat-bubble-head';
    const label = document.createElement('strong');
    label.textContent = message.role === 'user' ? 'You' : 'Assistant';
    headerRow.append(label);
    if (message.routing?.label) {
      const routeTag = document.createElement('span');
      routeTag.className = 'chat-route-chip';
      routeTag.textContent = message.routing.label;
      headerRow.append(routeTag);
    }
    item.append(headerRow);

    const parent = message.role === 'user' && byId.get(message.replyTo);
    if (parent) {
      const excerpt = document.createElement('blockquote');
      excerpt.textContent = preview(parent.text);
      item.append(excerpt);
    }
    const content = document.createElement('p');
    content.textContent = message.text;
    item.append(content);
    if (message.attachments?.length) {
      const list = document.createElement('div');
      list.className = 'chat-files chat-files-sent';
      for (const file of message.attachments) {
        const chip = document.createElement('span');
        chip.className = 'chat-file';
        chip.textContent = file.name + (file.size ? ' · ' + sizeLabel(file.size) : '');
        list.append(chip);
      }
      item.append(list);
    }
    if (message.status === 'failed' && message.error) {
      const error = document.createElement('small');
      error.className = 'chat-error';
      error.textContent = message.error;
      item.append(error);
    }
    const meta = document.createElement('div');
    meta.className = 'chat-meta';
    if (message.status !== 'sending') {
      meta.append(action('Reply', 'chat-reply', () => {
        chooseReply(message);
        input.focus();
      }));
    }
    if (message.role === 'user' && message.status !== 'sending') {
      meta.append(action('Edit', 'chat-reply chat-edit', () => {
        chooseEdit(message);
        input.focus();
      }));
    }
    if (message.status === 'failed') {
      meta.append(action('Diagnose', 'chat-reply chat-diagnose', () => runDiagnose(message)));
      meta.append(action('Retry', 'chat-reply chat-retry', () => retry(message)));
    }
    if (message.edited) {
      const edited = document.createElement('small');
      edited.className = 'chat-edited';
      edited.textContent = 'edited';
      meta.append(edited);
    }
    const mark = message.role === 'user' && tick(message);
    if (mark) meta.append(mark);
    item.append(meta);
    return item;
  }

  function render() {
    const byId = new Map(messages.map(message => [message.id, message]));
    latest.replaceChildren(...messages.slice(-2).map(message => bubble(message, byId)));
    if (dialog.open) {
      stream.replaceChildren(...messages.map(message => bubble(message, byId)));
      if (!messages.length) {
        const empty = document.createElement('p');
        empty.textContent = `No messages in ${currentTitle} yet.`;
        stream.append(empty);
      }
    }
    if (replyTo && !byId.has(replyTo.id)) chooseReply(null);
    if (editing && !byId.has(editing.id)) chooseEdit(null);
    clear.disabled = busy || !messages.length;
    send.disabled = busy;
    attach.disabled = busy || Boolean(editing);
    input.readOnly = busy;
  }

  async function update(name, payload, pendingText, optimistic) {
    if (busy) return false;
    busy = true;
    diagnosis.hidden = true;
    const reqScopeKey = currentScopeKey;
    if (optimistic) messages = [...messages, optimistic];
    render();
    scrollToLatest();
    status.textContent = pendingText;
    try {
      const res = await request(name, { ...(payload || {}), scopeKey: reqScopeKey });
      if (reqScopeKey === currentScopeKey) {
        ({ messages } = res);
      }
      status.textContent = '';
      return true;
    } catch (error) {
      if (reqScopeKey !== currentScopeKey) return false;
      if (Array.isArray(error.messages)) {
        messages = error.messages;
        status.textContent = 'Not delivered. Diagnose to see why, or Retry.';
        return 'failed';
      }
      if (optimistic) {
        messages = messages.map(message => message === optimistic
          ? { ...optimistic, status: 'failed', error: error.message, local: true } : message);
        status.textContent = 'Not delivered. Diagnose to see why, or Retry.';
        return 'failed';
      }
      status.textContent = error.message;
      if (error.status === 409) {
        try {
          ({ messages } = await request('history', { scopeKey: currentScopeKey }));
        } catch {
          // Keep the draft and the original error if history is unavailable.
        }
      }
      return false;
    } finally {
      busy = false;
      render();
      scrollToLatest();
    }
  }

  async function retry(message) {
    if (message.local) {
      messages = messages.filter(item => item !== message);
      const { text, replyTo: target, attachments, clientMessageId, routing: msgRouting } = message;
      await update('send', { text, replyTo: target, attachments, clientMessageId, routing: msgRouting }, 'Retrying…', { ...message, status: 'sending', error: undefined, local: false });
    } else {
      await update('retry', { id: message.id }, 'Retrying…');
    }
  }

  async function runDiagnose(message) {
    if (busy) return;
    status.textContent = 'Checking…';
    diagnosis.hidden = true;
    let result;
    try {
      result = await request('diagnose', { scopeKey: currentScopeKey });
    } catch (error) {
      result = { ok: false, summary: 'The app itself did not answer: ' + error.message + '. Check that it is still running.', checks: [] };
    }
    status.textContent = '';
    const titleNode = document.createElement('strong');
    titleNode.textContent = result.summary;
    const list = document.createElement('ul');
    for (const check of result.checks || []) {
      const row = document.createElement('li');
      row.className = check.ok ? 'is-ok' : 'is-off';
      row.textContent = `${check.ok ? 'Ready' : 'Needs attention'}: ${check.name}. ${check.detail}`;
      list.append(row);
    }
    const actions = document.createElement('div');
    actions.className = 'chat-meta';
    actions.append(action('Retry', 'chat-reply chat-retry', () => retry(message)),
      action('Dismiss', 'chat-reply', () => { diagnosis.hidden = true; }));
    diagnosis.replaceChildren(titleNode, list, actions);
    diagnosis.hidden = false;
  }

  function scrollToLatest() {
    if (dialog.open) stream.scrollTop = stream.scrollHeight;
  }

  clear.onclick = async () => {
    if (onConfirmClear) {
      const ok = await onConfirmClear(currentTitle, currentScopeKey);
      if (ok && await update('clear', null, 'Clearing history…')) input.focus();
      return;
    }
    confirmModal.querySelector('.chat-modal-copy').textContent =
      `This removes only the chat history for ${currentTitle} (${currentScopeKey}). Other projects and workspace records stay intact.`;
    confirmModal.showModal();
  };

  confirmModal.querySelector('.chat-modal-cancel').onclick = () => confirmModal.close();
  confirmModal.querySelector('.chat-modal-confirm').onclick = async () => {
    confirmModal.close();
    if (await update('clear', null, 'Clearing history…')) input.focus();
  };

  attach.onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    status.textContent = '';
    try {
      const picked = Array.from(fileInput.files || []);
      if (files.length + picked.length > maxFiles) throw Error(`Attach up to ${maxFiles} files at a time.`);
      files = [...files, ...await Promise.all(picked.map(readAttachment))];
    } catch (error) {
      status.textContent = error.message;
    }
    fileInput.value = '';
    renderFiles();
  };

  open.onclick = async () => {
    dialog.showModal();
    document.documentElement.classList.add('chat-history-open');
    find('.chat-dock').append(form);
    render();
    await update('history', null, 'Loading history…');
    scrollToLatest();
  };
  find('.chat-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('chat-history-open');
    find('.chat-inline').append(form);
    open.focus();
  });
  quote.querySelector('button').onclick = () => {
    if (editing) {
      chooseEdit(null);
      input.value = '';
    } else chooseReply(null);
    input.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    closeRoutePopover();
    const routeSnapshot = { ...routing, label: formatRouteLabel(routing) };
    let result;
    if (editing) {
      result = await update('edit', { id: editing.id, text, routing: routeSnapshot }, 'Saving and asking again…');
      if (result) chooseEdit(null);
    } else {
      const clientMessageId = newId();
      const attachments = files.length ? files : undefined;
      const optimistic = {
        id: 'local-' + clientMessageId,
        role: 'user',
        text,
        replyTo: replyTo?.id ?? null,
        attachments,
        clientMessageId,
        routing: routeSnapshot,
        status: 'sending'
      };
      result = await update('send', { text, replyTo: replyTo?.id, attachments, clientMessageId, routing: routeSnapshot }, 'Preparing reply…', optimistic);
      if (result) {
        files = [];
        renderFiles();
        chooseReply(null);
      }
    }
    if (result) {
      input.value = '';
      input.focus();
    }
  };

  root.setScope = async (nextScopeKey, nextTitle) => {
    if (nextScopeKey === currentScopeKey && nextTitle === currentTitle) return;
    currentScopeKey = nextScopeKey;
    currentTitle = nextTitle || nextScopeKey;
    chooseReply(null);
    chooseEdit(null);
    files = [];
    renderFiles();
    messages = [];
    syncScopeHeader();
    render();
    await update('history', null, '');
  };

  syncScopeHeader();
  syncRoutingUI();
  void update('history', null, '');
  return root;
}
