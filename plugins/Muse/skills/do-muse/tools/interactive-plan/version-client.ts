export const versionPanel = `<div class="muse-versions" data-versions hidden>
<h3>Versions</h3>
<label>Compare<select data-version-from></select></label> <label>with<select data-version-to></select></label>
<button type="button" class="btn" data-compare>Compare</button> <button type="button" class="btn" data-show-version>Show the first one</button>
<p role="status" data-compare-status></p>
<ol data-compare-result></ol>
</div>`;

export const versionStyles = `.muse-seen-count { margin: 0 0 16px; color: var(--muted); font-size: 14px; }
.muse-seen { margin-left: 12px; min-height: 32px; padding: 2px 10px; vertical-align: middle; font: 400 13px var(--font-sans); letter-spacing: 0; color: var(--ink); background: none; border: 1px solid var(--edge); border-radius: var(--r); cursor: pointer; }
.muse-seen[aria-pressed="true"] { background: var(--soft); }
.muse-versions { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--line); }
.muse-versions[hidden] { display: none; }
.muse-versions h3 { margin: 0 0 8px; }
.muse-versions label:not(.muse-part__choice) { display: inline-block; box-sizing: border-box; max-width: 100%; margin: 0 0 8px; padding-right: 12px; }
.muse-versions select { width: 100%; }
.muse-versions ol { padding: 0; list-style: none; }
.muse-versions li { padding-block: 12px; border-top: 1px solid var(--line); }
.muse-versions li p { margin: 4px 0; }
.muse-versions li pre { margin: 8px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 15px; }
.muse-versions ins { background: var(--soft); text-decoration: underline 2px; }
.muse-versions del { color: var(--muted); }
.muse-old-version { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 0 0 16px; padding: 8px 16px; border: 1px solid var(--ink); border-radius: var(--r); background: var(--panel); }`;

