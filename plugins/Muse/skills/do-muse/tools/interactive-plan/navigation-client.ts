/** Wide enough for the outline, the document and a margin for comments. */
const WIDE = "(min-width: 1200px)";

export const navigationPanel = `<div class="muse-comment-nav" data-comment-nav hidden>
<button type="button" class="btn" data-previous-comment aria-keyshortcuts="p">Previous comment</button> <button type="button" class="btn" data-next-comment aria-keyshortcuts="n">Next comment</button>
</div>`;

export const navigationStyles = `.muse-fold { margin-left: 12px; min-height: 32px; padding: 2px 10px; vertical-align: middle; font: 400 13px var(--font-sans); letter-spacing: 0; color: var(--ink); background: none; border: 1px solid var(--edge); border-radius: var(--r); cursor: pointer; }
.muse-folded { display: none !important; }
/* At the right, so it does not lie over the buttons of a comment. It rests above the review form. */
.muse-comment-nav { position: sticky; bottom: 8px; z-index: 8; display: flex; gap: 8px; width: max-content; max-width: 100%; margin: 24px 0 0 auto; padding: 8px; border: 1px solid var(--line); border-radius: var(--r); background: var(--page); }
html { scroll-padding-bottom: 88px; }
.muse-comment-nav[hidden] { display: none; }
.muse-review-summary-list > li:focus { outline: 2px solid var(--ink); outline-offset: 4px; }
.muse-thread-fold { min-height: 32px !important; padding: 2px 10px; }
.muse-review-summary-list > li.is-short .muse-review-note, .muse-review-summary-list > li.is-short .muse-review-actions, .muse-review-summary-list > li.is-short .muse-review-warning { display: none; }
@media ${WIDE} {
  .has-margin .muse-page__doc > article { position: relative; }
  .has-margin .muse-review-summary-list > li.in-margin { position: absolute; left: calc(100% + 32px); width: 280px; box-sizing: border-box; padding: 0 0 0 12px; border-top: 0; border-left: 2px solid var(--ink); background: var(--page); font-size: 14px; }
  .has-margin .muse-comment-nav { margin-right: 320px; }
  .muse-review-summary .is-moved-out { display: none; }
}`;

