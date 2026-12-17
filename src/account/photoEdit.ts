import { POP } from './pop';

/** What is behind the player. `clear`: nothing, so they stand out of the navy circle. `original`: the photo as it was taken. */
export type Backdrop = 'clear' | 'navy' | 'white' | 'grey' | 'lime' | 'original';
export const BACKDROPS: Backdrop[] = ['clear', 'navy', 'white', 'grey', 'lime', 'original'];
export const BACKDROP_HEX: Record<Backdrop, string | null> = { clear: null, navy: '#0B1633', white: '#FFFFFF', grey: '#E8EDFB', lime: '#D7FF00', original: '#FFFFFF' };
/** How the photo is previewed. The app shows it round. */
export type Shape = 'circle' | 'square' | 'portrait';
export const SHAPES: Shape[] = ['circle', 'square', 'portrait'];

/**
 * Where the picture sits in the photo square. Every length is a share of that square, so it fits any screen.
 * zoom 1: the picture's short side fills the square. x, y: from the centre. turn: degrees.
 */
export type Place = { zoom: number; x: number; y: number; turn: number };
/** The player without a background and the original photo are different pictures, so each keeps its own place. */
export type PhotoEdit = { back: Backdrop; /** The whole body and anything held, with nothing cut off. False: close up, head and shoulders. */ whole: boolean; shape: Shape; cut: Place; original: Place };
export type Size = { w: number; h: number };

const MAX = 5;
const MIN_FREE = 0.15;
/** At least this much of a player stays over the square, so they can't be lost off the edge. */
const KEEP = 0.25;
/** Space above the head in a full circle, whose top is narrow. */
const HEADROOM = 0.08;
const between = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const trig = (turn: number) => ({ c: Math.cos((turn * Math.PI) / 180), s: Math.sin((turn * Math.PI) / 180) });

export const sizeAt = (zoom: number, { w, h }: Size) => ({ w: (w / Math.min(w, h)) * zoom, h: (h / Math.min(w, h)) * zoom });

