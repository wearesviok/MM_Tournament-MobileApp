import { createHmac, timingSafeEqual } from 'node:crypto';
import { isMadePoster } from '@/organise/poster';
import { OrganiseError } from '@/organise/server/errors';
import type { FileRef } from '@/organise/types';
type Db = { fileInfo(id: string): { id: string; name: string; mimeType: string; sizeBytes: number } | null };

/** How an uploaded file is written in the saved data. */
const KEPT = 'mmfile:';
const DAY = 86_400_000;

/** The real type from the first bytes: the name and type the phone sends are not trusted. */
export function sniff(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, n) => b[i + n] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(4, 'ftyp') && ['heic', 'heix', 'mif1', 'msf1'].some((k) => at(8, k))) return 'image/heic';
  if (at(0, '%PDF-')) return 'application/pdf';
  return null;
}

const isRef = (x: unknown): x is FileRef => !!x && typeof x === 'object' && 'uri' in x && 'mimeType' in x && 'sizeBytes' in x;

/** A copy of `x` with every file in it changed by `fn`. */
export function mapFiles(x: unknown, fn: (f: FileRef) => FileRef): unknown {
  if (isRef(x)) return fn(x);
  if (Array.isArray(x)) return x.map((y) => mapFiles(y, fn));
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapFiles(v, fn)]));
  return x;
}

/**
 * Photos and papers are opened by a signed link that ends. A link is only ever handed out inside an answer its
 * reader was allowed to get, so an ID or a certificate can't be opened by guessing.
 */
export function createFiles(db: Db, secret: string, now: () => number) {
  const sign = (id: string, until: number) => createHmac('sha256', secret).update(`${id}.${until}`).digest('base64url');
  const good = (id: string, until: number, sig: string) => {
    const a = Buffer.from(sign(id, until));
    const b = Buffer.from(sig);
    return a.length === b.length && timingSafeEqual(a, b);
  };
  const parse = (uri: string) => {
    const m = /\/organise\/files\/(file_[a-f0-9]{32})\?until=(\d{1,16})&sig=([\w-]+)$/.exec(uri);
    return m && good(m[1]!, Number(m[2]), m[3]!) ? { id: m[1]!, until: Number(m[2]) } : null;
  };
  // The same link all day, so the phone's picture cache works.
  const link = (base: string, id: string) => {
    const until = (Math.floor(now() / DAY) + 2) * DAY;
    return `${base}/organise/files/${id}?until=${until}&sig=${sign(id, until)}`;
  };
  return {
    link,
    /** The file a link opens, or null when it is not ours or has ended. */
    opened: (url: string) => {
      const p = parse(url);
      return p && p.until > now() ? p.id : null;
    },
    /** Answers: kept files become links. */
    outgoing: (x: unknown, base: string) => mapFiles(x, (f) => (f.uri.startsWith(KEPT) ? { ...f, uri: link(base, f.uri.slice(KEPT.length)) } : f)),
    /** Requests: our links become kept files, with the size and type we measured. Anything else is refused. */
    incoming: (x: unknown) =>
      mapFiles(x, (f) => {
        if (typeof f.uri === 'string' && isMadePoster(f)) return f;
        const info = typeof f.uri === 'string' ? db.fileInfo(parse(f.uri)?.id ?? '') : null;
        if (!info) throw new OrganiseError('VALIDATION', 'The file did not reach the server. Add it again.', { file: 'missing' });
        return { uri: KEPT + info.id, name: String(f.name ?? info.name).slice(0, 120), mimeType: info.mimeType, sizeBytes: info.sizeBytes };
      }),
  };
}
