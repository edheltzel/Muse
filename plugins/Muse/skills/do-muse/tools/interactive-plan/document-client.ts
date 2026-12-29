import { INTENTS } from "./review-data";
import { chatScript } from "./live-chat";
import { navigationPanel, navigationScript, navigationStyles } from "./navigation-client";
import { versionPanel, versionScript, versionStyles } from "./version-client";
import { INTENT_LABELS } from "./review-render";

const kindFields = `<div class="muse-feedback__meta">
<label>Kind of comment<select data-intent>${INTENTS.map((intent) => `<option value="${intent}">${INTENT_LABELS[intent]}</option>`).join("")}</select></label>
<label class="muse-part__choice"><input type="checkbox" data-nonblocking autocomplete="off"><span>Doesn't block approval</span></label>
</div>`;

export const feedbackPanel = `${navigationPanel}
<section class="doc muse-feedback" id="muse-review-panel" aria-label="Review document">
<h2>Review</h2>
<p>Select text in the document to comment on it. Comments here are about the whole document.</p>
<label>Comment on the document<textarea rows="3" data-message></textarea></label>
${kindFields}
<button class="btn" data-comment>Comment</button> <button class="btn" data-pick>Choose a passage</button>
<label>Overall feedback (optional)<textarea rows="3" data-overall></textarea></label>
<div data-ready-state aria-live="polite"><p data-ready-text></p><ul data-blockers></ul></div>
<button class="btn-primary" data-approve disabled>Approve</button> <button class="btn" data-done>Done Reviewing</button>
<p class="muse-part__note">Done Reviewing sends your feedback without approving. The page stays open for the next round.</p>
<div class="muse-delivery" data-delivery hidden>
<h3>Agent</h3>
<p data-listening role="status"></p>
<div data-no-agent hidden><p>To let one pick up your feedback, give it this command:</p><pre><code data-watch-command></code></pre></div>
<button type="button" class="btn" data-copy-feedback>Copy open comments as a prompt</button> <span role="status" data-copied></span>
<ol data-sends></ol>
</div>
${versionPanel}
<p role="status" data-result></p>
</section>
<div class="muse-passage muse-feedback" popover="manual" role="dialog" aria-label="Comment on the selected passage">
<form>
<blockquote data-quote></blockquote>
<label data-part-label hidden>About<select data-part></select></label>
<label><span data-passage-label>Comment</span><textarea rows="3" data-passage-message></textarea></label>
${kindFields}
<button class="btn-primary" data-passage-comment>Comment</button> <button type="button" class="btn" data-passage-suggest aria-pressed="false">Suggest a replacement</button> <button type="button" class="btn" data-passage-close>Close</button>
<div data-conflict hidden><p>This text changed while you wrote. Your comment is not sent.</p><div class="muse-conflict"><div><h3>When you wrote</h3><p data-conflict-before></p></div><div><h3>Now</h3><p data-conflict-now></p></div></div><button type="button" class="btn" data-conflict-move>Comment on the new text</button></div>
<div data-unsent hidden><p>You have text that is not sent.</p><button type="button" class="btn" data-keep>Keep editing</button> <button type="button" class="btn" data-discard>Discard</button></div>
<p role="status" data-passage-result></p>
</form>
</div>
<p class="muse-pick-hint" role="status" hidden></p>`;

