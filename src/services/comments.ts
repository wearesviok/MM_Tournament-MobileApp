import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { Alert } from 'react-native';
import { tournamentApi } from '@/api/client';
import { isMinor } from '@/account/details';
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

/** Comments under highlight videos, from mm-tournaments-backend. The server names the writer. */
export const COMMENT_MAX = 200;

let written: VideoComment[] = [];
const subs = new Set<() => void>();
const set = (l: VideoComment[]) => {
  written = l;
  subs.forEach((f) => f());
};
const path = (videoId: string) => `/highlights/${encodeURIComponent(videoId)}/comments`;

/** A video's comments, fresh from the server. Keeps what is shown when the server can't be reached. */
export async function loadComments(videoId: string): Promise<void> {
  const rows = await tournamentApi.get<VideoComment[]>(path(videoId), { auth: 'optional' }).catch(() => null);
  if (rows) set([...written.filter((x) => x.videoId !== videoId), ...rows]);
}

/** Under 18 only the first name and an initial are shown, as everywhere else in public. */
export function commentName(user: Pick<SessionUser, 'name' | 'dob'>, now = new Date()): string {
  const [first = '', ...rest] = user.name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last && isMinor(user.dob ?? null, now) ? `${first} ${last[0]!.toUpperCase()}.` : user.name.trim();
}

/** One line of text, without extra spaces; empty when there is nothing to post. */
export const cleanComment = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, COMMENT_MAX);

export async function addComment(videoId: string, user: Pick<SessionUser, 'id'>, text: string) {
  const clean = cleanComment(text);
  if (!clean) return;
  try {
    const row = await tournamentApi.post<VideoComment>(path(videoId), { text: clean });
    set([...written, row]);
  } catch (e) {
    Alert.alert(e instanceof Error ? e.message : 'The comment was not posted.');
  }
}
/** Only your own. */
export async function removeComment(id: string, userId: string) {
  if (!written.some((x) => x.id === id && x.userId === userId)) return;
  await tournamentApi.delete(`/comments/${encodeURIComponent(id)}`).then(
    () => set(written.filter((x) => x.id !== id)),
    (e) => Alert.alert(e instanceof Error ? e.message : 'The comment was not deleted.'),
  );
}
/** Oldest first. */
export const commentsOf = (videoId: string, own = written) => own.filter((x) => x.videoId === videoId);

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
  useEffect(() => void loadComments(videoId), [videoId]);
  return { list: useMemo(() => commentsOf(videoId, own), [videoId, own]), me: isGuest ? null : (user?.id ?? null) };
}
