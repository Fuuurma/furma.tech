export interface TypeClearing {
  key: string;
  perches: { x: number; y: number }[];
}

const TIGHT = 4;
const LOOSE = 13;
const PERCH = /[bdhklf]/;

interface Glyph {
  text: string;
  x: number;
  y: number;
  width: number;
  font: string;
  size: number;
}

function readGlyphs(surface: HTMLElement): { glyphs: Glyph[]; key: string } {
  const base = surface.getBoundingClientRect();
  const glyphs: Glyph[] = [];
  let key = `${base.width}x${base.height}`;
  const range = document.createRange();
  for (const block of surface.querySelectorAll<HTMLElement>('[data-screen-reserve="clear"]')) {
    const box = block.getBoundingClientRect();
    key += `|${Math.round(box.left - base.left)},${Math.round(box.top - base.top)},${Math.round(box.width)}`;
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const text = node.textContent ?? "";
      if (!text.trim() || !node.parentElement) continue;
      const style = getComputedStyle(node.parentElement);
      const font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const at = range.getBoundingClientRect();
        if (at.width === 0) continue;
        glyphs.push({
          text: text[i],
          x: at.left - base.left,
          y: at.top - base.top,
          width: at.width,
          font,
          size: Number.parseFloat(style.fontSize),
        });
      }
    }
  }
  return { glyphs, key: `${key}|${glyphs.length}|${document.fonts.status}` };
}

export function clearAround(ink: Float32Array, columns: number, rows: number, cell: number, out: Float32Array): void {
  const far = ink;
  const slant = Math.SQRT2;
  const relax = (at: number, other: number, cost: number) => {
    if (far[other] + cost < far[at]) far[at] = far[other] + cost;
  };
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const at = row * columns + column;
      if (column > 0) relax(at, at - 1, 1);
      if (row === 0) continue;
      relax(at, at - columns, 1);
      if (column > 0) relax(at, at - columns - 1, slant);
      if (column < columns - 1) relax(at, at - columns + 1, slant);
    }
  }
  for (let row = rows - 1; row >= 0; row--) {
    for (let column = columns - 1; column >= 0; column--) {
      const at = row * columns + column;
      if (column < columns - 1) relax(at, at + 1, 1);
      if (row < rows - 1) {
        relax(at, at + columns, 1);
        if (column < columns - 1) relax(at, at + columns + 1, slant);
        if (column > 0) relax(at, at + columns - 1, slant);
      }
      out[at] = Math.max(0, Math.min(1, (far[at] * cell - TIGHT) / (LOOSE - TIGHT)));
    }
  }
}

export function clearType(
  surface: HTMLElement,
  columns: number,
  rows: number,
  cell: number,
  out: Float32Array,
  last: TypeClearing | null,
): TypeClearing | null {
  const { glyphs, key } = readGlyphs(surface);
  if (last?.key === key) return last;
  const sheet = document.createElement("canvas");
  const fine = 2;
  sheet.width = columns * fine;
  sheet.height = rows * fine;
  const context = sheet.getContext("2d", { willReadFrequently: true });
  if (!context) return last;
  context.scale(fine / cell, fine / cell);
  context.textBaseline = "alphabetic";
  for (const glyph of glyphs) {
    context.font = glyph.font;
    context.fillText(glyph.text, glyph.x, glyph.y + context.measureText(glyph.text).fontBoundingBoxAscent);
  }
  const title = Math.max(0, ...glyphs.map((glyph) => glyph.size));
  glyphs.forEach((glyph, i) => {
    const next = glyphs[i + 1];
    if (!next || glyph.size === title || Math.abs(next.y - glyph.y) > 6) return;
    const from = glyph.x + glyph.width;
    if (next.x > from && next.x - from < glyph.size * 2) {
      context.fillRect(from, glyph.y + glyph.size * 0.45, next.x - from, glyph.size * 0.5);
    }
  });
  const data = context.getImageData(0, 0, sheet.width, sheet.height).data;
  const ink = new Float32Array(columns * rows).fill(1e6);
  for (let row = 0; row < sheet.height; row++) {
    for (let column = 0; column < sheet.width; column++) {
      if (data[(row * sheet.width + column) * 4 + 3] > 60) ink[Math.floor(row / fine) * columns + Math.floor(column / fine)] = 0;
    }
  }
  const perches: TypeClearing["perches"] = [];
  for (const glyph of glyphs) {
    if (glyph.size < title || !PERCH.test(glyph.text)) continue;
    const from = Math.floor(glyph.x / cell);
    const to = Math.min(columns - 1, from + Math.ceil((title * 0.55) / cell));
    let best = { x: 0, y: rows };
    for (let column = from; column <= to; column++) {
      for (let row = Math.max(0, Math.floor(glyph.y / cell)); row < Math.min(rows, (glyph.y + title) / cell); row++) {
        if (ink[row * columns + column] > 0) continue;
        if (row < best.y) best = { x: column + 0.5, y: row };
        break;
      }
    }
    if (best.y < rows) perches.push(best);
  }
  clearAround(ink, columns, rows, cell, out);
  const high = Math.min(...perches.map((perch) => perch.y));
  return { key, perches: perches.filter((perch) => perch.y - high < 3) };
}