export const feedbackStyles = `.muse-feedback:not([popover]) { margin-block: 2rem; border-top: 1px solid var(--edge); }
.muse-passage { box-sizing: border-box; position: fixed; inset: auto; width: min(26rem, calc(100vw - 24px)); max-height: calc(100vh - 24px); overflow: auto; margin: 0; padding: 14px 16px; background: var(--page); color: var(--ink); border: 1px solid var(--ink); border-radius: var(--r); }
.muse-passage blockquote { white-space: pre-line; max-height: 5lh; margin: 0; padding-left: 12px; overflow: auto; border-left: 2px solid var(--ink); color: var(--muted); font-size: 14px; }
.muse-passage label:not(.muse-part__choice) { margin-block: 10px; }
.muse-passage [data-unsent] { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--line); }
.muse-conflict { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 8px; }
.muse-conflict > div { min-width: 0; overflow-wrap: anywhere; padding-left: 10px; border-left: 2px solid var(--line); }
.muse-conflict h3 { margin: 0; font-size: 13px; }
.muse-passage p { margin: 6px 0 0; }
.muse-passage [hidden] { display: none !important; }
.muse-pick-hint { position: fixed; inset: auto 0 0; z-index: 11; margin: 0; padding: 12px 16px; background: var(--ink); color: var(--page); text-align: center; }
.muse-pick-hint[hidden] { display: none; }
::highlight(muse-passage) { background: var(--soft); text-decoration: underline 2px; }
.muse-feedback label:not(.muse-part__choice) { display: block; margin-block: 1rem; }
.muse-feedback textarea, .muse-feedback select, .muse-review-actions textarea { display: block; box-sizing: border-box; width: 100%; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); border-radius: var(--r); padding: .6rem; }
.muse-feedback select { width: auto; min-height: 44px; }
.muse-feedback__meta { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0 24px; margin-bottom: 1rem; }
.muse-feedback__meta label { margin-block: 0 !important; }
.muse-feedback button, .muse-review-actions button { margin-block: .5rem; min-height: 44px; }
.muse-live-notice { position: sticky; top: 0; z-index: 10; margin: 0 0 16px; padding: 12px 16px; border: 1px solid var(--stop); border-radius: var(--r); background: var(--panel); color: var(--ink); overflow-wrap: anywhere; }
.muse-live-notice[hidden] { display: none; }
.muse-page__head [data-chat-open] { margin-left: auto; }
.muse-chat { box-sizing: border-box; position: fixed; inset: 0 0 0 auto; width: min(24rem, 100vw); height: 100dvh; max-height: none; margin: 0; padding: 16px; border: 0; border-left: 1px solid var(--ink); background: var(--page); color: var(--ink); }
.muse-chat:popover-open { display: flex; flex-direction: column; gap: 8px; }
.muse-chat header { display: flex; align-items: center; justify-content: space-between; }
.muse-chat h2 { margin: 0; font-size: 20px; }
.muse-chat ol { flex: 1; min-height: 0; overflow-y: auto; margin: 0; padding: 0; list-style: none; border-block: 1px solid var(--line); }
.muse-chat li { padding: 10px 0 10px 12px; border-left: 2px solid transparent; }
.muse-chat li[data-from="agent"] { border-left-color: var(--ink); }
.muse-chat li p { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.muse-chat .muse-chat__who { color: var(--muted); font-size: 13px; }
.muse-chat textarea { display: block; box-sizing: border-box; width: 100%; margin-top: 4px; padding: .6rem; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); border-radius: var(--r); }
.muse-chat button { min-height: 44px; margin-block: 8px; }
.muse-chat form p { margin: 4px 0 0; }
${versionStyles}
${navigationStyles}
.muse-delivery { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
.muse-delivery h3 { margin: 0 0 8px; }
.muse-delivery pre { overflow-x: auto; padding: 10px 12px; border: 1px solid var(--line); border-radius: var(--r); background: var(--panel); font-family: var(--font-mono); font-size: 13px; }
.muse-delivery ol { margin: 12px 0 0; padding-left: 1.4em; }
.muse-delivery [hidden] { display: none; }
.muse-feedback blockquote:empty, .muse-feedback ul:empty { display: none; }`;

