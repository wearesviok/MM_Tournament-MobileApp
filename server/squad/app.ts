import { createInAppMessages } from '@/messaging/inAppMessages';
import { MessagingError } from '@/messaging/port';
import { createSquadServer, type Ctx } from '@/squad/server/server';
import { SquadError } from '@/squad/server/errors';
import { createStore } from '@/squad/server/store';

/**
 * The Squad service over HTTP: the same rules the app runs on the phone (src/squad/server), one copy for everybody.
 * The routes are the ones `src/services/squads.ts` calls. State is one JSON document, saved after every write, so run
 * one instance only.
 */
export type SquadRequest = { method: string; path: string; query: Record<string, string>; body?: unknown; token: string };
export type SquadResponse = { status: number; body: unknown };
/** The signed-in caller of a token, or null (main.ts uses the Organise server's mm-users check). */
type Verify = (token: string) => Promise<{ userId: string; name: string } | null>;
type Deps = { verify: Verify; load: () => Promise<string | null>; save: (state: string) => Promise<void> };

const encode = (_: string, v: unknown) => (v instanceof Map ? { $map: [...v] } : v instanceof Set ? { $set: [...v] } : v);
const decode = (_: string, v: any) => (v?.$map ? new Map(v.$map) : v?.$set ? new Set(v.$set) : v);

const STATUS: Record<string, number> = { UNAUTHORIZED: 401, FORBIDDEN: 403, MESSAGING_FORBIDDEN: 403, NOT_FOUND: 404, VALIDATION: 422 };

type Args = { p: string[]; q: Record<string, string>; b: any };
/** method, path (`*` is a parameter), squad function, its arguments after the caller. */
const ROUTES: [string, string, string, (a: Args) => unknown[]][] = [
  ['GET', 'squad/players', 'listPlayers', ({ q }) => [numbers(q)]],
  ['GET', 'squad/players/*', 'getPlayer', ({ p }) => [p[0]]],
  ['PATCH', 'squad/me', 'updateMyProfile', ({ b }) => [b]],
  ['PUT', 'squad/me/avatar', 'updateMyAvatar', ({ b }) => [b]],
  ['POST', 'squad/me/avatar/photo', 'updateMyAvatar', ({ b }) => [b]],
  ['POST', 'squad/me/sports', 'addSport', ({ b }) => [b]],
  ['PATCH', 'squad/me/sports/*', 'updateSport', ({ p, b }) => [p[0], b]],
  ['DELETE', 'squad/me/sports/*', 'removeSport', ({ p }) => [p[0]]],
  ['POST', 'friends/*/request', 'sendFriendRequest', ({ p }) => [p[0]]],
  ['POST', 'friends/*/accept', 'respondFriendRequest', ({ p }) => [p[0], true]],
  ['POST', 'friends/*/reject', 'respondFriendRequest', ({ p }) => [p[0], false]],
  ['DELETE', 'friends/*/request', 'cancelFriendRequest', ({ p }) => [p[0]]],
  ['GET', 'friends', 'listFriends', () => []],
  ['DELETE', 'friends/*', 'removeFriend', ({ p }) => [p[0]]],
  ['GET', 'follows', 'listFollows', () => []],
  ['PUT', 'follows/*', 'followPlayer', ({ p }) => [p[0]]],
  ['DELETE', 'follows/*', 'unfollowPlayer', ({ p }) => [p[0]]],
  ['GET', 'blocks', 'listBlocked', () => []],
  ['PUT', 'blocks/*', 'blockPlayer', ({ p }) => [p[0]]],
  ['DELETE', 'blocks/*', 'unblockPlayer', ({ p }) => [p[0]]],
  ['POST', 'squad/players/*/report', 'reportPlayer', ({ p, b }) => [p[0], b]],
  ['GET', 'squad/me/results', 'myResults', () => []],
  ['GET', 'squad/me/rankings', 'myRankings', () => []],
  ['GET', 'squad/me/public-profile', 'myPublicProfile', () => []],
  ['POST', 'squad/players/*/message', 'openDirectMessage', ({ p }) => [p[0]]],
  ['POST', 'squads/*/message', 'messageSquad', ({ p }) => [p[0]]],
  ['POST', 'squad/me/opponent-chats', 'messageOpponent', ({ b }) => [b]],
  ['GET', 'squad/me/chats', 'listChats', () => []],
  ['GET', 'squad/me/group-players', 'listGroupPlayers', ({ q }) => [numbers(q)]],
  ['POST', 'squad/groups', 'createGroup', ({ b }) => [b]],
  ['GET', 'squad/groups/*', 'getGroup', ({ p }) => [p[0]]],
  ['PATCH', 'squad/groups/*', 'renameGroup', ({ p, b }) => [p[0], b?.name]],
  ['PUT', 'squad/groups/*/members/*', 'addToGroup', ({ p }) => [p[0], p[1]]],
  ['DELETE', 'squad/groups/*/members/*', 'removeFromGroup', ({ p }) => [p[0], p[1]]],
  ['POST', 'squad/groups/*/leave', 'leaveGroup', ({ p }) => [p[0]]],
  ['GET', 'squads', 'listSquads', ({ q }) => [numbers(q)]],
  ['GET', 'squads/*', 'getSquad', ({ p }) => [p[0]]],
  ['POST', 'squads', 'createSquad', ({ b }) => [b]],
  ['PATCH', 'squads/*', 'updateSquad', ({ p, b }) => [p[0], b]],
  ['POST', 'squads/*/archive', 'archiveSquad', ({ p }) => [p[0]]],
  ['POST', 'squads/*/invitations', 'invitePlayer', ({ p, b }) => [p[0], b]],
  ['POST', 'squad-invitations/*/accept', 'respondInvitation', ({ p, b }) => [p[0], true, b?.position]],
  ['POST', 'squad-invitations/*/reject', 'respondInvitation', ({ p, b }) => [p[0], false, b?.position]],
  ['POST', 'squad-invitations/*/cancel', 'cancelInvitation', ({ p }) => [p[0]]],
  ['GET', 'squads/*/invitations', 'listSquadInvitations', ({ p, q }) => [p[0], numbers(q)]],
  ['POST', 'squads/*/join-requests', 'requestToJoin', ({ p, b }) => [p[0], b]],
  ['POST', 'squad-join-requests/*/cancel', 'cancelJoinRequest', ({ p }) => [p[0]]],
  ['POST', 'squad-join-requests/*/approve', 'decideJoinRequest', ({ p }) => [p[0], true]],
  ['POST', 'squad-join-requests/*/reject', 'decideJoinRequest', ({ p }) => [p[0], false]],
  ['GET', 'squads/*/join-requests', 'listJoinRequests', ({ p, q }) => [p[0], numbers(q)]],
  ['POST', 'squads/*/leave', 'leaveSquad', ({ p }) => [p[0]]],
  ['DELETE', 'squads/*/members/*', 'removeMember', ({ p }) => [p[0], p[1]]],
  ['PATCH', 'squads/*/members/*', 'setMember', ({ p, b }) => [p[0], p[1], b]],
  ['POST', 'squads/*/transfer-admin', 'transferAdmin', ({ p, b }) => [p[0], b?.userId]],
  ['POST', 'squads/*/invite-links', 'createInviteLink', ({ p, b }) => [p[0], b]],
  ['GET', 'squads/*/invite-links/active', 'getActiveInviteLink', ({ p }) => [p[0]]],
  ['GET', 'squads/*/invite-links', 'listInviteLinks', ({ p }) => [p[0]]],
  ['POST', 'squad-invite-links/*/revoke', 'revokeInviteLink', ({ p }) => [p[0]]],
  ['GET', 'squad-invite/*', 'previewInviteLink', ({ p }) => [p[0]]],
  ['POST', 'squad-invite/*/redeem', 'redeemInviteLink', ({ p, b }) => [p[0], b]],
  ['GET', 'squad/me/overview', 'mySquads', () => []],
  ['GET', 'squad/players/*/invitable-squads', 'invitableSquadsFor', ({ p }) => [p[0]]],
];

