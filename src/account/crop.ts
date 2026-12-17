/** Where a picture sits behind the round crop: zoom 1 just covers the square; x and y move it from the centre. */
export type Crop = { zoom: number; x: number; y: number };
export const CROP_START: Crop = { zoom: 1, x: 0, y: 0 };
export const MAX_ZOOM = 4;
/** A cut-out player may be smaller than the square (to show the whole body), so it can zoom out until all of it fits. */
export const minZoom = (w: number, h: number, cut: boolean) => (cut ? Math.min(w, h) / Math.max(w, h) : 1);
/** Cut-out players start with the head at the top. */
export const cropStart = (w: number, h: number, box: number, cut: boolean): Crop => clampCrop({ zoom: 1, x: 0, y: cut ? Infinity : 0 }, w, h, box, cut);
const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Size of the picture on screen for a `box` pt square. */
export function cropSize(c: Crop, w: number, h: number, box: number) {
  const k = (box / Math.min(w, h)) * c.zoom;
  return { width: w * k, height: h * k };
}
/** Keeps the zoom in range and the square full. A smaller cut-out moves sideways inside it and always stands on its lower edge. */
export function clampCrop(c: Crop, w: number, h: number, box: number, cut = false): Crop {
  const zoom = between(c.zoom, minZoom(w, h, cut), MAX_ZOOM);
  const s = cropSize({ ...c, zoom }, w, h, box);
  const mx = Math.abs(s.width - box) / 2;
  const my = (s.height - box) / 2;
  return { zoom, x: between(c.x, -mx, mx), y: my < 0 ? -my : between(c.y, -my, my) };
}
