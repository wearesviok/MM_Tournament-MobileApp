/** Where a picture sits behind the round crop: zoom 1 just covers the square; x and y move it from the centre. */
export type Crop = { zoom: number; x: number; y: number };
export const CROP_START: Crop = { zoom: 1, x: 0, y: 0 };
export const MAX_ZOOM = 4;
const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Size of the picture on screen for a `box` pt square. */
export function cropSize(c: Crop, w: number, h: number, box: number) {
  const k = (box / Math.min(w, h)) * c.zoom;
  return { width: w * k, height: h * k };
}
/** Keeps the zoom in range and the square always full: no empty edge can show. */
export function clampCrop(c: Crop, w: number, h: number, box: number): Crop {
  const zoom = between(c.zoom, 1, MAX_ZOOM);
  const s = cropSize({ ...c, zoom }, w, h, box);
  const mx = (s.width - box) / 2;
  const my = (s.height - box) / 2;
  return { zoom, x: between(c.x, -mx, mx), y: between(c.y, -my, my) };
}
