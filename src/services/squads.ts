import { isMinor, type Dob } from '@/account/details';
import { messaging } from '@/messaging';
import { challengeResultsFeed } from '@/services/teamChallenges';
import type { Message, MessagesPage, ConversationSummary } from '@/messaging/port';
import { squadServer, squadServerReady, SquadError, type Ctx, type SquadServer } from '@/squad/server';
import type { SquadErrorCode } from '@/squad/server/errors';
import type { PlayerQuery, SquadQuery } from '@/squad/types';

/**
 * Squad service used by the screens. Two transports with one contract:
 * - in-app (default): calls the Squad backend running in-process (src/squad/server), like every service in this
 *   phase. All rules (auth, limits, consent, capacity, race safety) run there, not in the UI.
 * - HTTP: set EXPO_PUBLIC_SQUAD_API_URL to call the REST API in docs/squad/API.md with the session's bearer token.
 */

/** Who is calling (from the session). Phase 2: from the verified access token, server-side. */
export type SquadIdentity = { id: string; name: string; sports: { sport: string; position?: string; skill?: string }[]; /** Under 18, from the date of birth (which is never sent). */ minor?: boolean; /** In-app backend only: the photo on this phone. */ photo?: string } | null;
let identity: SquadIdentity = null;
let authToken: string | null = null;
/** The session user as the Squad service needs them. */
export const squadIdentity = (user: {
  id: string;
  name: string;
  dob?: Dob | null;
  skills?: { sport: string; level: string }[];
  sports: { sport: string; position?: string }[];
  photo?: string;
}): NonNullable<SquadIdentity> => ({
  id: user.id,
  name: user.name,
  photo: isMinor(user.dob ?? null, new Date()) ? undefined : user.photo,
  minor: isMinor(user.dob ?? null, new Date()),
  sports: user.skills?.length ? user.skills.map((k) => ({ sport: k.sport, skill: k.level })) : user.sports.map((x) => ({ sport: x.sport, position: x.position })),
});
export const bindSquadSession = (who: SquadIdentity, token: string | null = null) => {
  identity = who;
  authToken = token;
};

type Endpoints = Omit<SquadServer, 'store' | 'syncUser' | 'recordMatchResult' | 'chatAllowed'>;
type Strip<F> = F extends (ctx: Ctx, ...args: infer A) => infer R ? (...args: A) => R : never;
export type SquadClient = { [K in keyof Endpoints]: Strip<Endpoints[K]> };

const LATENCY = 220;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Challenge results flow into the Squad backend, so there is one record of what a player played: rankings, profiles and
 * My Account all read it. Idempotent by challenge id (a corrected or disputed result replaces the row). With a real
 * server this runs between the services; the app never does it.
 */
async function feedChallengeResults(userId: string) {
  for (const r of challengeResultsFeed()) await squadServer.recordMatchResult({ ...r, externalId: `${r.externalId}:${userId}`, squadId: null, lineup: [userId] });
}

function inApp(): SquadClient {
  const call =
    (name: keyof Endpoints) =>
    async (...args: unknown[]) => {
      await squadServerReady();
      await wait(LATENCY);
      if (identity) {
        await squadServer.syncUser({ id: identity.id, name: identity.name, minor: identity.minor, photo: identity.photo, sports: identity.sports as never });
        await feedChallengeResults(identity.id);
      }
      const fn = squadServer[name] as (ctx: Ctx, ...a: unknown[]) => Promise<unknown>;
      // Copy so screens can never mutate the backend's rows.
      return structuredClone(await fn({ userId: identity?.id ?? null }, ...args));
    };
  const names = Object.keys(squadServer).filter((k) => !['store', 'syncUser', 'recordMatchResult', 'chatAllowed'].includes(k)) as (keyof Endpoints)[];
  return Object.fromEntries(names.map((n) => [n, call(n)])) as unknown as SquadClient;
}

