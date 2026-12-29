/** Copies a table as Markdown or as a picture. */
export const tableScript = `(() => {
  const SKIP = '.muse-review-spot, .muse-review-badge, .muse-review-thread, button';
  const textOf = cell => {
    const copy = cell.cloneNode(true);
    copy.querySelectorAll(SKIP).forEach(node => node.remove());
    return copy.textContent.replace(/\\s+/g, ' ').trim();
  };
  const read = table => [...table.rows].map(row => [...row.cells].map(textOf));
  const captionOf = table => table.caption ? textOf(table.caption) : '';
  function markdown(table) {
    const rows = read(table);
    const width = Math.max(...rows.map(row => row.length));
    const line = row => '| ' + Array.from({ length: width }, (_, i) => (row[i] ?? '').replace(/[\\\\|]/g, '\\\\$&')).join(' | ') + ' |';
    const right = [...table.rows[0].cells].map(cell => cell.classList.contains('is-right'));
    return [line(rows[0]), '| ' + Array.from({ length: width }, (_, i) => right[i] ? '---:' : '---').join(' | ') + ' |', ...rows.slice(1).map(line)].join('\\n') + '\\n';
  }
  function picture(table) {
    const rows = read(table);
    const caption = captionOf(table);
    const style = getComputedStyle(table);
    const color = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const canvas = document.createElement('canvas');
    const draw = canvas.getContext('2d');
    const size = 15, pad = 12, step = 21;
    const font = bold => (bold ? '600 ' : '') + size + 'px ' + style.fontFamily;
    const bold = (r, c) => r === 0 || table.rows[r].cells[c]?.tagName === 'TH';
    const wrap = (text, width) => {
      const lines = [''];
      for (const word of text.split(' ')) {
        const last = lines[lines.length - 1];
        if (!last || draw.measureText(last + ' ' + word).width <= width) lines[lines.length - 1] = last ? last + ' ' + word : word;
        else lines.push(word);
      }
      return lines;
    };
    const widths = Array.from({ length: Math.max(...rows.map(row => row.length)) }, (_, c) => Math.max(...rows.map((row, r) => {
      draw.font = font(bold(r, c));
      const words = (row[c] ?? '').split(' ').map(word => draw.measureText(word).width);
      return Math.max(Math.min(320, draw.measureText(row[c] ?? '').width), ...words);
    })) + 2 * pad);
    const cells = rows.map((row, r) => row.map((text, c) => { draw.font = font(bold(r, c)); return wrap(text, widths[c] - 2 * pad + 1); }));
    const heights = cells.map(row => Math.max(...row.map(lines => lines.length)) * step + 2 * pad - 6);
    const top = caption ? step + 2 * pad : 0;
    const width = Math.ceil(Math.max(widths.reduce((sum, part) => sum + part, 0), caption ? (draw.font = font(true), draw.measureText(caption).width + 2 * pad) : 0));
    const height = Math.ceil(top + heights.reduce((sum, part) => sum + part, 0));
    const scale = Math.min(2, 16000 / Math.max(width, height));
    canvas.width = width * scale;
    canvas.height = height * scale;
    draw.scale(scale, scale);
    draw.fillStyle = color('--panel');
    draw.fillRect(0, 0, width, height);
    draw.fillStyle = color('--ink');
    draw.textBaseline = 'middle';
    if (caption) { draw.font = font(true); draw.fillText(caption, pad, pad + step / 2); }
    let y = top;
    cells.forEach((row, r) => {
      let x = 0;
      row.forEach((lines, c) => {
        draw.font = font(bold(r, c));
        const end = table.rows[r].cells[c].classList.contains('is-right');
        draw.textAlign = end ? 'right' : 'left';
        lines.forEach((text, i) => draw.fillText(text, end ? x + widths[c] - pad : x + pad, y + pad - 3 + step * (i + .5)));
        x += widths[c];
      });
      y += heights[r];
      draw.fillRect(0, y - (r ? .5 : 1), width, r ? .5 : 1);
    });
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The picture could not be made.')), 'image/png'));
  }
  const start = () => document.querySelectorAll('[data-block="table"]').forEach(block => {
    if (block.querySelector('.muse-table-tools') || block.closest('.doc-chart__data, .muse-wireframe')) return;
    const table = block.querySelector('table');
    const tools = Object.assign(document.createElement('div'), { className: 'muse-table-tools' });
    const said = document.createElement('span');
    said.setAttribute('role', 'status');
    const add = (label, copy) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
      button.setAttribute('aria-label', label + (captionOf(table) ? ': ' + captionOf(table) : ''));
      button.onclick = async () => {
        try { await copy(); said.textContent = 'Copied.'; } catch (problem) { said.textContent = 'Not copied. ' + problem.message; }
      };
      tools.append(button);
    };
    add('Copy as Markdown', () => navigator.clipboard.writeText(markdown(table)));
    add('Copy as picture', () => navigator.clipboard.write([new ClipboardItem({ 'image/png': picture(table) })]));
    tools.append(said);
    block.append(tools);
  });
  start();
  document.addEventListener('muse:updated', start);
})();`;
