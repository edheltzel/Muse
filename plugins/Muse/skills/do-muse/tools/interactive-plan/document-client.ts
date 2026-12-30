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
.muse-feedback blockquote:empty, .muse-feedback ul:empty { display: none; }`;

export const feedbackScript = `(() => {
  const panel = document.querySelector('.muse-page > .muse-feedback');
  const article = document.querySelector('.muse-page__doc > article');
  const find = name => panel.querySelector('[data-' + name + ']');
  const selected = find('selection');
  const result = find('result');
  const message = find('message');
  const approve = find('approve');
  let busy = false;
  let last = Promise.resolve();
  const unsaved = new Set();
  function showReadiness({ blockers, notes }) {
    approve.disabled = blockers.length > 0;
    approve.textContent = notes ? 'Approve with notes' : 'Approve';
    find('ready-text').textContent = blockers.length ? 'Before you can approve:'
      : notes ? 'Ready to approve. Open notes that do not block: ' + notes + '.' : 'Ready to approve.';
    find('blockers').replaceChildren(...blockers.map(text => Object.assign(document.createElement('li'), { textContent: text })));
  }
  showReadiness(JSON.parse(document.body.dataset.readiness));
  function post(body) {
    const run = last.then(async () => {
      const response = await fetch(location.pathname, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, version: document.body.dataset.version })
      });
      if (!response.ok) throw new Error(await response.text());
      const saved = await response.json();
      document.body.dataset.version = saved.fileVersion;
      showReadiness(saved.readiness);
    });
    last = run.catch(() => {});
    return run;
  }
  article.querySelectorAll('[data-answer], [data-check]').forEach(control => {
    control.addEventListener('change', async () => {
      const id = control.dataset.answer || control.dataset.check;
      const status = article.querySelector('[data-saved="' + id + '"]');
      status.textContent = 'Saving…';
      unsaved.add(id);
      try {
        await post(control.dataset.check ? { action: 'check', targetId: id, message: String(control.checked) } : { action: 'answer', targetId: id, message: control.value });
        unsaved.delete(id);
        status.textContent = 'Saved';
      } catch (error) {
        status.textContent = 'Not saved. ' + error.message;
      }
    });
  });
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (s && !s.isCollapsed && article.contains(s.anchorNode) && article.contains(s.focusNode)) selected.textContent = s.toString();
  });
  async function send(body) {
    if (busy) return;
    busy = true;
    result.textContent = 'Saving…';
    try {
      await last;
      if (unsaved.size) throw new Error('Some answers are not saved yet. Check the notes next to them.');
      await post(body);
      if (body.action !== 'done' && body.action !== 'approve') return location.reload();
      result.textContent = (body.action === 'approve' ? 'Approved.' : 'Review sent.') + ' You can close this page.';
      document.querySelectorAll('.muse-page__doc :is(button, textarea, input), .muse-feedback :is(button, textarea, input, select)').forEach(control => control.disabled = true);
    } catch (error) {
      result.textContent = error.message;
      busy = false;
    }
  }
  const comment = action => send({ action, message: message.value, selection: selected.textContent, intent: action === 'comment' ? find('intent').value : undefined, blocks: !find('nonblocking').checked });
  find('clear').onclick = () => { selected.textContent = ''; getSelection().removeAllRanges(); };
  find('comment').onclick = () => comment('comment');
  find('suggest').onclick = () => comment('suggest');
  find('intent').onchange = event => { find('nonblocking').checked = event.target.value === 'nitpick' || event.target.value === 'praise'; };
  find('done').onclick = () => send({ action: 'done', message: find('overall').value });
  approve.onclick = () => send({ action: 'approve', message: find('overall').value });
  article.querySelectorAll('[data-review-summary]').forEach(thread => {
    const id = thread.dataset.reviewSummary;
    const actions = document.createElement('div');
    actions.className = 'muse-review-actions';
    const field = document.createElement('textarea');
    field.setAttribute('aria-label', 'Reply to ' + id);
    actions.append(field);
    const add = (name, label, body) => {
      const button = document.createElement('button');
      button.className = 'btn';
      button.dataset[name] = '';
      button.textContent = label;
      button.onclick = () => send(body());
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
})();`;
