export const diagramScript = `(() => {
const start = root => {
  if (root.dataset.ready) return;
  root.dataset.ready = 'true';
  const tools = root.querySelector(':scope > .muse-diagram-tools');
  const view = root.querySelector(':scope > .muse-diagram-view');
  const expand = tools?.querySelector('[data-expand]');
  if (!expand || !view) return;
  tools.hidden = false;
  let zoom = 0;
  tools.querySelectorAll('[data-zoom]').forEach(button => button.onclick = () => {
    const step = Number(button.dataset.zoom);
    zoom = step ? Math.max(-1, Math.min(4, zoom + step)) : 0;
    view.dataset.level = String(zoom);
    if (!step) view.scrollTo(0, 0);
  });
  const expanded = () => root.classList.contains('is-expanded');
  expand.onclick = () => {
    const open = root.classList.toggle('is-expanded');
    expand.setAttribute('aria-expanded', String(open));
    expand.textContent = open ? 'Collapse' : 'Expand';
    expand.focus();
  };
  root.onkeydown = event => {
    if (!expanded()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      expand.click();
      return;
    }
    if (event.key !== 'Tab') return;
    const stops = [...tools.querySelectorAll('button'), view];
    const at = stops.indexOf(document.activeElement);
    const next = event.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at < 0 || at === stops.length - 1 ? 0 : at + 1);
    event.preventDefault();
    stops[next].focus();
  };
  document.addEventListener('focusin', event => {
    if (expanded() && !root.contains(event.target) && !event.target.closest('[popover]')) expand.focus();
  });
  let drag;
  view.onpointerdown = event => {
    if (event.button || event.pointerType === 'touch') return;
    view.setPointerCapture(event.pointerId);
    drag = [event.clientX + view.scrollLeft, event.clientY + view.scrollTop];
  };
  view.onpointermove = event => {
    if (drag && view.hasPointerCapture(event.pointerId)) view.scrollTo(drag[0] - event.clientX, drag[1] - event.clientY);
  };
  view.onlostpointercapture = () => { drag = undefined; };
};
const startAll = () => document.querySelectorAll('[data-muse-diagram-root]').forEach(start);
startAll();
document.addEventListener('muse:updated', startAll);
})();`;