/** Brings the turn into −180…180 and snaps to a right angle when it is nearly there. */
export function tidyTurn(turn: number, snap = 4) {
  const right = Math.round(turn / 90) * 90;
  const t = Math.abs(turn - right) <= snap ? right : turn;
  const r = ((((t + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r === 0 ? 0 : r;
}

/** `free` (no background): anywhere, as long as part of the player shows. Otherwise the photo always fills the square. */
export function clampPlace(p: Place, size: Size, free: boolean): Place {
  const { c, s } = trig(p.turn);
  if (free) {
    const zoom = between(p.zoom, MIN_FREE, MAX);
    const a = sizeAt(zoom, size);
    const mx = (1 + a.w * Math.abs(c) + a.h * Math.abs(s)) / 2 - KEEP;
    const my = (1 + a.w * Math.abs(s) + a.h * Math.abs(c)) / 2 - KEEP;
    return { zoom, x: between(p.x, -mx, mx), y: between(p.y, -my, my), turn: p.turn };
  }
  // The turned square must fit inside the photo: work along the photo's own sides.
  const need = Math.abs(c) + Math.abs(s);
  const zoom = between(p.zoom, need, MAX);
  const a = sizeAt(zoom, size);
  const u = between(p.x * c + p.y * s, -(a.w - need) / 2, (a.w - need) / 2);
  const v = between(-p.x * s + p.y * c, -(a.h - need) / 2, (a.h - need) / 2);
  return { zoom, x: u * c - v * s, y: u * s + v * c, turn: p.turn };
}

/** The first place: head at the top, whatever the photo's shape, and never floating above the lower edge. */
export function startPlace(size: Size, back: Backdrop, whole = false): Place {
  if (back === 'original') {
    const spare = sizeAt(1, size).h - 1;
    return { zoom: 1, x: 0, y: (spare / 2) * 0.7, turn: 0 };
  }
  if (whole) {
    const one = sizeAt(1, size);
    // Standing on the lower edge, as big as fits. On a colour, all of them inside the circle.
    if (back !== 'clear') return { zoom: 1 / Math.hypot(one.w, one.h), x: 0, y: 0, turn: 0 };
    const zoom = 1 / Math.max(one.w, one.h);
    return { zoom, x: 0, y: (1 - one.h * zoom) / 2, turn: 0 };
  }
  // Wider than tall (arms out, or more than one person): show a little more of the width.
  const zoom = between(size.h / size.w, 0.75, 1);
  const { h } = sizeAt(zoom, size);
  const head = back === 'clear' ? 0 : HEADROOM;
  return { zoom, x: 0, y: Math.max((h - 1) / 2 + head, (1 - h) / 2), turn: 0 };
}
/** Much taller than wide, or wider than tall (holding something): a whole body. A passport photo is in between. */
export const looksWhole = ({ w, h }: Size) => h / w > 1.5 || h / w < 0.9;
export const startEdit = (cut: Size | null, full: Size, back: Backdrop = cut ? 'clear' : 'original', whole = looksWhole(cut ?? full)): PhotoEdit => ({
  back,
  whole,
  shape: 'circle',
  cut: startPlace(cut ?? full, back === 'original' ? 'clear' : back, whole),
  original: startPlace(full, 'original'),
});

const same = (a: Place, b: Place) => Math.abs(a.zoom - b.zoom) + Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.turn - b.turn) < 1e-6;
/** Changes what is behind the player. Their place stays, unless it was never touched: then the headroom is set again. */
export function withBackdrop(e: PhotoEdit, back: Backdrop, cut: Size | null): PhotoEdit {
  if (!cut || back === 'original') return { ...e, back };
  const untouched = (['clear', 'navy'] as const).some((b) => same(e.cut, startPlace(cut, b, e.whole)));
  return { ...e, back, cut: untouched ? startPlace(cut, back, e.whole) : e.cut };
}
/** Whole body or close up: placed again, on the same background. */
export function withBody(e: PhotoEdit, whole: boolean, cut: Size): PhotoEdit {
  const back = e.back === 'original' ? 'clear' : e.back;
  return { ...e, back, whole, cut: startPlace(cut, back, whole) };
}

/** True when the top of an upright cut-out, which is the top of the head, is outside the photo. */
export const headCut = (p: Place, size: Size) => p.turn === 0 && p.y - sizeAt(p.zoom, size).h / 2 < -0.51;
/** Bigger or smaller around the middle of the square. Zooming never pushes a head that was showing out of the photo. */
export function zoomPlace(p: Place, by: number, size: Size, free: boolean): Place {
  const { c, s } = trig(p.turn);
  const k = between(p.zoom * by, free ? MIN_FREE : Math.abs(c) + Math.abs(s), MAX) / p.zoom;
  const next = { ...p, zoom: p.zoom * k, x: p.x * k, y: p.y * k };
  return free && headCut(next, size) && !headCut(p, size) ? { ...next, y: (sizeAt(next.zoom, size).h - 1) / 2 } : next;
}
/** Turns around the middle of the square. */
export function turnPlace(p: Place, by: number): Place {
  const { c, s } = trig(by);
  return { ...p, x: p.x * c - p.y * s, y: p.x * s + p.y * c, turn: tidyTurn(p.turn + by) };
}

/** Where the photo shows inside the square: the whole square, or for a player with no background the pop-out shape (a whole body is not cut at all). */
export function frameOf(shape: Shape, back: Backdrop, whole = false) {
  if (shape === 'portrait') return { w: 0.8, top: 0.05, bottom: 0.05, pop: false };
  if (shape === 'square') return { w: 1, top: 0.05, bottom: 0.05, pop: false };
  const pop = back === 'clear';
  if (pop && whole) return { w: 1, top: 0, bottom: 0, pop };
  return { w: pop ? 1 / POP : 1, top: pop ? 0 : 0.5, bottom: 0.5, pop };
}