export const feedbackScript = `(() => {
  const panel = document.querySelector('.muse-page > .muse-feedback');
  const article = document.querySelector('.muse-page__doc > article');
  const find = name => panel.querySelector('[data-' + name + ']');
  const popover = document.querySelector('.muse-passage');
  const inPopover = name => popover.querySelector('[data-' + name + ']');
  const hint = document.querySelector('.muse-pick-hint');
  const result = find('result');
  const message = find('message');
  const approve = find('approve');
  const notice = Object.assign(document.createElement('p'), { className: 'muse-live-notice', hidden: true });
  notice.setAttribute('role', 'status');
  document.querySelector('.muse-page__head').after(notice);
  // What the server sent for each block. Scripts change the live nodes, so those cannot be compared.
  const served = new WeakMap();
  const remember = node => served.set(node, node.outerHTML);
  [...article.children].forEach(remember);
  const assetsOf = page => [...page.querySelectorAll('style, script')].map(node => node.textContent).join('|');
  const assets = assetsOf(document);
  const stateKey = 'muse-review:' + location.pathname;
  let busy = false;
  let ended = false;
  let last = Promise.resolve();
  const unsaved = new Set();
  let swapping = false;

  function showReadiness({ blockers, notes }) {
    approve.disabled = blockers.length > 0;
    approve.textContent = notes ? 'Approve with notes' : 'Approve';
    find('ready-text').textContent = blockers.length ? 'Before you can approve:'
      : notes ? 'Ready to approve. Open notes that do not block: ' + notes + '.' : 'Ready to approve.';
    find('blockers').replaceChildren(...blockers.map(text => Object.assign(document.createElement('li'), { textContent: text })));
  }

  /** Runs one server call at a time, so each uses the version the last one left. */
  function queue(work) {
    const run = last.then(work);
    last = run.catch(() => {});
    return run;
  }
  const postOnce = body => queue(async () => {
    const response = await fetch(location.pathname, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, version: document.body.dataset.version })
    });
    if (!response.ok) throw Object.assign(new Error(await response.text()), { status: response.status });
    const saved = await response.json();
    document.body.dataset.version = saved.fileVersion;
    showReadiness(saved.readiness);
    return saved;
  });

  /** Someone else saved first. Most changes do not depend on what they wrote, so they go on top of it. */
  const post = async body => {
    try {
      return await postOnce(body);
    } catch (problem) {
      if (problem.status !== 409 || ['answer', 'why', 'done', 'approve'].includes(body.action)) throw problem;
      await refresh();
      if ((body.place || body.lines) && passageMoved()) throw new Error('This text changed while you wrote. Nothing was sent.');
      return postOnce(body);
    }
  };

  const controls = () => [...article.querySelectorAll('[data-answer], [data-why], [data-check], [data-reply-to]')];
  const idOf = control => control.dataset.answer || control.dataset.why || control.dataset.check;
  const keyOf = control => control.dataset.replyTo ? 'reply:' + control.dataset.replyTo
    : (control.dataset.answer ? 'answer:' : control.dataset.why ? 'why:' : 'check:') + idOf(control) + ':' + (control.type === 'radio' ? control.value : '');
  const statusOf = control => article.querySelector('[data-saved="' + (idOf(control)) + '"]');
  /** The words the reader answered to. A live update can put others above the same field. */
  const askedFor = new WeakMap();
  const askedOf = control => askedFor.get(control) ?? control.dataset.asked;
  /** The saved text an unsent one started from. */
  const bases = new WeakMap();
  const savers = new WeakMap();
  /** Text and choices the file does not have yet, and where the reader is typing. */
  function takeDrafts() {
    const active = document.activeElement;
    return controls().flatMap(control => {
      const text = control.tagName === 'TEXTAREA';
      const pending = unsaved.has(idOf(control));
      const focused = control === active;
      const edited = text && control.value !== control.defaultValue;
      if (!focused && !pending && !edited) return [];
      return [{ key: keyOf(control), text, edited, base: bases.get(control) ?? control.defaultValue, value: control.value, checked: control.checked, asked: askedOf(control), pending, status: pending ? statusOf(control).textContent : '',
        focus: focused ? [control.selectionStart, control.selectionEnd] : null }];
    });
  }
  function putDrafts(drafts) {
    const fields = new Map(controls().map(control => [keyOf(control), control]));
    for (const draft of drafts) {
      const control = fields.get(draft.key);
      if (!control) {
        if (draft.edited && draft.value.trim()) {
          message.value += (message.value ? '\\n' : '') + draft.value;
          result.textContent = 'The field you were typing in is gone. Your text is in the comment box.';
        }
        continue;
      }
      if (draft.edited) {
        control.value = draft.value;
        bases.set(control, draft.base);
      }
      else if (draft.pending) control.checked = draft.checked;
      if ((draft.edited || draft.pending) && draft.asked !== control.dataset.asked) askedFor.set(control, draft.asked);
      if (draft.pending) statusOf(control).textContent = draft.status;
      if (draft.focus && document.activeElement !== control) {
        control.focus({ preventScroll: true });
        if (draft.text) control.setSelectionRange(...draft.focus);
      }
    }
  }
  const anchors = () => [...article.children, panel].flatMap(node => {
    const { top, bottom } = node.getBoundingClientRect();
    return bottom > 0 && top < innerHeight ? [{ node, id: node.id, index: [...article.children].indexOf(node), top }] : [];
  });
  function putAnchor(seen) {
    for (const { node, id, index, top } of seen) {
      const target = node?.isConnected ? node : id ? document.getElementById(id) : node ? null : article.children[index];
      if (!target) continue;
      scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' });
      return;
    }
  }

  function reloadInPlace() {
    sessionStorage.setItem(stateKey, JSON.stringify({
      chat: { text: inChat('text').value, open: chatIsOpen() }, drafts: takeDrafts(), anchors: anchors().map(({ node, ...rest }) => rest),
      panel: { message: message.value, overall: find('overall').value, intent: find('intent').value, nonblocking: find('nonblocking').checked },
      passage: passage && { ...passage, range: undefined, message: inPopover('passage-message').value, intent: inPopover('intent').value, nonblocking: inPopover('nonblocking').checked, suggesting }
    }));
    leaving = true;
    location.reload();
  }
  function restoreAfterReload() {
    const saved = sessionStorage.getItem(stateKey);
    if (!saved) return;
    sessionStorage.removeItem(stateKey);
    const { drafts, anchors: seen, panel: fields, passage: open, chat: talk } = JSON.parse(saved);
    inChat('text').value = talk.text;
    if (talk.open) chatOpen.click();
    message.value = fields.message;
    find('overall').value = fields.overall;
    find('intent').value = fields.intent;
    find('nonblocking').checked = fields.nonblocking;
    putDrafts(drafts);
    putAnchor(seen);
    if (open) {
      showPassage(open);
      suggest(open.suggesting);
      inPopover('passage-message').value = open.message;
      inPopover('intent').value = open.intent;
      inPopover('nonblocking').checked = open.nonblocking;
    }
  }

  /** Puts the new blocks in place and keeps every node whose content is unchanged. */
  function swapBlocks(next) {
    const seen = anchors();
    const drafts = takeDrafts();
    const pool = new Map();
    for (const node of article.children) {
      const html = served.get(node);
      pool.set(html, [...(pool.get(html) ?? []), node]);
    }
    const added = [];
    const order = [...next.children].map(node => {
      const kept = pool.get(node.outerHTML)?.shift();
      if (kept) return kept;
      const fresh = document.importNode(node, true);
      remember(fresh);
      added.push(fresh);
      return fresh;
    });
    // Removing the field someone is typing in fires its change event.
    swapping = true;
    for (const left of pool.values()) left.forEach(node => node.remove());
    swapping = false;
    let cursor = article.firstElementChild;
    for (const node of order) {
      if (node === cursor) cursor = cursor.nextElementSibling;
      else article.insertBefore(node, cursor);
    }
    added.forEach(enhance);
    putDrafts(drafts);
    const contents = next.ownerDocument.querySelector('.muse-outline ol');
    document.querySelector('.muse-outline ol')?.replaceChildren(...[...(contents?.children ?? [])].map(entry => document.importNode(entry, true)));
    const sources = next.ownerDocument.querySelector('.muse-sources');
    if (sources) document.querySelector('.muse-sources')?.replaceWith(document.importNode(sources, true));
    document.dispatchEvent(new Event('muse:updated'));
    putAnchor(seen);
  }
  const refresh = (news = false) => queue(async () => {
    const response = await fetch(location.pathname);
    if (!response.ok) throw new Error(await response.text());
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    // News of a save made here can arrive after the next save. Then nothing is new.
    if (news && next.body.dataset.version === document.body.dataset.version) return;
    const hadContents = Boolean(document.querySelector('.muse-outline'));
    if (hadContents !== Boolean(next.querySelector('.muse-outline')) || assetsOf(next) !== assets || article.querySelector('[data-muse-explorer]')) return reloadInPlace();
    swapBlocks(next.querySelector('.muse-page__doc > article'));
    document.body.dataset.version = next.body.dataset.version;
    showReadiness(JSON.parse(next.body.dataset.readiness));
  });
  /** The record of decisions follows an answer. The rest of the page stays as it is, so nobody loses their place. */
  const updateDecisions = () => queue(async () => {
    const response = await fetch(location.pathname);
    if (!response.ok) return;
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    if (next.body.dataset.version !== document.body.dataset.version) return;
    const fresh = next.querySelector('.muse-decisions');
    const shown = article.querySelector('.muse-decisions');
    if (!fresh) return shown?.remove();
    const node = document.importNode(fresh, true);
    remember(node);
    // The answer saves when the reader presses another button. That button must not move before they let go.
    const held = document.activeElement;
    const before = held.getBoundingClientRect().top;
    if (shown) shown.replaceWith(node);
    else article.insertBefore(node, article.querySelector('.muse-review-summary'));
    if (held !== document.body) scrollBy({ top: held.getBoundingClientRect().top - before, behavior: 'instant' });
  });
  const updates = new EventSource(location.pathname + '/events');
  const OUTCOMES = { approved: 'Approved', approved_with_notes: 'Approved with notes', changes_requested: 'Changes requested' };
  const STATES = { waiting: 'waiting for an agent', taken: 'an agent has it', done: 'the agent is done', stopped: 'the agent stopped', failed: 'the agent could not do it' };
  function showAgent({ listening, approved, sends }) {
    find('delivery').hidden = false;
    inChat('status').textContent = listening ? 'An agent is listening.' : 'No agent is listening. It gets your messages when it waits for feedback again.';
    find('listening').textContent = listening ? 'An agent is waiting for your feedback.'
      : sends.at(-1)?.state === 'taken' ? 'An agent is working on your feedback.' : 'No agent is listening right now.';
    find('no-agent').hidden = listening || approved || sends.at(-1)?.state === 'taken';
    find('sends').replaceChildren(...sends.map(({ sentAt, outcome, state, note }) => {
      const item = document.createElement('li');
      item.dataset.state = state;
      item.textContent = (OUTCOMES[outcome] ?? 'Feedback sent') + ' at ' + new Date(sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ': ' + STATES[state] + '.' + (note ? ' ' + note : '');
      return item;
    }));
    if (approved) endReview();
  }
  function endReview() {
    if (ended) return;
    ended = true;
    // Someone may approve from another tab while text is waiting here. It stays, so it can be copied.
    const kept = unsentFields();
    result.textContent = 'Approved. ' + (kept.length ? 'You have text that was not sent. Copy it before you close this page.' : 'You can close this page.');
    document.querySelectorAll('.muse-page__doc :is(button, textarea, input), .muse-feedback :is(button, textarea, input, select)').forEach(control => {
      if (kept.includes(control)) control.readOnly = true;
      else if (!control.matches('[data-copy-feedback], [data-passage-close], [data-keep], [data-discard]')) control.disabled = true;
    });
  }
${chatScript}
  let lost;
  updates.onopen = () => { clearTimeout(lost); lost = undefined; if (notice.dataset.lost) { notice.hidden = true; delete notice.dataset.lost; } };
  // The browser connects again by itself, so only a server that stays away is worth a word.
  updates.onerror = () => {
    if (ended) return updates.close();
    lost ??= setTimeout(() => {
      notice.dataset.lost = 'true';
      notice.hidden = false;
      notice.textContent = 'This page is not connected to Muse any more. What you sent is in the file. Open the document again to continue.';
    }, 3000);
  };
  updates.onmessage = event => {
    const { version, error, agent, chat: messages } = JSON.parse(event.data);
    if (messages) showMessages(messages);
    if (agent) showAgent(agent);
    if (!version && !error) return;
    notice.hidden = !error;
    notice.textContent = error ? 'The file cannot be shown right now, so this is the last version that worked. ' + error : '';
    if (version && ended && version !== document.body.dataset.version) {
      notice.hidden = false;
      notice.textContent = 'The file changed after you approved it. Your approval is for the text on this page. Reload to look at the new text.';
    }
    if (version && !ended) queue(() => {}).then(() => { if (version !== document.body.dataset.version) return refresh(true); }).catch(problem => { result.textContent = problem.message; });
  };

  async function send(body) {
    if (busy) return false;
    busy = true;
    result.textContent = 'Saving…';
    try {
      await last;
      if (unsaved.size) throw new Error('Some answers are not saved yet. Check the notes next to them.');
      const { warning } = await post(body);
      if (body.action !== 'done' && body.action !== 'approve') {
        result.textContent = 'Saved.';
        busy = false;
        return true;
      }
      if (body.action === 'approve') {
        if (find('overall').value === body.message) find('overall').value = '';
        endReview();
        if (warning) result.textContent += ' ' + warning;
      } else {
        busy = false;
        result.textContent = 'Review sent.' + (warning ? ' ' + warning : '');
        if (find('overall').value === body.message) find('overall').value = '';
        await refresh();
        await listVersions().catch(() => {});
      }
      return true;
    } catch (error) {
      result.textContent = error.status === 409 ? 'The document changed just before you sent this. Nothing was sent. Look at what is new, then send it again.' : error.message;
      busy = false;
      if (error.status === 409) await refresh();
    }
    return false;
  }

  function showAnswerConflict(control) {
    const status = statusOf(control);
    const theirs = control.defaultValue;
    const choose = (label, value) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: label });
      button.onclick = () => {
        bases.delete(control);
        unsaved.delete(idOf(control));
        control.value = value;
        status.textContent = '';
        savers.get(control)();
      };
      return button;
    };
    unsaved.add(idOf(control));
    const columns = Object.assign(document.createElement('div'), { className: 'muse-conflict' });
    for (const [title, value] of [['Yours', control.value], ['Theirs', theirs || '(empty)']]) {
      const side = document.createElement('div');
      side.append(Object.assign(document.createElement('h3'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: value }));
      columns.append(side);
    }
    status.replaceChildren('Someone else changed this answer. Yours is not saved.', columns, choose('Keep mine', control.value), ' ', choose('Take theirs', theirs));
  }

  function enhance(block) {
    block.querySelectorAll('[data-answer], [data-why], [data-check]').forEach(control => {
      const id = idOf(control);
      const text = control.tagName === 'TEXTAREA';
      const save = async () => {
        if (swapping || ended || (text && control.value === control.defaultValue && !unsaved.has(id))) return;
        const { value } = control;
        const say = text => { const status = statusOf(control); if (status) status.textContent = text; };
        const base = bases.get(control);
        if (text && base !== undefined && base !== control.defaultValue && value !== control.defaultValue) return showAnswerConflict(control);
        const asked = askedOf(control);
        if (asked !== control.dataset.asked) {
          // What they answered is not what stands there now. Saving it needs a second look.
          askedFor.delete(control);
          unsaved.add(id);
          if (!text) control.checked = control.defaultChecked;
          return say('Not saved. The wording changed while you answered. ' + (text ? 'Check your answer, then leave the field again to save it.' : 'Choose again.'));
        }
        const field = control.type === 'radio' ? control.closest('fieldset').querySelector('[data-why]') : null;
        const reason = field?.value;
        say('Saving…');
        unsaved.add(id);
        try {
          await post(control.dataset.check ? { action: 'check', targetId: id, asked, message: String(control.checked) } : { action: control.dataset.why ? 'why' : 'answer', targetId: id, asked, message: value });
          // The saved text is the baseline now, so a later change by someone else shows.
          if (text) control.defaultValue = value;
          unsaved.delete(id);
          say('Saved');
          if (control.type === 'radio') {
            // The reason was for the other answer, and the file has dropped it.
            field.defaultValue = '';
            if (field.value === reason) field.value = '';
          }
          if (!control.dataset.check) await updateDecisions().catch(() => {});
          bases.delete(control);
        } catch (error) {
          if (error.status === 409) {
            // Read what they wrote, then save again. If they changed this same field, that asks first.
            await refresh();
            const current = controls().find(other => keyOf(other) === keyOf(control));
            return current ? savers.get(current)() : undefined;
          }
          say('Not saved. ' + error.message);
        }
      };
      // Text put back after an update is not an edit to the browser, so it needs the blur.
      savers.set(control, save);
      control.addEventListener(text ? 'blur' : 'change', save);
    });
    block.querySelectorAll('[data-muse-nodes]').forEach(root => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Comment' });
      button.dataset.commentDiagram = '';
      button.onclick = () => commentOnDiagram(root);
      root.querySelector('.muse-diagram-tools').append(button);
    });
    block.querySelectorAll('[data-review-summary]').forEach(thread => {
      const id = thread.dataset.reviewSummary;
      const actions = document.createElement('div');
      actions.className = 'muse-review-actions';
      const field = document.createElement('textarea');
      field.setAttribute('aria-label', 'Reply to comment ' + thread.querySelector('.muse-review-summary-number').textContent + ', or a note when you resolve it');
      field.dataset.replyTo = id;
      actions.append(field);
      const add = (name, label, body) => {
        const button = document.createElement('button');
        button.className = 'btn';
        button.dataset[name] = '';
        button.textContent = label;
        button.onclick = async () => {
          const sent = body();
          if (!await send(sent)) return;
          // What was typed while it was saved is not sent yet. The field may be a new one by now.
          const current = controls().find(other => other.dataset.replyTo === id) ?? field;
          if (name !== 'block' && current.value === sent.message) current.value = '';
          await refresh();
        };
        actions.append(button, ' ');
      };
      add('reply', 'Reply', () => ({ action: 'reply', targetId: id, message: field.value }));
      if (thread.dataset.blocks) {
        const blocks = thread.dataset.blocks === 'true';
        add('resolve', 'Resolve', () => ({ action: 'resolve', targetId: id, message: field.value }));
        add('block', blocks ? "Doesn't block" : 'Blocks approval', () => ({ action: 'block', targetId: id, message: '', blocks: !blocks }));
      }
      thread.querySelector('div')?.append(actions);
    });
  }
  [...article.children].forEach(enhance);
  showReadiness(JSON.parse(document.body.dataset.readiness));

  // A passage is one block of text, described so the server can find it in the source.
  const LEAF = 'p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, caption, figcaption, legend, label';
  // Keep both in step with anchoring.ts.
  const NOT_TEXT = '.muse-table-tools, .muse-review-spot, .muse-review-badge, .muse-review-thread, .muse-review-summary, .muse-review-actions, button:not(.muse-source__open), textarea, script, style';
  const tidy = text => text.replace(/\\s+/g, ' ');
  function textNodes(leaf) {
    const walker = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement.closest(leaf.matches(LEAF) ? LEAF : LINE) === leaf && !node.parentElement.closest(NOT_TEXT)) nodes.push(node);
    }
    return nodes;
  }
  const leafText = leaf => tidy(textNodes(leaf).map(node => node.data).join('')).trim();
  const everyLeaf = () => [...article.querySelectorAll(LEAF)].filter(leaf => !leaf.closest(NOT_TEXT) && leafText(leaf));
  const leaves = () => everyLeaf().filter(leaf => leaf.getClientRects().length);
  const LINE = '.doc-code__line';
  /** What the arrow keys stop at: lines of text and lines of code, in page order. */
  const stops = () => {
    const text = new Set(leaves());
    return [...article.querySelectorAll(LEAF + ', ' + LINE)].filter(node => text.has(node) || (node.matches(LINE) && node.getClientRects().length));
  };
  function linesOf(range) {
    const figure = (range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer).closest('.doc-code');
    if (!figure) return null;
    const all = [...figure.querySelectorAll(LINE)];
    const inside = all.filter(line => {
      const own = document.createRange();
      own.selectNodeContents(line);
      return range.compareBoundaryPoints(Range.START_TO_END, own) > 0 && range.compareBoundaryPoints(Range.END_TO_START, own) < 0;
    });
    if (!inside.length) return null;
    const lines = { block: figure.dataset.blockId, from: all.indexOf(inside[0]), to: all.indexOf(inside.at(-1)) };
    return { quote: inside.map(line => textNodes(line).map(node => node.data).join('').replace(/\\n$/, '')).join('\\n'), range, lines, around: codeText(lines) };
  }
  ${versionScript}
  ${navigationScript}

  function passageOf(range) {
    const code = linesOf(range);
    if (code) return code;
    const first = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
    const all = leaves().filter(leaf => range.intersectsNode(leaf) && textNodes(leaf).some(node => range.intersectsNode(node)));
    const leaf = all.find(candidate => candidate === first.closest(LEAF)) ?? all[0];
    if (!leaf) return null;
    let before = '';
    let inside = '';
    for (const node of textNodes(leaf)) {
      const from = node === range.startContainer ? range.startOffset : range.comparePoint(node, 0) < 0 ? node.length : 0;
      const to = node === range.endContainer ? range.endOffset : range.comparePoint(node, node.length) > 0 ? (range.comparePoint(node, 0) > 0 ? 0 : range.intersectsNode(node) ? node.length : 0) : node.length;
      if (!inside) before += node.data.slice(0, from);
      if (to > from) inside += node.data.slice(from, to);
    }
    const quote = tidy(inside).trim();
    if (!quote) return null;
    if (/^\\s/.test(inside)) before += ' ';
    const start = tidy(before + 'x').trimStart().length - 1;
    const block = leafText(leaf);
    const nth = everyLeaf().filter(other => leafText(other) === block).indexOf(leaf);
    return { quote, range, place: { block, nth, start, end: start + quote.length }, around: around(block, nth) };
  }
  /** How often the text is on the page, and what stands next to this one when it is there more than once. */
  function around(block, nth) {
    const all = everyLeaf();
    const same = all.filter(leaf => leafText(leaf) === block);
    const at = all.indexOf(same[nth]);
    return same.length < 2 ? String(same.length) : JSON.stringify([same.length, ...[at - 1, at + 1].map(i => all[i] ? leafText(all[i]) : '')]);
  }
  /** A listing as a whole. Lines can repeat, so only an unchanged one keeps its line numbers. */
  const codeText = ({ block }) => {
    const figure = [...article.querySelectorAll('.doc-code')].find(node => node.dataset.blockId === block);
    return figure ? [...figure.querySelectorAll(LINE)].map(line => textNodes(line).map(node => node.data).join('').replace(/\\n$/, '')).join('\\n') : null;
  };
  const passageMoved = () => Boolean(passage) && (passage.place ? around(passage.place.block, passage.place.nth) !== passage.around : passage.lines ? codeText(passage.lines) !== passage.around : false);

  let passage = null;
  let suggesting = false;
  let leaving = false;
  const unsent = () => {
    const text = inPopover('passage-message').value.trim();
    return Boolean(passage && text && !(suggesting && text === passage.quote));
  };
  /** Every field with text that the file or the chat does not have. */
  const unsentFields = () => [
    ...(unsent() ? [inPopover('passage-message')] : []),
    ...[message, find('overall'), inChat('text')].filter(field => field.value.trim()),
    ...controls().filter(control => control.tagName === 'TEXTAREA' && control.value !== control.defaultValue),
  ];
  function placePopover() {
    const box = passage.range?.getBoundingClientRect() ?? { left: 12, bottom: 80, top: 80 };
    const { width, height } = popover.getBoundingClientRect();
    const below = box.bottom + 10 + height <= innerHeight;
    popover.style.left = Math.max(12, Math.min(box.left, innerWidth - width - 12)) + 'px';
    popover.style.top = Math.max(12, below ? box.bottom + 10 : Math.min(box.top - height - 10, innerHeight - height - 12)) + 'px';
  }
  function suggest(on) {
    const field = inPopover('passage-message');
    const untouched = !unsent();
    suggesting = on;
    inPopover('passage-suggest').setAttribute('aria-pressed', String(on));
    inPopover('passage-label').textContent = on ? 'Replacement text' : 'Comment';
    inPopover('passage-comment').textContent = on ? 'Send suggestion' : 'Comment';
    if (untouched) field.value = on ? passage.quote : '';
  }
  function showPassage(next) {
    passage = next;
    inPopover('quote').textContent = next.quote;
    inPopover('quote').hidden = Boolean(next.nodes);
    inPopover('part-label').hidden = !next.nodes;
    inPopover('passage-suggest').hidden = Boolean(next.nodes || next.lines);
    inPopover('part').replaceChildren(...(next.nodes ?? []).map(({ id, label }) => new Option(id ? label : 'The whole diagram', id, false, id === next.part.node)));
    inPopover('unsent').hidden = true;
    inPopover('conflict').hidden = true;
    inPopover('passage-result').textContent = '';
    inPopover('passage-message').value = '';
    suggest(false);
    if (!popover.matches(':popover-open')) popover.showPopover();
    placePopover();
    if (next.range instanceof Range && CSS.highlights) CSS.highlights.set('muse-passage', new Highlight(next.range));
  }
  /** The block that shares most words with the one the comment was about. */
  function closestLeaf(text) {
    const words = new Set(text.toLowerCase().match(/[\\p{L}\\p{N}]+/gu));
    const score = leaf => {
      const other = new Set(leafText(leaf).toLowerCase().match(/[\\p{L}\\p{N}]+/gu));
      return [...words].filter(word => other.has(word)).length / Math.max(1, words.size, other.size);
    };
    const best = leaves().map(leaf => ({ leaf, score: score(leaf) })).sort((a, b) => b.score - a.score)[0];
    return best?.score >= 0.3 ? best.leaf : null;
  }
  function showPassageConflict() {
    const { place } = passage;
    if (!passageMoved()) return;
    // With several places that read the same, only the reader knows which one is meant.
    const several = !place || everyLeaf().some(leaf => leafText(leaf) === place.block);
    const leaf = several ? null : closestLeaf(place.block);
    inPopover('conflict').hidden = false;
    inPopover('conflict-before').textContent = place ? place.block : passage.quote;
    inPopover('conflict-now').textContent = leaf ? leafText(leaf) : several ? 'The page around this text changed. Copy your comment, close this, and select the text again.' : 'This text is gone.';
    inPopover('conflict-move').hidden = !leaf;
    inPopover('passage-result').textContent = '';
    inPopover('conflict-move').onclick = () => {
      const range = document.createRange();
      range.selectNodeContents(leaf);
      passage = passageOf(range);
      inPopover('quote').textContent = passage.quote;
      inPopover('conflict').hidden = true;
      if (CSS.highlights) CSS.highlights.set('muse-passage', new Highlight(range));
      placePopover();
      inPopover('passage-message').focus();
    };
    placePopover();
  }
  function closePassage() {
    if (popover.matches(':popover-open')) popover.hidePopover();
    passage = null;
    inPopover('passage-message').value = '';
    CSS.highlights?.delete('muse-passage');
    stopPicking();
  }
  /** Closes, unless that would lose text. */
  function askToClose() {
    if (!unsent()) return closePassage();
    inPopover('unsent').hidden = false;
    placePopover();
    inPopover('keep').focus();
  }
  function commentOnDiagram(root, node = '') {
    if (unsent() || ended) return;
    showPassage({ range: root, nodes: JSON.parse(root.dataset.museNodes), part: { block: root.closest('[data-block-id]').dataset.blockId, node } });
    inPopover('passage-message').focus({ preventScroll: true });
  }
  /** A click on a node in the picture. A drag moves the picture instead. */
  function nodeAt(root, x, y) {
    const picture = [...root.querySelectorAll('.muse-diagram-view img')].find(image => image.getClientRects().length)?.getBoundingClientRect();
    if (!picture) return;
    const left = (x - picture.left) / picture.width;
    const top = (y - picture.top) / picture.height;
    return JSON.parse(root.dataset.museNodes).find(({ box }) => box && left >= box[0] && left <= box[0] + box[2] && top >= box[1] && top <= box[1] + box[3]);
  }
  let pressed = [0, 0];
  article.addEventListener('click', event => {
    const root = event.target.closest('.muse-diagram-view')?.closest('[data-muse-nodes]');
    if (!root || Math.hypot(event.clientX - pressed[0], event.clientY - pressed[1]) > 4) return;
    const node = nodeAt(root, event.clientX, event.clientY);
    if (node) commentOnDiagram(root, node.id);
  });
  let pointerDown = false;
  let settle;
  const considerSelection = () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const selection = getSelection();
      if (ended || pointerDown || !selection.rangeCount || selection.isCollapsed || !article.contains(selection.anchorNode) || unsent()) return;
      const next = passageOf(selection.getRangeAt(0).cloneRange());
      if (next && JSON.stringify([next.place, next.lines]) !== JSON.stringify([passage?.place, passage?.lines])) showPassage(next);
    }, 200);
  };
  document.addEventListener('pointerdown', event => {
    pointerDown = true;
    pressed = [event.clientX, event.clientY];
    if (passage && !popover.contains(event.target)) askToClose();
  });
  document.addEventListener('pointerup', () => { pointerDown = false; considerSelection(); });
  document.addEventListener('pointercancel', () => { pointerDown = false; });
  document.addEventListener('selectionchange', considerSelection);
  addEventListener('resize', () => { if (passage) placePopover(); });
  addEventListener('beforeunload', event => {
    if (!leaving && (unsaved.size || unsentFields().length)) event.preventDefault();
  });

  // Choosing a passage with the keyboard: arrows move, Shift and arrows change the selection.
  let picked = null;
  function pick(leaf) {
    picked = leaf;
    getSelection().selectAllChildren(leaf);
    leaf.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function startPicking() {
    const all = stops();
    const start = all.find(leaf => leaf.getBoundingClientRect().bottom > 0) ?? all[0];
    if (!start) return;
    document.activeElement?.blur();
    hint.textContent = 'Up and Down choose a passage. Shift with Left or Right changes it. Enter writes a comment. Escape stops.';
    hint.hidden = false;
    pick(all.at(-1).getBoundingClientRect().bottom < 0 ? all.at(-1) : start);
  }
  function stopPicking() {
    if (!picked) return;
    picked = null;
    hint.hidden = true;
    find('pick').focus();
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && passage && popover.contains(document.activeElement)) { event.preventDefault(); return askToClose(); }
    if (event.target.closest?.('input, textarea, select, button, a, summary')) return;
    if (event.key === 'Enter' && passage) { event.preventDefault(); return inPopover('passage-message').focus(); }
    if (event.key === 'Escape' && (passage || picked)) { event.preventDefault(); return askToClose(); }
    if (picked && !event.shiftKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const all = stops();
      const next = all[all.indexOf(picked) + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) pick(next);
    }
  });
  find('pick').onclick = startPicking;
  inPopover('passage-suggest').onclick = () => { suggest(!suggesting); inPopover('passage-message').focus(); };
  inPopover('part').onchange = event => { passage.part.node = event.target.value; };
  inPopover('passage-close').onclick = askToClose;
  inPopover('keep').onclick = () => { inPopover('unsent').hidden = true; inPopover('passage-message').focus(); };
  inPopover('discard').onclick = closePassage;
  inPopover('passage-message').onkeydown = event => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); inPopover('passage-comment').click(); } };
  popover.querySelector('form').onsubmit = async event => {
    event.preventDefault();
    if (passageMoved()) return showPassageConflict();
    const field = inPopover('passage-message');
    field.readOnly = true;
    const sent = await send({ action: suggesting ? 'suggest' : 'comment', message: inPopover('passage-message').value, place: passage.place, part: passage.part, lines: passage.lines,
      intent: suggesting ? undefined : inPopover('intent').value, blocks: !inPopover('nonblocking').checked });
    field.readOnly = false;
    if (!sent) { inPopover('passage-result').textContent = result.textContent; showPassageConflict(); return; }
    inPopover('nonblocking').checked = false;
    inPopover('intent').value = 'issue';
    getSelection().removeAllRanges();
    closePassage();
    await refresh();
  };

  find('comment').onclick = async () => {
    const text = message.value;
    if (!await send({ action: 'comment', message: text, intent: find('intent').value, blocks: !find('nonblocking').checked })) return;
    if (message.value === text) message.value = '';
    await refresh();
  };
  for (const box of [panel, popover]) {
    box.querySelector('[data-intent]').onchange = event => { box.querySelector('[data-nonblocking]').checked = ['nitpick', 'praise'].includes(event.target.value); };
  }
  find('watch-command').textContent = document.body.dataset.watch;
  find('copy-feedback').onclick = async () => {
    const say = text => { find('copied').textContent = text; };
    try {
      const response = await fetch(location.pathname + '/prompt');
      if (!response.ok) throw new Error(await response.text());
      await navigator.clipboard.writeText(await response.text());
      say('Copied.');
    } catch (problem) {
      say('Not copied. ' + problem.message);
    }
  };
  find('done').onclick = () => send({ action: 'done', message: find('overall').value });
  approve.onclick = () => {
    // After an approval nothing more can be sent, so text that is not sent yet would be lost.
    if (unsentFields().some(field => field !== find('overall'))) return void (result.textContent = 'You have text that is not sent. Send it or clear it, then approve.');
    return send({ action: 'approve', message: find('overall').value });
  };
  restoreAfterReload();
})();`;
