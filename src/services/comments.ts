import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { isMinor } from '@/account/details';
import { sampleComments } from '@/mocks/comments';
import type { SessionUser } from '@/services/auth.model';
import { useSession } from '@/state/session';

export type VideoComment = {
  id: string;
  videoId: string;
  /** MM-ID of the writer. */
  userId?: string;
  name: string;
  text: string;
  at: string;
};

/**
 * Comments under highlight videos. The ones written here are kept on this phone.
 * TODO(api): GET|POST /highlights/:id/comments and DELETE /comments/:id; the server must check and filter them.
 */
export const COMMENT_MAX = 200;
const KEY = 'mm.comments.v1';

let written: VideoComment[] = [];
let ready: Promise<void> | null = null;
const subs = new Set<() => void>();
const set = (l: VideoComment[]) => {
  written = l;
  subs.forEach((f) => f());
};
const load = () =>
  (ready ??= AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (raw) set(JSON.parse(raw) as VideoComment[]);
    })
    .catch(() => {}));
const save = () => AsyncStorage.setItem(KEY, JSON.stringify(written)).catch(() => {});

/** Under 18 only the first name and an initial are shown, as everywhere else in public. */
export function commentName(user: Pick<SessionUser, 'name' | 'dob'>, now = new Date()): string {
  const [first = '', ...rest] = user.name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last && isMinor(user.dob ?? null, now) ? `${first} ${last[0]!.toUpperCase()}.` : user.name.trim();
}

/** One line of text, without extra spaces; empty when there is nothing to post. */
export const cleanComment = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, COMMENT_MAX);

export async function addComment(videoId: string, user: Pick<SessionUser, 'id' | 'name' | 'dob'>, text: string) {
  const clean = cleanComment(text);
  if (!clean) return;
  // Saved ones must be in before one is added, or the save would drop them.
  await load();
  set([...written, { id: `${user.id}-${Date.now()}`, videoId, userId: user.id, name: commentName(user), text: clean, at: new Date().toISOString() }]);
  await save();
}
/** Only your own. */
export async function removeComment(id: string, userId: string) {
  await load();
  set(written.filter((x) => x.id !== id || x.userId !== userId));
  await save();
}
/** Oldest first. */
export const commentsOf = (videoId: string, own = written) => [...sampleComments, ...own].filter((x) => x.videoId === videoId);

export function useComments(videoId: string): { list: VideoComment[]; me: string | null } {
  const { user, isGuest } = useSession();
  const own = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => written,
    () => written,
  );
  useEffect(() => void load(), []);
  return { list: useMemo(() => commentsOf(videoId, own), [videoId, own]), me: isGuest ? null : (user?.id ?? null) };
}
