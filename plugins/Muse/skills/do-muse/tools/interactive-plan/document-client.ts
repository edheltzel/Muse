import { INTENTS } from "./review-data";
import { INTENT_LABELS } from "./review-render";

export const feedbackPanel = `<section class="doc muse-feedback" id="muse-review-panel" aria-label="Review document">
<h2>Review</h2>
<p>Select a passage to comment or suggest a replacement. Without a selection, comments apply to the document.</p>
<blockquote data-selection></blockquote>
<label>Comment or replacement<textarea rows="3" data-message></textarea></label>
<div class="muse-feedback__meta">
<label>Kind of comment<select data-intent>${INTENTS.map((intent) => `<option value="${intent}">${INTENT_LABELS[intent]}</option>`).join("")}</select></label>
<label class="muse-part__choice"><input type="checkbox" data-nonblocking autocomplete="off"><span>Doesn't block approval</span></label>
</div>
<button class="btn" data-comment>Comment</button> <button class="btn" data-suggest>Suggest replacement</button> <button class="btn" data-clear>Clear selection</button>
<label>Overall feedback (optional)<textarea rows="3" data-overall></textarea></label>
<div data-ready-state aria-live="polite"><p data-ready-text></p><ul data-blockers></ul></div>
<button class="btn-primary" data-approve disabled>Approve</button> <button class="btn" data-done>Done Reviewing</button>
<p class="muse-part__note">Done Reviewing sends your feedback without approving.</p>
<p role="status" data-result></p>
</section>`;

export const feedbackStyles = `.muse-feedback { margin-block: 2rem; border-top: 1px solid var(--edge); }
.muse-feedback label:not(.muse-part__choice) { display: block; margin-block: 1rem; }
.muse-feedback textarea, .muse-feedback select, .muse-review-actions textarea { display: block; box-sizing: border-box; width: 100%; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); border-radius: var(--r); padding: .6rem; }
.muse-feedback select { width: auto; min-height: 44px; }
.muse-feedback__meta { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0 24px; margin-bottom: 1rem; }
.muse-feedback__meta label { margin-block: 0 !important; }
.muse-feedback button, .muse-review-actions button { margin-block: .5rem; min-height: 44px; }
.muse-live-notice { position: sticky; top: 0; z-index: 10; margin: 0 0 16px; padding: 12px 16px; border: 1px solid var(--stop); border-radius: var(--r); background: var(--panel); color: var(--ink); overflow-wrap: anywhere; }
.muse-live-notice[hidden] { display: none; }
.muse-feedback blockquote:empty, .muse-feedback ul:empty { display: none; }`;

