import { playerFormat } from '@/config/challengeFormats';
import type { AccountUser } from './account';
import { notifyChallenge } from './challengeNotify';
import { accessOf, deny, mayCreate, mayJoin, startProblem, type Done } from './challengeRules';
import { acceptTeamChallenge, addPlayerRow, declineTeamChallenge, groundsAt, ME, playerRows, removeTeamChallenge, updatePlayerRow, type ResultAction, type TeamChallengeRow } from './teamChallenges';

/**
 * Player vs player challenges: send → pending → accepted / declined → the sender confirms → played → both
 * confirm the result (the shared challenge lifecycle). Rows live in the shared challenge store.
 * TODO(api): POST /challenges/player · POST /challenges/:id/{accept,decline,confirm,cancel} · PUT /challenges/:id/partner
 */
export type PlayerTarget = { id: string; name: string; initials: string };
export type PlayerDraft = { opponent: PlayerTarget; sport: string; format: string; date: string; time: string; groundId: string; message?: string };
export const MESSAGE_MAX = 200;
const link = (id: string) => `/challenge/${id}`;
const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Everything wrong with a draft, or null. */
export function draftProblem(d: PlayerDraft, meId: string, rows: TeamChallengeRow[], now = Date.now()) {
  if (d.opponent.id === meId || d.opponent.id === ME) return deny('invalid', 'You cannot challenge yourself.');
  if (!playerFormat(d.sport, d.format)) return deny('invalid', 'This sport does not support that format.', { format: 'Choose a format.' });
  const when = startProblem(d.date, d.time, now);
  if (when) return deny('invalid', when, { when });
  if (!groundsAt(d.sport, d.date, d.time).some((g) => g.id === d.groundId && g.free)) return deny('invalid', 'That venue is booked at this time.', { venue: 'Choose another venue.' });
  if ((d.message ?? '').length > MESSAGE_MAX) return deny('invalid', `Keep the message under ${MESSAGE_MAX} characters.`, { message: 'Too long.' });
  if (rows.some((r) => r.opponent.id === d.opponent.id && r.sport === d.sport && r.status === 'pending'))
    return deny('duplicate', `You and ${first(d.opponent.name)} already have a challenge waiting for a reply in this sport.`);
  if (rows.some((r) => r.date === d.date && r.time === d.time && ['accepted', 'match_day'].includes(r.status))) return deny('duplicate', 'You already have a match at this time.', { when: 'Choose another time.' });
  return null;
}

export async function sendPlayerChallenge(user: AccountUser, d: PlayerDraft): Promise<Done<TeamChallengeRow>> {
  const bad = mayCreate(await accessOf(user)) ?? draftProblem(d, user.id, playerRows());
  if (bad) return bad;
  const f = playerFormat(d.sport, d.format)!;
  const row: TeamChallengeRow = {
    id: `pc-${Date.now().toString(36)}`,
    category: 'player',
    fromTeamId: ME,
    toTeamId: d.opponent.id,
    opponent: { ...d.opponent, short: first(d.opponent.name) },
    sport: d.sport,
    format: f.label,
    rules: f.rules,
    status: 'pending',
    direction: 'sent',
    date: d.date,
    time: d.time,
    groundId: d.groundId,
    message: d.message?.trim() || undefined,
    createdAt: Date.now(),
  };
  addPlayerRow(row);
  notifyChallenge([d.opponent.id], `${user.name} challenged you`, `${f.label}. Accept or decline in Invitations.`, link(row.id));
  notifyChallenge([user.id], `Challenge sent to ${d.opponent.name}`, 'We will tell you when they reply.', link(row.id), 'wait');
  return { ok: true, row };
}

const done = (r: ResultAction): Done<TeamChallengeRow> => (r.ok ? r : r.reason === 'not-allowed' ? deny('not_allowed', 'You cannot change this challenge.') : deny('changed', 'This challenge has already changed.'));

export async function answerPlayerChallenge(user: AccountUser, id: string, accept: boolean): Promise<Done<TeamChallengeRow>> {
  if (accept) {
    const bad = mayJoin(await accessOf(user));
    if (bad) return bad;
  }
  const res = done(await (accept ? acceptTeamChallenge(id) : declineTeamChallenge(id)));
  if (res.ok) {
    notifyChallenge([res.row.opponent.id], `${user.name} ${accept ? 'accepted' : 'declined'} your challenge`, accept ? 'Confirm the match to make it final.' : 'You can send another one any time.', link(id), accept ? 'ok' : 'info');
    notifyChallenge([user.id], accept ? `You accepted ${res.row.opponent.name}'s challenge` : `You declined ${res.row.opponent.name}'s challenge`, accept ? `${res.row.opponent.short} now confirms the match.` : 'They have been told.', link(id), accept ? 'ok' : 'info');
  }
  return res;
}

/** The sender's last step: the match is on. */
export async function confirmPlayerMatch(user: AccountUser, id: string): Promise<Done<TeamChallengeRow>> {
  const res = done(await updatePlayerRow(id, (r) => r.status === 'accepted' && r.needsConfirm === 'us', (r) => ({ ...r, needsConfirm: undefined })));
  if (res.ok) notifyChallenge([user.id, res.row.opponent.id], 'Match confirmed', `${user.name} vs ${res.row.opponent.name}. See it in Upcoming.`, link(id), 'ok');
  return res;
}

export async function cancelPlayerChallenge(user: AccountUser, id: string): Promise<Done<TeamChallengeRow>> {
  const res = await removeTeamChallenge(id);
  if (!res) return deny('changed', 'This challenge could not be found.');
  if (!res.ok) return deny('changed', 'This challenge has already changed.');
  notifyChallenge([res.row.opponent.id, user.id], 'Challenge cancelled', `${user.name} cancelled the challenge to ${res.row.opponent.name}.`, link(id));
  return { ok: true, row: res.row };
}

export const setPartner = async (id: string, partner: { id: string; name: string }): Promise<Done<TeamChallengeRow>> =>
  done(await updatePlayerRow(id, (r) => r.status === 'accepted' && r.opponent.id !== partner.id, (r) => ({ ...r, partner })));

/** Development only: stands in for the other player's phone, so the whole flow can be walked through. */
export async function previewReply(user: AccountUser, id: string, reply: 'accept' | 'decline' | 'confirm'): Promise<Done<TeamChallengeRow>> {
  if (!__DEV__) return deny('not_allowed', 'Development only.');
  const res = done(
    await updatePlayerRow(
      id,
      (r) => (reply === 'confirm' ? r.needsConfirm === 'them' : r.status === 'pending' && r.direction === 'sent'),
      (r) => (reply === 'accept' ? { ...r, status: 'accepted', needsConfirm: 'us' } : reply === 'decline' ? { ...r, status: 'declined', closedAt: Date.now() } : { ...r, needsConfirm: undefined }),
    ),
  );
  if (res.ok) {
    const n = res.row.opponent.name;
    const say = reply === 'accept' ? [`${n} accepted your challenge`, 'Confirm the match to make it final.'] : reply === 'decline' ? [`${n} declined your challenge`, 'You can challenge someone else.'] : ['Match confirmed', `${n} confirmed the match.`];
    notifyChallenge([user.id], say[0]!, say[1]!, link(id), reply === 'decline' ? 'info' : 'ok');
  }
  return res;
}
