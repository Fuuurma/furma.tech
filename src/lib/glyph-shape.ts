export const SHAPE_COLUMNS = 2;
export const SHAPE_ROWS = 4;
export const SHAPE_SIZE = SHAPE_COLUMNS * SHAPE_ROWS;

export type GlyphShape = Float32Array;

export function normaliseShapes(shapes: readonly GlyphShape[]): GlyphShape[] {
  const most = new Float32Array(SHAPE_SIZE);
  for (const shape of shapes) {
    for (let i = 0; i < SHAPE_SIZE; i++) most[i] = Math.max(most[i], shape[i]);
  }
  return shapes.map((shape) => shape.map((ink, i) => (most[i] > 0 ? ink / most[i] : 0)));
}

export function matchShape(cell: ArrayLike<number>, shapes: readonly GlyphShape[]): number {
  let best = 0;
  let least = Infinity;
  for (let index = 0; index < shapes.length; index++) {
    const shape = shapes[index];
    let distance = 0;
    for (let i = 0; i < SHAPE_SIZE && distance < least; i++) {
      const gap = cell[i] - shape[i];
      distance += gap * gap;
    }
    if (distance < least) {
      least = distance;
      best = index;
    }
  }
  return best;
}

export function measureGlyphShapes(
  font: string,
  cellWidth: number,
  cellHeight: number,
  glyphs: readonly string[],
): GlyphShape[] {
  const scale = 4;
  const width = Math.max(SHAPE_COLUMNS, Math.round(cellWidth * scale));
  const height = Math.max(SHAPE_ROWS, Math.round(cellHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return glyphs.map(() => new Float32Array(SHAPE_SIZE));

  const shapes = glyphs.map((glyph) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.font = font;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = "#fff";
    context.fillText(glyph, cellWidth / 2, cellHeight / 2);
    const pixels = context.getImageData(0, 0, width, height).data;
    const shape = new Float32Array(SHAPE_SIZE);
    for (let y = 0; y < height; y++) {
      const row = Math.min(SHAPE_ROWS - 1, Math.floor((y / height) * SHAPE_ROWS));
      for (let x = 0; x < width; x++) {
        const column = Math.min(SHAPE_COLUMNS - 1, Math.floor((x / width) * SHAPE_COLUMNS));
        shape[row * SHAPE_COLUMNS + column] += pixels[(y * width + x) * 4 + 3] / 255;
      }
    }
    return shape.map((ink) => ink / ((width * height) / SHAPE_SIZE));
  });
  return normaliseShapes(shapes);
}