// ---------- HTTP transport ----------
const BASE = process.env.EXPO_PUBLIC_SQUAD_API_URL;
const qs = (q: object = {}) => {
  const p = Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? `?${p.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&')}` : '';
};
async function http<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new SquadError('CONFLICT', 'Unable to reach the server. Check your connection.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json?.error ?? {};
    throw new SquadError((e.code as SquadErrorCode) ?? 'CONFLICT', e.message ?? 'Request failed', e.fields);
  }
  return json.data as T;
}
async function uploadAvatarPhoto(photo: { uri: string; mimeType: string; sizeBytes: number }) {
  const form = new FormData();
  form.append('photo', { uri: photo.uri, name: 'avatar', type: photo.mimeType } as unknown as Blob);
  let res: Response;
  try {
    res = await fetch(`${BASE}/squad/me/avatar/photo`, { method: 'POST', headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}, body: form });
  } catch {
    throw new SquadError('CONFLICT', 'Unable to reach the server. Check your connection.');
  }
  if (!res.ok) {
    const e = (await res.json().catch(() => ({})))?.error ?? {};
    throw new SquadError((e.code as SquadErrorCode) ?? 'VALIDATION', e.message ?? 'The photo could not be uploaded.', e.fields);
  }
}
const id = encodeURIComponent;
const httpClient: SquadClient = {
  listPlayers: (q: PlayerQuery) => http('GET', `/squad/players${qs(q)}`),
  getPlayer: (p) => http('GET', `/squad/players/${id(p)}`),
  updateMyProfile: (b) => http('PATCH', '/squad/me', b),
  updateMyAvatar: async ({ photo, ...rest }) => {
    // The photo goes up as multipart (the backend checks type and size and stores a 256 px square); the rest is JSON.
    if (photo) await uploadAvatarPhoto(photo);
    return http('PUT', '/squad/me/avatar', photo === null ? { ...rest, photo: null } : rest);
  },
  addSport: (b) => http('POST', '/squad/me/sports', b),
  updateSport: (sport, b) => http('PATCH', `/squad/me/sports/${id(sport)}`, b),
  removeSport: (sport) => http('DELETE', `/squad/me/sports/${id(sport)}`),
  sendFriendRequest: (u) => http('POST', `/friends/${id(u)}/request`),
  respondFriendRequest: (u, accept) => http('POST', `/friends/${id(u)}/${accept ? 'accept' : 'reject'}`),
  cancelFriendRequest: (u) => http('DELETE', `/friends/${id(u)}/request`),
  listFriends: () => http('GET', '/friends'),
  removeFriend: (u) => http('DELETE', `/friends/${id(u)}`),
  listFollows: () => http('GET', '/follows'),
  followPlayer: (u) => http('PUT', `/follows/${id(u)}`),
  unfollowPlayer: (u) => http('DELETE', `/follows/${id(u)}`),
  listBlocked: () => http('GET', '/blocks'),
  blockPlayer: (u) => http('PUT', `/blocks/${id(u)}`),
  unblockPlayer: (u) => http('DELETE', `/blocks/${id(u)}`),
  reportPlayer: (u, b) => http('POST', `/squad/players/${id(u)}/report`, b),
  myResults: () => http('GET', '/squad/me/results'),
  myRankings: () => http('GET', '/squad/me/rankings'),
  myPublicProfile: () => http('GET', '/squad/me/public-profile'),
  openDirectMessage: (u) => http('POST', `/squad/players/${id(u)}/message`),
  messageSquad: (sq) => http('POST', `/squads/${id(sq)}/message`),
  messageOpponent: (b) => http('POST', '/squad/me/opponent-chats', b),
  listChats: () => http('GET', '/squad/me/chats'),
  listGroupPlayers: (q = {}) => http('GET', `/squad/me/group-players${qs(q)}`),
  createGroup: (b) => http('POST', '/squad/groups', b),
  getGroup: (g) => http('GET', `/squad/groups/${id(g)}`),
  renameGroup: (g, name) => http('PATCH', `/squad/groups/${id(g)}`, { name }),
  addToGroup: (g, u) => http('PUT', `/squad/groups/${id(g)}/members/${id(u)}`),
  removeFromGroup: (g, u) => http('DELETE', `/squad/groups/${id(g)}/members/${id(u)}`),
  leaveGroup: (g) => http('POST', `/squad/groups/${id(g)}/leave`),
  listSquads: (q: SquadQuery = {}) => http('GET', `/squads${qs(q)}`),
  getSquad: (sq) => http('GET', `/squads/${id(sq)}`),
  createSquad: (b) => http('POST', '/squads', b),
  updateSquad: (sq, b) => http('PATCH', `/squads/${id(sq)}`, b),
  archiveSquad: (sq) => http('POST', `/squads/${id(sq)}/archive`),
  invitePlayer: (sq, b) => http('POST', `/squads/${id(sq)}/invitations`, b),
  respondInvitation: (inv, accept, position) => http('POST', `/squad-invitations/${id(inv)}/${accept ? 'accept' : 'reject'}`, { position }),
  cancelInvitation: (inv) => http('POST', `/squad-invitations/${id(inv)}/cancel`),
  listSquadInvitations: (sq, q) => http('GET', `/squads/${id(sq)}/invitations${qs(q)}`),
  requestToJoin: (sq, b) => http('POST', `/squads/${id(sq)}/join-requests`, b),
  cancelJoinRequest: (r) => http('POST', `/squad-join-requests/${id(r)}/cancel`),
  decideJoinRequest: (r, approve) => http('POST', `/squad-join-requests/${id(r)}/${approve ? 'approve' : 'reject'}`),
  listJoinRequests: (sq, q) => http('GET', `/squads/${id(sq)}/join-requests${qs(q)}`),
  leaveSquad: (sq) => http('POST', `/squads/${id(sq)}/leave`),
  removeMember: (sq, u) => http('DELETE', `/squads/${id(sq)}/members/${id(u)}`),
  setMemberRole: (sq, u, role) => http('PATCH', `/squads/${id(sq)}/members/${id(u)}`, { role }),
  setMemberPosition: (sq, u, position) => http('PATCH', `/squads/${id(sq)}/members/${id(u)}`, { position }),
  transferAdmin: (sq, u) => http('POST', `/squads/${id(sq)}/transfer-admin`, { userId: u }),
  createInviteLink: (sq, b) => http('POST', `/squads/${id(sq)}/invite-links`, b),
  getActiveInviteLink: (sq) => http('GET', `/squads/${id(sq)}/invite-links/active`),
  listInviteLinks: (sq) => http('GET', `/squads/${id(sq)}/invite-links`),
  revokeInviteLink: (l) => http('POST', `/squad-invite-links/${id(l)}/revoke`),
  previewInviteLink: (t) => http('GET', `/squad-invite/${id(t)}`),
  redeemInviteLink: (t, b) => http('POST', `/squad-invite/${id(t)}/redeem`, b),
  mySquads: () => http('GET', '/squad/me/overview'),
  invitableSquadsFor: (u) => http('GET', `/squad/players/${id(u)}/invitable-squads`),
};

