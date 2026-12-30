/** The one diagram viewer, for documents and slides. It works on a picture or on an SVG that is in the page. */
export const diagramTools: readonly (readonly [action: string, label: string])[] = [["out", "Zoom out"], ["in", "Zoom in"], ["fit", "Fit"], ["actual", "1:1"]];

export const diagramScript = `(() => {
const MIN = 0.1;
const MAX = 8;
const start = root => {
  if (root.dataset.ready) return;
  const tools = root.querySelector(':scope > .muse-diagram-tools');
  const view = root.querySelector(':scope > .muse-diagram-view');
  const expand = tools?.querySelector('[data-expand]');
  if (!expand || !view) return;
  root.dataset.ready = 'true';
  tools.hidden = false;
  const drawings = () => [...view.querySelectorAll(':scope > img, svg')].filter(node => !node.parentElement.closest('svg'));
  const sizeOf = node => node.tagName === 'IMG' ? [node.naturalWidth, node.naturalHeight] : [node.viewBox.baseVal?.width, node.viewBox.baseVal?.height];
  let scale = 1;
  let fitted = true;
  function apply() {
    for (const node of drawings()) {
      const [width] = sizeOf(node);
      if (!width) continue;
      node.style.maxWidth = 'none';
      node.style.height = 'auto';
      node.style.width = width * scale + 'px';
    }
  }
  function fit() {
    const node = drawings().find(drawing => drawing.getClientRects().length);
    const [width, height] = node ? sizeOf(node) : [];
    if (!width || !height || !view.clientWidth) return;
    // Where the box grows with the drawing, its limit counts. Elsewhere it has a height of its own.
    const limit = parseFloat(getComputedStyle(view).maxHeight) || view.clientHeight;
    // A tiny drawing is not blown up to fill the box.
    scale = Math.max(MIN, Math.min(view.clientWidth / width, limit / height, 1.75));
    fitted = true;
    apply();
    view.scrollTo(0, 0);
  }
  /** Zooms and keeps the point under the pointer, or the middle, where it is. */
  function zoom(next, x, y) {
    const node = drawings().find(drawing => drawing.getClientRects().length);
    if (!node) return;
    const box = view.getBoundingClientRect();
    const [px, py] = [x ?? box.left + box.width / 2, y ?? box.top + box.height / 2];
    const before = node.getBoundingClientRect();
    const [rx, ry] = [(px - before.left) / before.width, (py - before.top) / before.height];
    scale = Math.max(MIN, Math.min(MAX, next));
    fitted = false;
    apply();
    const after = node.getBoundingClientRect();
    view.scrollBy(after.left + rx * after.width - px, after.top + ry * after.height - py);
  }
  const ACTIONS = { out: () => zoom(scale / 1.25), in: () => zoom(scale * 1.25), fit, actual: () => zoom(1) };
  tools.querySelectorAll('[data-zoom]').forEach(button => button.onclick = () => ACTIONS[button.dataset.zoom]());
  const expanded = () => root.classList.contains('is-expanded');
  expand.onclick = () => {
    const open = root.classList.toggle('is-expanded');
    expand.setAttribute('aria-expanded', String(open));
    expand.textContent = open ? 'Collapse' : 'Expand';
    fit();
    expand.focus();
  };
  root.addEventListener('keydown', event => {
    if (event.target === view && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const action = { '+': 'in', '=': 'in', '-': 'out', '0': 'fit', '1': 'actual' }[event.key];
      if (action) { event.preventDefault(); return ACTIONS[action](); }
    }
    if (!expanded()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      expand.click();
      return;
    }
    if (event.key !== 'Tab') return;
    const stops = [...tools.querySelectorAll('button'), view];
    const at = stops.indexOf(document.activeElement);
    const next = event.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at === stops.length - 1 ? 0 : at + 1);
    event.preventDefault();
    stops[next].focus();
  });
  document.addEventListener('focusin', event => {
    if (expanded() && !root.contains(event.target) && !event.target.closest('[popover]')) expand.focus();
  });
  // A trackpad pinch arrives as a wheel with Ctrl. A plain wheel scrolls the page as always.
  view.addEventListener('wheel', event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    zoom(scale * Math.exp(-Math.max(-50, Math.min(50, event.deltaY)) / 100), event.clientX, event.clientY);
  }, { passive: false });
  view.addEventListener('dblclick', event => { event.preventDefault(); fit(); });
  let drag;
  const fingers = new Map();
  let pinch;
  const spread = () => { const [a, b] = [...fingers.values()]; return { size: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  view.onpointerdown = event => {
    if (event.pointerType === 'touch') {
      fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (fingers.size === 2) pinch = { size: spread().size, scale };
      return;
    }
    if (event.button) return;
    view.setPointerCapture(event.pointerId);
    drag = [event.clientX + view.scrollLeft, event.clientY + view.scrollTop];
  };
  view.onpointermove = event => {
    if (fingers.has(event.pointerId)) {
      fingers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pinch && fingers.size === 2) { const now = spread(); zoom(pinch.scale * now.size / pinch.size, now.x, now.y); }
      return;
    }
    if (drag && view.hasPointerCapture(event.pointerId)) view.scrollTo(drag[0] - event.clientX, drag[1] - event.clientY);
  };
  view.onpointerup = view.onpointercancel = event => { fingers.delete(event.pointerId); if (fingers.size < 2) pinch = undefined; };
  view.onlostpointercapture = () => { drag = undefined; };
  let width = 0;
  new ResizeObserver(() => { if (fitted && view.clientWidth !== width) { width = view.clientWidth; fit(); } }).observe(view);
  view.querySelectorAll('img').forEach(image => { if (!image.complete) image.addEventListener('load', () => { if (fitted) fit(); }); });
  new MutationObserver(() => { if (fitted) fit(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  root.addEventListener('muse:fit', fit);
  fit();
};
const startAll = () => document.querySelectorAll('[data-muse-diagram-root]').forEach(start);
startAll();
document.addEventListener('muse:updated', startAll);
})();`;
