const trashIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/></svg>';
const confirmIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';

function preview(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 140 ? line.slice(0, 139) + '…' : line;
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
      <button type="button" aria-label="Cancel reply" title="Cancel reply">×</button>
    </div>
    <div class="chat-input-row">
      <textarea rows="2" maxlength="20000" required aria-label="Message" placeholder="Add meeting notes or ask a follow-up"></textarea>
      <button class="chat-send" type="submit">Send</button>
    </div>
    <p class="chat-status" role="status"></p>
  `;
  const input = form.querySelector('textarea');
  const send = form.querySelector('.chat-send');
  const quote = form.querySelector('.chat-quote');
  const status = form.querySelector('.chat-status');
  find('.chat-inline').append(form);
  let messages = [];
  let replyTo = null;
  let busy = false;
  let confirmTimer;

  function chooseReply(message) {
    replyTo = message;
    quote.hidden = !message;
    if (!message) return;
    quote.querySelector('strong').textContent = message.role === 'user' ? 'Replying to you' : 'Replying to the assistant';
    quote.querySelector('span').textContent = preview(message.text);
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
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-reply';
    button.textContent = 'Reply';
    button.disabled = busy;
    button.onclick = () => {
      chooseReply(message);
      input.focus();
    };
    item.append(content, button);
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
    clear.disabled = busy || !messages.length;
    send.disabled = busy;
    input.readOnly = busy;
  }

  async function update(action, payload, pendingText) {
    if (busy) return false;
    busy = true;
    render();
    status.textContent = pendingText;
    try {
      ({ messages } = await request(action, payload));
      status.textContent = '';
      return true;
    } catch (error) {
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
    }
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
  form.querySelector('.chat-quote button').onclick = () => {
    chooseReply(null);
    input.focus();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || busy) return;
    resetConfirm();
    if (await update('send', { text, replyTo: replyTo?.id }, 'Preparing reply…')) {
      input.value = '';
      chooseReply(null);
      scrollToLatest();
      input.focus();
    }
  };
  void update('history', null, '');
  return root;
}