/** True when a real backend answers (it keeps the data and feeds results itself). */
export const squadsIsRemote = !!BASE;
export const squads: SquadClient = BASE ? httpClient : inApp();

/** The sample challenges name these players by their own ids; they are the same people as in the sample squads. */
const SAMPLE_PLAYERS: Record<string, string> = { 'p-rahul': 'MM_310003', 'p-anjali': 'MM_204876', 'p-jithin': 'MM_310001', 'p-meera': 'MM_310012' };

const SAMPLE_SQUADS: Record<string, string> = { 'xt-edp-eagles': 'Edappally Eagles' };

/** Conversations through the Messages integration layer (one messaging system). */
export const squadMessages = {
  async get(conversationId: string): Promise<ConversationSummary> {
    await wait(120);
    if (!identity) throw new SquadError('UNAUTHORIZED', 'Log in to see messages.');
    return messaging.getConversation(conversationId, identity.id);
  },
  async list(conversationId: string, before?: string): Promise<MessagesPage> {
    await wait(120);
    if (!identity) throw new SquadError('UNAUTHORIZED', 'Log in to see messages.');
    return structuredClone(messaging.listMessages(conversationId, identity.id, { before }));
  },
  async send(conversationId: string, text: string, clientMessageId: string): Promise<Message> {
    await wait(150);
    if (!identity) throw new SquadError('UNAUTHORIZED', 'Log in to send messages.');
    // Blocked (or an adult no longer connected to a player under 18): the old chat stays readable, nothing new is sent.
    const other = /^direct:(.+):(.+)$/.exec(messaging.getConversation(conversationId, identity.id).key ?? '')?.slice(1).find((x) => x !== identity!.id);
    if (other && !squadServer.chatAllowed(identity.id, other)) throw new SquadError('MESSAGING_FORBIDDEN', "You can't message this player.");
    return structuredClone(messaging.send(conversationId, { id: identity.id, name: identity.name }, text, clientMessageId));
  },
  async markRead(conversationId: string): Promise<void> {
    if (identity) messaging.markRead(conversationId, identity.id);
  },
  /** The chat with a player of a challenge. */
  openPlayer: (playerId: string) => squads.openDirectMessage(SAMPLE_PLAYERS[playerId] ?? playerId),
  /** The chat with the other team of a challenge. A team that is also a squad here uses that squad's own chat. */
  async openOpponent(team: { id: string; name: string; initials: string }): Promise<{ conversationId: string; title: string }> {
    const name = SAMPLE_SQUADS[team.id];
    const squad = name ? (await squads.listSquads({ q: name })).items.find((x) => x.name === name) : undefined;
    return squad ? squads.messageSquad(squad.id) : squads.messageOpponent({ id: team.id, name: team.name, initials: team.initials });
  },
  /** Words sent along with something else (a player challenge) also go into the chat with that player. */
  async toPlayer(playerId: string, text: string): Promise<void> {
    const { conversationId } = await squadMessages.openPlayer(playerId);
    await squadMessages.send(conversationId, text, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  },
  me: () => identity?.id ?? null,
};

/** A message for any thrown error, for toasts and inline errors. */
export const squadErrorText = (e: unknown) =>
  e instanceof SquadError ? e.message : e instanceof Error && e.name === 'MessagingError' ? e.message : 'Something went wrong. Please try again.';