/** Runs inside the review script. */
export const versionScript = `
  // Seen sections: kept in this browser, by what the section said when it was marked.
  const seenKey = 'muse-seen:' + document.body.dataset.document;
  const seenCount = Object.assign(document.createElement('p'), { className: 'muse-seen-count', hidden: true });
  document.querySelector('.muse-page__doc').before(seenCount);
  function readSeen() {
    try { return JSON.parse(localStorage.getItem(seenKey)) ?? {}; } catch { return {}; }
  }
  /** The text of a section without comments, so a new comment is not a change. */
  function sectionText(heading) {
    let text = '';
    for (let node = heading; node && (node === heading || node.tagName !== 'H2'); node = node.nextElementSibling) {
      if (node.matches(NOT_TEXT) || node.matches('.muse-decisions')) continue;
      const copy = node.cloneNode(true);
      copy.querySelectorAll(NOT_TEXT).forEach(part => part.remove());
      text += tidy(copy.textContent) + '|';
    }
    return text;
  }
  function headingsWithKeys() {
    const names = new Map();
    return [...article.querySelectorAll(':scope > h2')].map(heading => {
      const name = leafText(heading);
      const nth = names.get(name) ?? 0;
      names.set(name, nth + 1);
      return { heading, key: nth + ':' + name };
    });
  }
  function showSeen() {
    const all = headingsWithKeys();
    const seen = readSeen();
    let count = 0;
    for (const { heading, key } of all) {
      let button = heading.querySelector('.muse-seen');
      if (!button) {
        button = Object.assign(document.createElement('button'), { type: 'button', className: 'muse-seen' });
        button.onclick = () => {
          const now = readSeen();
          const mine = headingsWithKeys().find(entry => entry.heading === heading);
          if (now[mine.key] === sectionText(heading)) delete now[mine.key];
          else now[mine.key] = sectionText(heading);
          try { localStorage.setItem(seenKey, JSON.stringify(now)); } catch {}
          showSeen();
        };
        // Without this the button's text would be part of the heading's name.
        heading.setAttribute('aria-label', leafText(heading));
        heading.append(button);
      }
      const isSeen = seen[key] === sectionText(heading);
      if (isSeen) count += 1;
      button.setAttribute('aria-pressed', String(isSeen));
      button.textContent = isSeen ? 'Seen' : seen[key] === undefined ? 'Mark as seen' : 'Changed since you saw it';
      button.setAttribute('aria-label', button.textContent + ': ' + leafText(heading));
    }
    seenCount.hidden = !all.length;
    seenCount.textContent = count + ' of ' + all.length + ' seen';
  }
  document.addEventListener('muse:updated', showSeen);
  addEventListener('storage', event => { if (event.key === seenKey) showSeen(); });
  showSeen();

  const get = async (route, query = {}) => {
    const response = await fetch(location.pathname + route + '?' + new URLSearchParams(query));
    if (!response.ok) throw new Error(await response.text());
    return response;
  };
  const versionsBox = find('versions');
  async function listVersions() {
    const versions = await (await get('/versions')).json();
    versionsBox.hidden = !versions.length;
    if (!versions.length) return;
    const options = () => versions.map(({ number, savedAt, author, summary }) =>
      new Option(number + ': ' + summary + ', ' + author + ', ' + new Date(savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), number));
    const [from, to] = [find('version-from'), find('version-to')];
    const kept = [from.value, to.value];
    from.replaceChildren(...options());
    to.replaceChildren(...options(), new Option('The document now', 'now'));
    from.value = kept[0] || versions.at(-1).number;
    to.value = kept[1] || 'now';
  }
  const STATUS = { same: 'Unchanged', changed: 'Changed', added: 'Added', removed: 'Removed' };
  const KIND = { added: 'ins', removed: 'del' };
  find('compare').onclick = async () => {
    const status = find('compare-status');
    try {
      const sections = await (await get('/compare', { from: find('version-from').value, to: find('version-to').value })).json();
      const changed = sections.filter(section => section.status !== 'same' || section.moved);
      status.textContent = changed.length ? changed.length + ' of ' + sections.length + ' sections differ. Added text is underlined, removed text is struck through.' : 'The text is the same.';
      find('compare-result').replaceChildren(...changed.map(({ title, status, moved, changes }) => {
        const item = document.createElement('li');
        item.dataset.status = status;
        item.append(Object.assign(document.createElement('strong'), { textContent: title }),
          Object.assign(document.createElement('p'), { textContent: (moved ? (status === 'same' ? 'Moved' : STATUS[status] + ' and moved') : STATUS[status]) }));
        if (changes.length) {
          const text = document.createElement('pre');
          for (const { kind, text: part } of changes) {
            const node = document.createElement(KIND[kind] ?? 'span');
            // Long unchanged stretches only show where the change is.
            node.textContent = kind === 'same' && part.length > 240 ? part.slice(0, 100) + ' … ' + part.slice(-100) : part;
            text.append(node);
          }
          item.append(text);
        }
        return item;
      }));
    } catch (problem) {
      status.textContent = problem.message;
    }
  };
  find('show-version').onclick = async () => {
    const number = find('version-from').value;
    try {
      const old = new DOMParser().parseFromString(await (await get('/version', { number })).text(), 'text/html').querySelector('.muse-page__doc > article');
      const place = article.parentElement ?? document.querySelector('.muse-page__doc');
      const bar = Object.assign(document.createElement('div'), { className: 'muse-old-version' });
      const back = Object.assign(document.createElement('button'), { type: 'button', className: 'btn', textContent: 'Back to the document now' });
      back.onclick = () => {
        place.replaceChildren(article);
        bar.remove();
        panel.hidden = false;
        seenCount.hidden = false;
        find('show-version').focus();
      };
      bar.append(Object.assign(document.createElement('span'), { textContent: 'This is version ' + number + '. It is for reading only.' }), back);
      place.before(bar);
      place.replaceChildren(document.importNode(old, true));
      panel.hidden = true;
      seenCount.hidden = true;
      document.dispatchEvent(new Event('muse:updated'));
      scrollTo({ top: 0, behavior: 'instant' });
      back.focus();
    } catch (problem) {
      find('compare-status').textContent = problem.message;
    }
  };
  listVersions().catch(() => {});`;
