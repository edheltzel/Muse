/** Talk between the reader and the agent while a page is open. It is transport: nothing here is written to the document. */
export interface ChatMessage {
  /** Counts up per document, so a page that connects again can tell what it has. */
  number: number;
  from: "reader" | "agent";
  author: string;
  text: string;
  at: string;
}

const MAX_LENGTH = 4000;
const KEEP = 500;

export function chatLog() {
  const messages: ChatMessage[] = [];
  let count = 0;
  return {
    messages,
    add(from: ChatMessage["from"], author: unknown, text: unknown): ChatMessage {
      const trimmed = typeof text === "string" ? text.trim() : "";
      if (!trimmed) throw new Error("Write a message first.");
      if (trimmed.length > MAX_LENGTH) throw new Error(`A message can have up to ${MAX_LENGTH} characters.`);
      const name = typeof author === "string" && author.trim() ? author.trim().slice(0, 60) : from === "agent" ? "Agent" : "Reviewer";
      const message = { number: (count += 1), from, author: name, text: trimmed, at: new Date().toISOString() };
      messages.push(message);
      if (messages.length > KEEP) messages.shift();
      return message;
    },
  };
}

export const chatButton = `<button type="button" class="btn" data-chat-open aria-expanded="false" aria-controls="muse-chat">Chat</button>`;

export const chatDrawer = `<aside class="muse-chat" id="muse-chat" popover="manual" aria-label="Chat with the agent">
<header><h2>Chat</h2><button type="button" class="btn" data-chat-close>Close</button></header>
<p class="muse-part__note" data-chat-status role="status"></p>
<ol role="log" aria-live="polite" aria-label="Messages" tabindex="0" data-chat-log></ol>
<form>
<label>Message<textarea rows="3" data-chat-text maxlength="${MAX_LENGTH}"></textarea></label>
<button class="btn-primary">Send</button>
<p class="muse-part__note">Chat is not saved in the document. Use a comment for anything that must be kept.</p>
<p role="status" data-chat-result></p>
</form>
</aside>`;

/** Runs inside the review script, which owns the connection. */
export const chatScript = `
  const chat = document.querySelector('.muse-chat');
  const chatOpen = document.querySelector('[data-chat-open]');
  const inChat = name => chat.querySelector('[data-chat-' + name + ']');
  const shown = new Set();
  const readKey = 'muse-chat:' + location.pathname;
  let read = Number(sessionStorage.getItem(readKey)) || 0;
  const chatIsOpen = () => chat.matches(':popover-open');
  function markChat() {
    if (chatIsOpen()) sessionStorage.setItem(readKey, String(read = Math.max(0, ...shown)));
    const unread = [...inChat('log').querySelectorAll('[data-from="agent"]')].filter(item => Number(item.dataset.number) > read).length;
    chatOpen.textContent = unread ? 'Chat (' + unread + ' new)' : 'Chat';
    chatOpen.setAttribute('aria-expanded', String(chatIsOpen()));
  }
  function showMessages(messages) {
    const log = inChat('log');
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    for (const { number, from, author, text, at } of messages) {
      // A page that connects again gets every message again.
      if (shown.has(number)) continue;
      shown.add(number);
      const item = document.createElement('li');
      item.dataset.from = from;
      item.dataset.number = number;
      const who = Object.assign(document.createElement('p'), { className: 'muse-chat__who', textContent: author + ', ' + new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
      item.append(who, Object.assign(document.createElement('p'), { textContent: text }));
      log.append(item);
    }
    if (atEnd) log.scrollTop = log.scrollHeight;
    markChat();
  }
  function closeChat() {
    chat.hidePopover();
    markChat();
    chatOpen.focus();
  }
  chatOpen.onclick = () => {
    if (chatIsOpen()) return closeChat();
    chat.showPopover();
    markChat();
    inChat('log').scrollTop = inChat('log').scrollHeight;
    inChat('text').focus();
  };
  inChat('close').onclick = closeChat;
  chat.onkeydown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeChat(); }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); chat.querySelector('form').requestSubmit(); }
  };
  chat.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    const field = inChat('text');
    const text = field.value;
    inChat('result').textContent = '';
    try {
      const response = await fetch(location.pathname + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!response.ok) throw new Error(await response.text());
      showMessages([await response.json()]);
      inChat('log').scrollTop = inChat('log').scrollHeight;
      if (field.value === text) field.value = '';
    } catch (problem) {
      inChat('result').textContent = 'Not sent. ' + problem.message;
    }
    field.focus();
  };`;
