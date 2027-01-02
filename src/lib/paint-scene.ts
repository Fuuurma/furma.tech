export const PICTURES = [
  { id: "fuji", title: "South Wind, Clear Sky", artist: "Hokusai" },
  {
    id: "shower",
    title: "Sudden Shower over Shin-Ōhashi Bridge",
    artist: "Hiroshige",
  },
  { id: "adeline", title: "Adeline Ravoux", artist: "Van Gogh" },
] as const;

export type PaintPicture = (typeof PICTURES)[number];
export type PaintPictureId = PaintPicture["id"];
export type PaintLayers = readonly PaintPictureId[];

export interface PaintTilt {
  readonly x: number;
  readonly y: number;
}

export interface PaintPointerBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function initialPaintLayers(): PaintLayers {
  return [PICTURES[0].id];
}

export function currentPaintPicture(layers: PaintLayers): PaintPicture {
  return PICTURES.find((picture) => picture.id === layers.at(-1)) ?? PICTURES[0];
}

export function showPaintPicture(
  layers: PaintLayers,
  id: PaintPictureId,
): PaintLayers {
  return layers.at(-1) === id
    ? layers
    : [...layers.filter((item) => item !== id), id];
}

export function paintTilt(
  clientX: number,
  clientY: number,
  box: PaintPointerBox,
): PaintTilt {
  return {
    x: ((clientY - box.top) / box.height - 0.5) * -12,
    y: ((clientX - box.left) / box.width - 0.5) * 12,
  };
}
