import { BACKDROP_HEX, sizeAt } from '@/account/photoEdit';
import type { SavedPhoto } from '@/account/photos';
import type { Cutout, Shown } from './cutout';

const load = async (uri: string) => {
  const img = new window.Image();
  img.src = uri;
  await img.decode();
  return img;
};
const canvasOf = (w: number, h: number) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return { el, g: el.getContext('2d')! };
};

/**
 * MOCK. A browser has no background-removal tool, so in development this clears a plain background inwards from the edges
 * of the photo, only to try the editor. It is not AI, `sample` says so, and the editor tells the user. Never in a real
 * build. A picture that is see-through already is used as it is.
 */
export const canCutOut = () => __DEV__;
export async function cutOut(uri: string, _trim = true): Promise<Cutout> {
  if (!__DEV__) return { ok: false, why: 'no-tool' };
  try {
    const img = await load(uri);
    const k = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight));
    const [W, H] = [Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)];
    const { el, g } = canvasOf(W, H);
    g.drawImage(img, 0, 0, W, H);
    const pic = g.getImageData(0, 0, W, H);
    const d = pic.data;
    const clear = d[3] === 0 || d[(W - 1) * 4 + 3] === 0;
    if (!clear) clearEdges(d, W, H);
    g.putImageData(pic, 0, 0);
    let [x0, y0, x1, y1] = [W, H, -1, -1];
    for (let i = 0; i < W * H; i++)
      if (d[i * 4 + 3]! > 20) {
        const [x, y] = [i % W, Math.floor(i / W)];
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
    if (x1 < x0) return { ok: false, why: 'failed' };
    const out = canvasOf(x1 - x0 + 1, y1 - y0 + 1);
    out.g.drawImage(el, -x0, -y0);
    return { ok: true, uri: out.el.toDataURL('image/png'), sample: !clear };
  } catch {
    return { ok: false, why: 'failed' };
  }
}
/** From the top and sides inwards, over pixels close to their neighbour and to where they started. */
function clearEdges(d: Uint8ClampedArray, W: number, H: number) {
  const from = new Int32Array(W * H).fill(-1);
  const stack: number[] = [];
  const add = (i: number, start: number) => {
    from[i] = start;
    stack.push(i);
  };
  const far = (a: number, b: number) => Math.abs(d[a * 4]! - d[b * 4]!) + Math.abs(d[a * 4 + 1]! - d[b * 4 + 1]!) + Math.abs(d[a * 4 + 2]! - d[b * 4 + 2]!);
  for (let x = 0; x < W; x++) add(x, x);
  for (let y = 1; y < H * 0.8; y++) for (const i of [y * W, y * W + W - 1]) add(i, i);
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W;
    for (const n of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (n >= 0 && n < W * H && from[n] === -1 && far(n, i) < 14 && far(n, from[i]!) < 110) add(n, from[i]!);
  }
  for (let i = 0; i < W * H; i++) if (from[i] !== -1) d[i * 4 + 3] = 0;
}

const PX = 640;
export async function squarePhoto(_view: unknown, { uri, w, h, place, back }: Shown): Promise<SavedPhoto> {
  const img = await load(uri);
  const { el, g } = canvasOf(PX, PX);
  const fill = BACKDROP_HEX[back];
  if (fill) {
    g.fillStyle = fill;
    g.fillRect(0, 0, PX, PX);
  }
  const s = sizeAt(place.zoom, { w, h });
  g.translate((0.5 + place.x) * PX, (0.5 + place.y) * PX);
  g.rotate((place.turn * Math.PI) / 180);
  g.drawImage(img, (-s.w / 2) * PX, (-s.h / 2) * PX, s.w * PX, s.h * PX);
  const clear = back === 'clear';
  const mimeType = clear ? 'image/png' : 'image/jpeg';
  const out = el.toDataURL(mimeType, 0.85);
  return { uri: out, mimeType, sizeBytes: Math.round(out.length * 0.75), ...(clear ? { cut: true } : {}) };
}
export const avatarPhoto = async (_view: unknown, svg: string): Promise<SavedPhoto> => ({ uri: `data:image/svg+xml,${encodeURIComponent(svg)}`, mimeType: '', sizeBytes: svg.length });
