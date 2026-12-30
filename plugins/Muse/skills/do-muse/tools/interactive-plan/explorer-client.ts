export const explorerScript = `(() => {
  const nav = document.querySelector('[data-muse-explorer]');
  const examples = [...document.querySelectorAll('[data-example]')];
  const make = (tag, props, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
  const search = make('input', { type: 'search', className: 'input', autocomplete: 'off' });
  search.dataset.partSearch = '';
  const count = make('p', { className: 'muse-explorer__count' });
  count.setAttribute('role', 'status');
  count.dataset.partCount = '';
  let kind = '';
  const apply = () => {
    const words = search.value.toLowerCase().split(/\\s+/).filter(Boolean);
    let shown = 0;
    for (const example of examples) {
      const text = (example.dataset.example + ' ' + example.dataset.summary).toLowerCase();
      const match = (!kind || example.dataset.kind === kind) && words.every(word => text.includes(word));
      example.hidden = !match;
      nav.querySelector('a[href="#' + example.id + '"]').closest('li').hidden = !match;
      if (match) shown += 1;
    }
    count.textContent = shown + ' of ' + examples.length + ' parts';
  };
  const buttons = ['', ...new Set(examples.map(example => example.dataset.kind))].map(value => {
    const button = make('button', { type: 'button', className: 'btn', textContent: value || 'All' });
    button.dataset.partKind = value;
    button.setAttribute('aria-pressed', String(!value));
    button.onclick = () => {
      kind = value;
      buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      apply();
    };
    return button;
  });
  search.oninput = apply;
  const filters = make('div', { className: 'muse-explorer__kinds' }, ...buttons);
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', 'Filter by kind');
  nav.before(make('div', { className: 'muse-explorer__tools' }, make('label', {}, 'Search parts', search), filters, count));
  for (const example of examples) {
    const source = example.querySelector('details pre');
    const copy = make('button', { type: 'button', className: 'btn', textContent: 'Copy MDX' });
    copy.dataset.copyMdx = '';
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(source.textContent.trimEnd());
        copy.textContent = 'Copied';
      } catch {
        getSelection().selectAllChildren(source);
        copy.textContent = 'Selected. Copy it with your keyboard';
      }
    };
    source.before(copy);
  }
  apply();
})();`;