/** Query strings arrive as text; page numbers and flags don't stay that way. */
function numbers(q: Record<string, string>) {
  return Object.fromEntries(Object.entries(q).map(([k, v]) => [k, k === 'page' || k === 'pageSize' ? Number(v) : v === 'true' ? true : v === 'false' ? false : v]));
}

function match(method: string, path: string) {
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  // A literal route ("squad/me/…") wins over one with a parameter in the same place.
  let best: { fn: string; args: (a: Args) => unknown[]; p: string[]; stars: number } | null = null;
  for (const [m, pattern, fn, args] of ROUTES) {
    const want = pattern.split('/');
    if (m !== method || want.length !== parts.length || !want.every((w, i) => w === '*' || w === parts[i])) continue;
    const p = parts.filter((_, i) => want[i] === '*');
    if (!best || p.length < best.stars) best = { fn, args, p, stars: p.length };
  }
  return best;
}

export async function createSquadApp(deps: Deps) {
  const store = createStore();
  const messaging = createInAppMessages();
  const server = createSquadServer({ store, messaging });
  const saved = await deps.load();
  if (saved) {
    const s = JSON.parse(saved, decode);
    Object.assign(store, s.store);
    messaging.restore(s.messaging);
  }
  const persist = () => {
    const { clock: _, ...tables } = store;
    return deps.save(JSON.stringify({ store: tables, messaging: messaging.dump() }, encode));
  };

  const fns = server as unknown as Record<string, (ctx: Ctx, ...a: unknown[]) => Promise<unknown>>;
  const setMember = (ctx: Ctx, squad: string, user: string, b: { role?: unknown; position?: unknown }) =>
    b?.role !== undefined ? fns.setMemberRole!(ctx, squad, user, b.role) : fns.setMemberPosition!(ctx, squad, user, b?.position);

  async function chat(userId: string, name: string, method: string, path: string, q: Record<string, string>, b: any) {
    const m = /^\/squad\/conversations\/([^/]+)(\/messages|\/read)?$/.exec(path);
    if (!m) return undefined;
    const id = decodeURIComponent(m[1]!);
    if (method === 'GET' && !m[2]) return messaging.getConversation(id, userId);
    if (method === 'GET' && m[2] === '/messages') return messaging.listMessages(id, userId, { before: q.before });
    if (method === 'POST' && m[2] === '/read') {
      messaging.markRead(id, userId);
      return { ok: true };
    }
    if (method === 'POST' && m[2] === '/messages') {
      // Blocked (or an adult no longer connected to a player under 18): the old chat stays readable, nothing new is sent.
      const other = /^direct:(.+):(.+)$/.exec(messaging.getConversation(id, userId).key ?? '')?.slice(1).find((x) => x !== userId);
      if (other && !server.chatAllowed(userId, other)) throw new SquadError('MESSAGING_FORBIDDEN', "You can't message this player.");
      return messaging.send(id, { id: userId, name }, String(b?.text ?? ''), b?.clientMessageId ? String(b.clientMessageId) : undefined);
    }
    return undefined;
  }

  /** A deleted account. Match results stay for the others' records, without the name. */
  function forget(userId: string) {
    for (const squad of store.squads.values()) {
      const mine = store.members.find((m) => m.squadId === squad.id && m.userId === userId && m.status === 'active');
      if (!mine) continue;
      const others = store.members.filter((m) => m.squadId === squad.id && m.userId !== userId && m.status === 'active');
      const next = others.find((m) => m.role === 'captain') ?? others[0];
      if (mine.role === 'admin' && next) next.role = 'admin';
      if (!next) Object.assign(squad, { status: 'archived', archivedAt: Date.now() });
      Object.assign(mine, { status: 'left', leftAt: Date.now() });
    }
    const other = (a: string, b: string) => a !== userId && b !== userId;
    store.friends = store.friends.filter((f) => other(f.low, f.high));
    store.follows = store.follows.filter((f) => other(f.follower, f.target));
    store.blocks = store.blocks.filter((b) => other(b.by, b.target));
    store.playerSports = store.playerSports.filter((p) => p.userId !== userId);
    for (const [k, v] of store.invitations) if (v.userId === userId) store.invitations.delete(k);
    for (const [k, v] of store.joinRequests) if (v.userId === userId) store.joinRequests.delete(k);
    const user = store.users.get(userId);
    if (user) {
      Object.assign(user, { name: 'Deleted player', avatar: { ...user.avatar, photoUrl: null, iconId: null }, location: { state: '', district: '', city: '' } });
      user.privacy = { profile: 'members', messages: user.privacy.messages, showStats: false };
    }
    messaging.forget(userId);
    return { ok: true };
  }

  const error = (status: number, code: string, message: string, fields?: unknown): SquadResponse => ({ status, body: { error: { code, message, ...(fields ? { fields } : {}) } } });

  return {
    async handle({ method, path, query, body, token }: SquadRequest): Promise<SquadResponse> {
      try {
        const caller = token ? await deps.verify(token) : null;
        if (token && !caller) return error(401, 'UNAUTHORIZED', 'Log in again.');
        const ctx: Ctx = { userId: caller?.userId ?? null };
        const b = body as any;
        if (method !== 'GET' && !caller) return error(401, 'UNAUTHORIZED', 'Log in to do this.');

        let out: unknown;
        if (method === 'PUT' && path === '/squad/me/sync') {
          out = await server.syncUser({ id: caller!.userId, name: caller!.name || b?.name || 'Player', minor: b?.minor === undefined ? undefined : !!b.minor, sports: Array.isArray(b?.sports) ? b.sports : undefined });
        } else if (method === 'DELETE' && path === '/squad/me') {
          out = forget(caller!.userId);
        } else if (path.startsWith('/squad/conversations/')) {
          if (!caller) return error(401, 'UNAUTHORIZED', 'Log in to see messages.');
          out = await chat(caller.userId, caller.name || 'Player', method, path, query, b);
          if (out === undefined) return error(404, 'NOT_FOUND', 'Not found.');
        } else {
          const route = match(method, path);
          if (!route) return error(404, 'NOT_FOUND', 'Not found.');
          const fn = route.fn === 'setMember' ? (setMember as (ctx: Ctx, ...a: unknown[]) => Promise<unknown>) : fns[route.fn]!;
          out = await fn(ctx, ...route.args({ p: route.p, q: query, b }));
        }
        if (method !== 'GET') await persist();
        return { status: 200, body: { data: out ?? null } };
      } catch (e) {
        if (e instanceof SquadError) return error(STATUS[e.code] ?? 409, e.code, e.message, e.fields);
        if (e instanceof MessagingError) return error(STATUS[e.code] ?? 409, e.code, e.message);
        console.error(e);
        return error(500, 'INTERNAL', 'Something went wrong.');
      }
    },
  };
}
