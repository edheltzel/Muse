export const feedbackPanel = `<section class="doc muse-feedback" aria-label="Review document">
<h2>Review</h2>
<p>Select a passage to comment or suggest a replacement. Without a selection, comments apply to the document.</p>
<blockquote data-selection></blockquote>
<label>Comment or replacement<textarea rows="3" data-message></textarea></label>
<button class="btn" data-comment>Comment</button> <button class="btn" data-suggest>Suggest replacement</button> <button class="btn" data-clear>Clear selection</button>
<label>Overall feedback (optional)<textarea rows="3" data-overall></textarea></label>
<button class="btn" data-done>Done Reviewing</button>
<p role="status" data-result></p>
</section>`;

export const feedbackStyles = `.muse-feedback { margin-block: 2rem; border-top: 1px solid var(--edge); }
.muse-feedback label { display: block; margin-block: 1rem; }
.muse-feedback textarea { display: block; box-sizing: border-box; width: 100%; font: inherit; color: var(--ink); background: var(--panel); border: 1px solid var(--edge); padding: .6rem; }
.muse-feedback button { margin-bottom: .5rem; min-height: 44px; }
.muse-feedback blockquote:empty { display: none; }`;

export const feedbackScript = `(() => {
  const panel = document.querySelector('.muse-page > .muse-feedback');
  const article = document.querySelector('.muse-page__doc > article');
  const selected = panel.querySelector('[data-selection]');
  const result = panel.querySelector('[data-result]');
  const message = panel.querySelector('[data-message]');
  let busy = false;
  let last = Promise.resolve();
  const unsaved = new Set();
  function post(body) {
    const run = last.then(async () => {
      const response = await fetch(location.pathname, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, version: document.body.dataset.version })
      });
      if (!response.ok) throw new Error(await response.text());
      document.body.dataset.version = (await response.json()).fileVersion;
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
  async function send(action, targetId, field = message) {
    if (busy) return;
    busy = true;
    result.textContent = 'Saving…';
    try {
      await last;
      if (unsaved.size) throw new Error('Some answers are not saved yet. Check the notes next to them.');
      await post({ action, targetId, message: field.value, selection: selected.textContent });
      if (action !== 'done') return location.reload();
      result.textContent = 'Review sent. You can close this page.';
      document.querySelectorAll('.muse-page__doc :is(button, textarea, input), .muse-feedback :is(button, textarea)').forEach(control => control.disabled = true);
    } catch (error) {
      result.textContent = error.message;
      busy = false;
    }
  }
  panel.querySelector('[data-clear]').onclick = () => { selected.textContent = ''; getSelection().removeAllRanges(); };
  panel.querySelector('[data-comment]').onclick = () => send('comment');
  panel.querySelector('[data-suggest]').onclick = () => send('suggest');
  panel.querySelector('[data-done]').onclick = () => send('done', undefined, panel.querySelector('[data-overall]'));
  article.querySelectorAll('[data-review-summary]').forEach(thread => {
    const id = thread.dataset.reviewSummary;
    const actions = document.createElement('div');
    const field = document.createElement('textarea');
    field.setAttribute('aria-label', 'Reply to ' + id);
    actions.append(field);
    for (const action of ['reply', 'resolve']) {
      const button = document.createElement('button');
      button.className = 'btn';
      button.dataset[action] = '';
      button.textContent = action === 'reply' ? 'Reply' : 'Resolve';
      button.onclick = () => send(action, id, field);
      actions.append(button);
    }
    thread.querySelector('div')?.append(actions);
  });
})();`;
