const trashIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>';
const confirmIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';
const plusIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const delivery = {
  sending: ['Sending', 'M8 4.5V8l2.5 1.5 M14 8a6 6 0 1 1-12 0 6 6 0 0 1 12 0'],
  delivered: ['Delivered', 'm1 8 3 3 7-7 M8 11l7-7'],
  failed: ['Not delivered', 'M8 3v6 M8 12.5v.1']
};
const maxFiles = 5;
const maxBytes = 8 * 1024 * 1024;
const textFile = /\.(txt|md|markdown|csv|json)$/i;
export const attachAccept = '.txt,.md,.markdown,.csv,.json,.pdf,.png,.jpg,.jpeg,.webp';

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

export function createChat({ request, note }) {
  const root = document.createElement('section');
  root.className = 'input-engine';
  root.innerHTML = `
    <div class="chat-heading">
      <h3>Notes &amp; preparation</h3>
      <button type="button" class="chat-open" aria-haspopup="dialog">History</button>
    </div>
    <div class="chat-latest" aria-live="polite"></div>
    <div class="chat-inline"></div>
    <small class="chat-note"></small>
    <dialog class="chat-history" aria-label="Chat history">
      <div class="chat-history-screen">
        <div class="chat-heading chat-history-header">
          <h2>History</h2>
          <div class="chat-history-actions">
            <button type="button" class="chat-clear" title="Clear history" aria-label="Clear history">${trashIcon}</button>
            <button type="button" class="chat-close" autofocus>Close</button>
          </div>
        </div>
        <p class="chat-confirm" role="status" hidden>Tap again to clear this chat history.</p>
        <div class="chat-stream" aria-label="Messages"></div>
        <div class="chat-dock"></div>
      </div>
    </dialog>
  `;
  const find = selector => root.querySelector(selector);
  const dialog = find('dialog');
  const stream = find('.chat-stream');
  const latest = find('.chat-latest');
  const clear = find('.chat-clear');
  const confirm = find('.chat-confirm');
  const open = find('.chat-open');
  find('.chat-note').textContent = note;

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
      <textarea rows="2" maxlength="20000" required aria-label="Message" placeholder="Add meeting notes or ask a follow-up"></textarea>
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
  find('.chat-inline').append(form);
  let messages = [];
  let replyTo = null;
  let editing = null;
  let files = [];
  let busy = false;
  let confirmTimer;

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
    const label = document.createElement('strong');
    label.textContent = message.role === 'user' ? 'You' : 'Assistant';
    item.append(label);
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
        empty.textContent = 'No messages yet.';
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
    if (optimistic) messages = [...messages, optimistic];
    render();
    scrollToLatest();
    status.textContent = pendingText;
    try {
      ({ messages } = await request(name, payload));
      status.textContent = '';
      return true;
    } catch (error) {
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
          ({ messages } = await request('history'));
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
      const { text, replyTo: target, attachments, clientMessageId } = message;
      await update('send', { text, replyTo: target, attachments, clientMessageId }, 'Retrying…', { ...message, status: 'sending', error: undefined, local: false });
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
      result = await request('diagnose');
    } catch (error) {
      result = { ok: false, summary: 'The app itself did not answer: ' + error.message + '. Check that it is still running.', checks: [] };
    }
    status.textContent = '';
    const title = document.createElement('strong');
    title.textContent = result.summary;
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
    diagnosis.replaceChildren(title, list, actions);
    diagnosis.hidden = false;
  }

  function resetConfirm() {
    clearTimeout(confirmTimer);
    confirmTimer = undefined;
    clear.innerHTML = trashIcon;
    clear.setAttribute('aria-label', 'Clear history');
    clear.title = 'Clear history';
    confirm.hidden = true;
  }

  function scrollToLatest() {
    if (dialog.open) stream.scrollTop = stream.scrollHeight;
  }

  clear.onclick = async () => {
    if (confirmTimer === undefined) {
      clear.innerHTML = confirmIcon;
      clear.setAttribute('aria-label', 'Confirm clear history');
      clear.title = 'Confirm clear history';
      confirm.hidden = false;
      confirmTimer = setTimeout(resetConfirm, 5000);
      return;
    }
    resetConfirm();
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
    resetConfirm();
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
    resetConfirm();
    let result;
    if (editing) {
      result = await update('edit', { id: editing.id, text }, 'Saving and asking again…');
      if (result) chooseEdit(null);
    } else {
      const clientMessageId = newId();
      const attachments = files.length ? files : undefined;
      const optimistic = { id: 'local-' + clientMessageId, role: 'user', text, replyTo: replyTo?.id ?? null, attachments, clientMessageId, status: 'sending' };
      result = await update('send', { text, replyTo: replyTo?.id, attachments, clientMessageId }, 'Preparing reply…', optimistic);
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
  void update('history', null, '');
  return root;
}