export const feedbackScript = `(() => {
  const panel = document.querySelector('.muse-page > .muse-feedback');
  const article = document.querySelector('.muse-page__doc > article');
  const find = name => panel.querySelector('[data-' + name + ']');
  const selected = find('selection');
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
  const post = body => queue(async () => {
    const response = await fetch(location.pathname, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, version: document.body.dataset.version })
    });
    if (!response.ok) throw new Error(await response.text());
    const saved = await response.json();
    document.body.dataset.version = saved.fileVersion;
    showReadiness(saved.readiness);
  });

  const controls = () => [...article.querySelectorAll('[data-answer], [data-check], [data-reply-to]')];
  const keyOf = control => control.dataset.replyTo ? 'reply:' + control.dataset.replyTo
    : (control.dataset.answer ? 'answer:' : 'check:') + (control.dataset.answer || control.dataset.check) + ':' + (control.type === 'radio' ? control.value : '');
  const statusOf = control => article.querySelector('[data-saved="' + (control.dataset.answer || control.dataset.check) + '"]');
  /** Text and choices the file does not have yet, and where the reader is typing. */
  function takeDrafts() {
    const active = document.activeElement;
    return controls().flatMap(control => {
      const text = control.tagName === 'TEXTAREA';
      const pending = unsaved.has(control.dataset.answer || control.dataset.check);
      const focused = control === active;
      const edited = text && control.value !== control.defaultValue;
      if (!focused && !pending && !edited) return [];
      return [{ key: keyOf(control), text, edited, value: control.value, checked: control.checked, pending, status: pending ? statusOf(control).textContent : '',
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
      if (draft.edited) control.value = draft.value;
      else if (draft.pending) control.checked = draft.checked;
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
      drafts: takeDrafts(), anchors: anchors().map(({ node, ...rest }) => rest),
      panel: { message: message.value, overall: find('overall').value, intent: find('intent').value, nonblocking: find('nonblocking').checked, selection: selected.textContent }
    }));
    location.reload();
  }
  function restoreAfterReload() {
    const saved = sessionStorage.getItem(stateKey);
    if (!saved) return;
    sessionStorage.removeItem(stateKey);
    const { drafts, anchors: seen, panel: fields } = JSON.parse(saved);
    message.value = fields.message;
    find('overall').value = fields.overall;
    find('intent').value = fields.intent;
    find('nonblocking').checked = fields.nonblocking;
    selected.textContent = fields.selection;
    putDrafts(drafts);
    putAnchor(seen);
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
    document.dispatchEvent(new Event('muse:updated'));
    putAnchor(seen);
  }
  const refresh = (news = false) => queue(async () => {
    const response = await fetch(location.pathname);
    if (!response.ok) throw new Error(await response.text());
    const next = new DOMParser().parseFromString(await response.text(), 'text/html');
    // News of a save made here can arrive after the next save. Then nothing is new.
    if (news && next.body.dataset.version === document.body.dataset.version) return;
    if (assetsOf(next) !== assets || article.querySelector('[data-muse-explorer]')) return reloadInPlace();
    swapBlocks(next.querySelector('.muse-page__doc > article'));
    document.body.dataset.version = next.body.dataset.version;
    showReadiness(JSON.parse(next.body.dataset.readiness));
  });
  const updates = new EventSource(location.pathname + '/events');
  updates.onmessage = event => {
    const { version, error } = JSON.parse(event.data);
    notice.hidden = !error;
    notice.textContent = error ? 'The file cannot be shown right now, so this is the last version that worked. ' + error : '';
    if (version && !ended) queue(() => {}).then(() => { if (version !== document.body.dataset.version) return refresh(true); }).catch(problem => { result.textContent = problem.message; });
  };

  async function send(body) {
    if (busy) return false;
    busy = true;
    result.textContent = 'Saving…';
    try {
      await last;
      if (unsaved.size) throw new Error('Some answers are not saved yet. Check the notes next to them.');
      await post(body);
      if (body.action !== 'done' && body.action !== 'approve') {
        result.textContent = 'Saved.';
        busy = false;
        return true;
      }
      ended = true;
      updates.close();
      result.textContent = (body.action === 'approve' ? 'Approved.' : 'Review sent.') + ' You can close this page.';
      document.querySelectorAll('.muse-page__doc :is(button, textarea, input), .muse-feedback :is(button, textarea, input, select)').forEach(control => control.disabled = true);
    } catch (error) {
      result.textContent = error.message;
      busy = false;
    }
    return false;
  }

  function enhance(block) {
    block.querySelectorAll('[data-answer], [data-check]').forEach(control => {
      const id = control.dataset.answer || control.dataset.check;
      const text = control.tagName === 'TEXTAREA';
      const save = async () => {
        if (swapping || ended || (text && control.value === control.defaultValue && !unsaved.has(id))) return;
        const { value } = control;
        const say = text => { const status = statusOf(control); if (status) status.textContent = text; };
        say('Saving…');
        unsaved.add(id);
        try {
          await post(control.dataset.check ? { action: 'check', targetId: id, message: String(control.checked) } : { action: 'answer', targetId: id, message: value });
          // The saved text is the baseline now, so a later change by someone else shows.
          if (text) control.defaultValue = value;
          unsaved.delete(id);
          say('Saved');
        } catch (error) {
          say('Not saved. ' + error.message);
        }
      };
      // Text put back after an update is not an edit to the browser, so it needs the blur.
      control.addEventListener(text ? 'blur' : 'change', save);
    });
    block.querySelectorAll('[data-review-summary]').forEach(thread => {
      const id = thread.dataset.reviewSummary;
      const actions = document.createElement('div');
      actions.className = 'muse-review-actions';
      const field = document.createElement('textarea');
      field.setAttribute('aria-label', 'Reply to ' + id);
      field.dataset.replyTo = id;
      actions.append(field);
      const add = (name, label, body) => {
        const button = document.createElement('button');
        button.className = 'btn';
        button.dataset[name] = '';
        button.textContent = label;
        button.onclick = async () => {
          if (!await send(body())) return;
          if (name === 'reply') field.value = '';
          await refresh();
        };
        actions.append(button, ' ');
      };
      add('reply', 'Reply', () => ({ action: 'reply', targetId: id, message: field.value }));
      if (thread.dataset.blocks) {
        const blocks = thread.dataset.blocks === 'true';
        add('resolve', 'Resolve', () => ({ action: 'resolve', targetId: id, message: '' }));
        add('block', blocks ? "Doesn't block" : 'Blocks approval', () => ({ action: 'block', targetId: id, message: '', blocks: !blocks }));
      }
      thread.querySelector('div')?.append(actions);
    });
  }
  [...article.children].forEach(enhance);
  showReadiness(JSON.parse(document.body.dataset.readiness));

  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s && !s.isCollapsed && article.contains(s.anchorNode) && article.contains(s.focusNode)) selected.textContent = s.toString();
  });
  const clearSelection = () => { selected.textContent = ''; getSelection().removeAllRanges(); };
  const comment = action => async () => {
    if (!await send({ action, message: message.value, selection: selected.textContent, intent: action === 'comment' ? find('intent').value : undefined, blocks: !find('nonblocking').checked })) return;
    message.value = '';
    clearSelection();
    await refresh();
  };
  find('clear').onclick = clearSelection;
  find('comment').onclick = comment('comment');
  find('suggest').onclick = comment('suggest');
  find('intent').onchange = event => { find('nonblocking').checked = event.target.value === 'nitpick' || event.target.value === 'praise'; };
  find('done').onclick = () => send({ action: 'done', message: find('overall').value });
  approve.onclick = () => send({ action: 'approve', message: find('overall').value });
  restoreAfterReload();
})();`;