/** Runs inside the review script. */
export const navigationScript = `
  const wide = matchMedia('${WIDE}');
  const commentNav = document.querySelector('[data-comment-nav]');
  const folded = new Set();
  const opened = new Set();
  const markOf = thread => {
    const link = thread.querySelector('.muse-review-quote[href]');
    return link && document.getElementById(link.getAttribute('href').slice(1));
  };
  const threads = () => [...article.querySelectorAll('[data-review-summary]')];
  const follow = heading => {
    const nodes = [];
    for (let node = heading.nextElementSibling; node && node.tagName !== 'H2' && !node.matches('.muse-review-summary, .muse-decisions'); node = node.nextElementSibling) nodes.push(node);
    return nodes;
  };
  function showFolds() {
    article.querySelectorAll('.muse-folded').forEach(node => node.classList.remove('muse-folded'));
    for (const { heading, key } of headingsWithKeys()) {
      let button = heading.querySelector('.muse-fold');
      if (!button) {
        button = Object.assign(document.createElement('button'), { type: 'button', className: 'muse-fold' });
        button.onclick = () => {
          const mine = headingsWithKeys().find(entry => entry.heading === heading).key;
          if (!folded.delete(mine)) folded.add(mine);
          arrange();
        };
        heading.append(button);
      }
      const isFolded = folded.has(key);
      button.textContent = isFolded ? 'Unfold' : 'Fold';
      button.setAttribute('aria-expanded', String(!isFolded));
      button.setAttribute('aria-label', button.textContent + ' ' + leafText(heading));
      if (isFolded) follow(heading).forEach(node => node.classList.add('muse-folded'));
    }
    for (const thread of threads()) {
      if (thread.dataset.blocks) continue;
      let button = thread.querySelector('.muse-thread-fold');
      if (!button) {
        button = Object.assign(document.createElement('button'), { type: 'button', className: 'btn muse-thread-fold' });
        button.onclick = () => {
          const id = thread.dataset.reviewSummary;
          if (!opened.delete(id)) opened.add(id);
          arrange();
        };
        thread.querySelector('.muse-review-meaning')?.append(' ', button);
      }
      const isOpen = opened.has(thread.dataset.reviewSummary);
      thread.classList.toggle('is-short', !isOpen);
      button.textContent = isOpen ? 'Show less' : 'Show';
      button.setAttribute('aria-expanded', String(isOpen));
    }
  }
  /** Puts each comment next to its text. Those that would overlap move down. */
  function placeInMargin() {
    const all = threads();
    const beside = wide.matches ? all.map(thread => ({ thread, mark: markOf(thread) })).filter(({ mark }) => mark?.getClientRects().length) : [];
    document.documentElement.classList.toggle('has-margin', beside.length > 0);
    all.forEach(thread => { thread.classList.remove('in-margin'); thread.style.top = ''; });
    article.style.minHeight = '';
    beside.forEach(({ thread }) => thread.classList.add('in-margin'));
    for (const list of article.querySelectorAll('.muse-review-summary-list')) {
      const empty = list.children.length > 0 && [...list.children].every(thread => thread.classList.contains('in-margin'));
      const heading = list.previousElementSibling?.tagName === 'H3' ? list.previousElementSibling : null;
      heading?.classList.toggle('is-moved-out', empty);
    }
    const start = article.getBoundingClientRect().top;
    let free = 0;
    for (const { thread, top } of beside.map(entry => ({ ...entry, top: entry.mark.getBoundingClientRect().top - start })).sort((a, b) => a.top - b.top)) {
      const at = Math.max(top, free);
      thread.style.top = at + 'px';
      free = at + thread.offsetHeight + 16;
    }
    if (free > article.offsetHeight) article.style.minHeight = free + 'px';
  }
  function arrange() {
    showFolds();
    placeInMargin();
    commentNav.hidden = !threads().some(thread => thread.dataset.blocks);
    showCurrent();
  }
  /** Opens the folded section an element is in. */
  function reveal(target) {
    let block = target;
    while (block?.parentElement && block.parentElement !== article) block = block.parentElement;
    if (!block?.classList.contains('muse-folded')) return;
    const own = headingsWithKeys().filter(({ heading }) => follow(heading).includes(block));
    own.forEach(({ key }) => folded.delete(key));
    arrange();
  }
  const openThreads = () => threads().filter(thread => thread.dataset.blocks).map(thread => ({ thread, mark: markOf(thread) }))
    .sort((a, b) => !a.mark - !b.mark || (a.mark && b.mark ? (a.mark.compareDocumentPosition(b.mark) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : 0));
  let currentThread = '';
  function goToComment(step) {
    const all = openThreads();
    if (!all.length) return;
    const at = all.findIndex(({ thread }) => thread.dataset.reviewSummary === currentThread);
    const { thread, mark } = all[at < 0 ? (step > 0 ? 0 : all.length - 1) : (at + step + all.length) % all.length];
    currentThread = thread.dataset.reviewSummary;
    if (mark) reveal(mark);
    thread.tabIndex = -1;
    (thread.classList.contains('in-margin') ? mark : thread).scrollIntoView({ block: 'center', behavior: 'instant' });
    thread.focus({ preventScroll: true });
  }
  commentNav.querySelector('[data-next-comment]').onclick = () => goToComment(1);
  commentNav.querySelector('[data-previous-comment]').onclick = () => goToComment(-1);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || !article.isConnected) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.muse-passage:popover-open, .muse-chat:popover-open')) return;
    const step = { n: 1, p: -1 }[event.key];
    if (step) { event.preventDefault(); goToComment(step); }
  });
  // A link into a folded section has to open it before the browser can go there.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && document.getElementById(decodeURIComponent(link.getAttribute('href').slice(1)));
    if (target && article.contains(target)) reveal(target);
  });
  const outlineLinks = () => [...document.querySelectorAll('[data-outline] a')];
  function showCurrent() {
    const links = outlineLinks();
    if (!links.length) return;
    // Just below where a link to a section puts its heading (scroll-padding in the Poncho styles is 96px).
    const line = 110;
    const passed = links.filter(link => document.getElementById(decodeURIComponent(link.hash.slice(1)))?.getBoundingClientRect().top <= line);
    const current = passed.at(-1);
    links.forEach(link => link === current ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current'));
    document.querySelector('[data-outline] summary').textContent = wide.matches || !current ? 'Contents' : 'Contents: ' + current.textContent;
  }
  const outlineBox = document.querySelector('[data-outline] details');
  function fitOutline() { if (outlineBox) outlineBox.open = wide.matches; }
  outlineBox?.addEventListener('click', event => { if (event.target.closest('a') && !wide.matches) outlineBox.open = false; });
  wide.addEventListener('change', () => { fitOutline(); arrange(); });
  addEventListener('scroll', showCurrent, { passive: true });
  document.addEventListener('muse:updated', arrange);
  // Fonts, pictures and open details change the height of the page.
  let placed = 0;
  new ResizeObserver(() => { cancelAnimationFrame(placed); placed = requestAnimationFrame(placeInMargin); }).observe(document.querySelector('.muse-page__doc'));
  fitOutline();
  arrange();`;
