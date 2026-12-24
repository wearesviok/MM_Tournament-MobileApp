import AsyncStorage from '@react-native-async-storage/async-storage';
import { tournamentApi, usersApi } from '@/api/client';
import { readRecord, writeRecord } from '@/services/records';
import { type AccountSettings, defaultSettings, type Dob, type Gender, type Guardian, isMinor, type PersonalInfo, profileFilled, shareIdentity, type SkillLevel, type SportEntry, type SportsProfile } from '@/account/details';
import type { ActivityItem, Certificate, TournamentEntry } from '@/account/lists';
import type { AccountOverview, AccountRole, Verification } from '@/account/model';
import { allAwards, type Award } from '@/account/awards';
import { toAnswer } from '@/account/challenges';
import { dayKey, type AccountRecord, type PlayerMatch, type ScheduledMatch } from '@/account/report';
import { en } from '@/i18n/en';
import { arrangeTournaments } from '@/organise/rules';
import type { OrgTournamentSummary } from '@/organise/types';
import { organise } from '@/services/organise';
import { bindSquadSession, forgetMySquadData, squadIdentity, squads, squadsIsRemote } from '@/services/squads';
import { allMyTeamChallenges, canManageResult, groundById, myTeams, type TeamChallengeRow } from '@/services/teamChallenges';
import { myCompleted, myUpcoming } from '@/services/tournaments';
import type { MyResult } from '@/squad/types';

/**
 * My Account data, in the shape the real `GET /me/account` will return (TODO(api)): the player's own (for now empty)
 * record. The last good answer is kept on the phone so the page still shows it offline.
 */

export type AccountUser = {
  id: string;
  mmId: string;
  name: string;
  photo?: string;
  /** Set for a built-in avatar, initials or a cut-out picture. */
  avatar?: object;
  phone?: string;
  dob?: Dob;
  gender?: Gender;
  verified: boolean;
  sports: { sport: string; position?: string }[];
  skills?: { sport: string; level: string }[];
};
/** `savedAt`: when the copy shown offline was saved. */
export type AccountLoad = { data: AccountOverview; stale: boolean; savedAt?: number };

const cacheKey = (userId: string) => `mm.account.v5:${userId}`;
const ROLE_KEY = 'mm.account.role.v1';

async function rolesFor(): Promise<AccountRole[]> {
  // Organiser only when the account holds an organiser account (the organise server checks each action again).
  const orgs = await organise.organiserAccounts().catch(() => []);
  return orgs.length ? ['player', 'organiser'] : ['player'];
}

/** Makes every Squad call run as this player, and puts their saved privacy settings in force. */
const hydrated = new Set<string>();
export async function asPlayer(user: AccountUser) {
  bindSquadSession(squadIdentity(user));
  // A real server keeps these; the in-app one starts fresh on every launch.
  if (squadsIsRemote || hydrated.has(user.id)) return;
  hydrated.add(user.id);
  const raw = await AsyncStorage.getItem(settingsKey(user.id)).catch(() => null);
  if (!raw) return;
  const saved = JSON.parse(raw) as Partial<AccountSettings>;
  await squads
    .updateMyProfile({ privacy: { ...(saved.publicProfile === undefined ? {} : { profile: saved.publicProfile ? 'public' : 'members' }), ...(saved.showRanking === undefined ? {} : { showStats: saved.showRanking }) } })
    .catch(() => {});
}

const localTime = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const playerMatch = (r: MyResult): PlayerMatch => {
  const at = new Date(r.playedAt);
  return {
    id: r.id,
    date: dayKey(at),
    time: localTime(at),
    sport: r.sport,
    source: r.source,
    opponent: r.opponent,
    outcome: r.outcome === 'draw' ? 'drawn' : r.outcome,
    verified: r.status === 'verified',
    us: r.squadName ?? undefined,
    venue: r.venue ?? undefined,
    tournamentName: r.tournamentName ?? undefined,
    score: r.score || undefined,
    playerOfMatch: r.playerOfMatch || undefined,
    // Fed from Challenges as "<challenge id>:<player id>" (services/squads).
    challengeId: r.source === 'challenge' && r.externalId.includes(':') ? r.externalId.split(':')[0] : undefined,
  };
};

export type AccountData = { record: AccountRecord; entries: TournamentEntry[]; challenges: TeamChallengeRow[]; awards: Award[] };

/**
 * The player's one record: verified results from the Squad backend (squad matches and challenges), official tournament
 * finishes, and what is booked next. Every My Account page starts from this, so no two pages can disagree.
 */
/** A squad server keeps only squads, so there the results come from the tournament server, which keeps the challenges. */
const myResults = () => (squadsIsRemote ? tournamentApi.get<MyResult[]>('/me/results').catch(() => []) : squads.myResults());

export async function loadAccountData(user: AccountUser): Promise<AccountData> {
  await asPlayer(user);
  const [results, entries, challenges, teams] = await Promise.all([myResults(), tournamentEntries(), allMyTeamChallenges(), myTeams()]);
  const today = dayKey(new Date());
  const teamName = new Map(teams.map((x) => [String(x.id), x.name]));
  const matches = results.map(playerMatch);
  const booked: ScheduledMatch[] = challenges
    .filter((c) => c.category !== 'fitness' && (c.status === 'accepted' || c.status === 'match_day'))
    .map((c) => {
      const us = teamName.get(String(c.fromTeamId)) ?? user.name;
      const venue = groundById(c.groundId)?.name ?? c.place ?? '';
      return { id: c.id, challengeId: c.id, date: c.date, time: c.time, sport: c.sport, source: 'challenge', title: `${us} vs ${c.opponent.name}`, detail: venue, us, them: c.opponent.name, venue };
    });
  const tournamentsNext: ScheduledMatch[] = entries
    .filter((e) => e.status === 'approved' && e.startDate >= today)
    .map((e) => ({ id: e.id, tournamentId: e.tournamentId, date: e.startDate, sport: e.sport, source: 'tournament', title: e.name, detail: en.account.matches.opponentTbd, us: e.team ?? user.name }));
  const awards = allAwards({ matches }, entries);
  return {
    record: {
      matches,
      upcoming: [...booked, ...tournamentsNext].sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? ''))),
      tournaments: entries.filter((e) => e.status === 'completed').map((e) => ({ id: e.id, date: e.endDate })),
      awards: awards.map(({ id, date }) => ({ id, date })),
    },
    entries,
    challenges,
    awards,
  };
}

async function build(user: AccountUser): Promise<AccountOverview> {
  const sports = user.sports.map((s) => s.sport);
  await asPlayer(user);
  const [data, mine] = await Promise.all([loadAccountData(user), squads.mySquads()]);
  const personal = await readPersonal(user);
  return {
    mmId: user.mmId,
    name: user.name,
    photo: user.photo,
    roles: await rolesFor(),
    verification: personal.verification,
    profileFilled: profileFilled(personal, { picture: !!user.photo || !!user.avatar, sport: sports.length > 0 }),
    share: shareIdentity(personal, new Date()),
    sports,
    record: data.record,
    waiting: {
      teamInvites: mine.invitations.length,
      // Only ones this player may answer (captain or admin of the team, or their own).
      challengesToAnswer: data.challenges.filter((c) => toAnswer(c) && canManageResult(c)).length,
      // TODO(api): referees are not linked to an account yet, so the role never shows.
      refereeToAccept: 0,
    },
  };
}

/** GET /me/account. When it fails: the last saved copy (`stale: true`), or the error when there is none. */
export async function loadAccount(user: AccountUser): Promise<AccountLoad> {
  try {
    const data = await build(user);
    AsyncStorage.setItem(cacheKey(user.id), JSON.stringify({ at: Date.now(), data })).catch(() => {});
    return { data, stale: false };
  } catch (e) {
    const raw = await AsyncStorage.getItem(cacheKey(user.id)).catch(() => null);
    if (!raw) throw e;
    const saved = JSON.parse(raw) as { at: number; data: AccountOverview };
    return { data: saved.data, stale: true, savedAt: saved.at };
  }
}

/** The last role the player used (one account, several roles). */
export async function loadLastRole(): Promise<AccountRole | null> {
  const v = await AsyncStorage.getItem(ROLE_KEY).catch(() => null);
  return v === 'player' || v === 'organiser' || v === 'referee' ? v : null;
}
export const saveLastRole = (r: AccountRole) => AsyncStorage.setItem(ROLE_KEY, r).catch(() => {});

// ---------- Personal Information (private: GET /me/personal, never in public responses, logs or analytics) ----------
type PersonalExtras = Partial<Pick<PersonalInfo, 'email' | 'state' | 'district' | 'city' | 'bio' | 'guardian'>> & { emailVerified?: boolean };
const personalKey = (id: string) => `mm.personal.v1:${id}`;

async function readExtras(id: string): Promise<PersonalExtras> {
  return (await readRecord<PersonalExtras>('personal', personalKey(id))) ?? {};
}

async function readPersonal(user: AccountUser): Promise<PersonalInfo> {
  const x = await readExtras(user.id);
  const dob = user.dob ?? null;
  const phone = user.phone ?? null;
  const checked = user.verified;
  const verification: Verification = {
    mobile: { state: phone ? 'verified' : 'todo' },
    email: { state: x.email && x.emailVerified ? 'verified' : 'todo' },
    player: { state: checked ? 'verified' : 'todo' },
    age: { state: checked && dob ? 'verified' : 'todo' },
  };
  return {
    mmId: user.mmId,
    name: user.name,
    photo: user.photo,
    dob,
    gender: user.gender ?? null,
    phone,
    email: x.email ?? null,
    state: x.state ?? '',
    district: x.district ?? '',
    city: x.city ?? '',
    bio: x.bio ?? '',
    verification,
    guardian: x.guardian ?? null,
  };
}

export const loadPersonal = (user: AccountUser) => readPersonal(user);
/** Before a tournament entry: under 18 needs guardian consent. TODO(api): the server checks it too. */
export const entryPersonal = (user: AccountUser) => readPersonal(user);

/** PATCH /me/personal. A new email is saved unverified until its code is entered. */
export async function savePersonal(user: AccountUser, patch: PersonalExtras): Promise<void> {
  const cur = await readExtras(user.id);
  const next: PersonalExtras = { ...cur, ...patch };
  if (patch.email !== undefined && patch.email !== cur.email) next.emailVerified = false;
  await writeRecord('personal', personalKey(user.id), next);
}

/** Guardian details and consent (under 18). TODO(api): PUT /me/guardian. */
export async function saveGuardian(user: AccountUser, g: Guardian): Promise<void> {
  await savePersonal(user, { guardian: { ...g, consentOn: g.consent ? dayKey(new Date()) : undefined } });
}

// ---------- My Sports ----------
const sportsKey = (id: string) => `mm.sports.v1:${id}`;
const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced', 'professional'];
const asLevel = (l?: string): SkillLevel | undefined => (LEVELS.includes(l as SkillLevel) ? (l as SkillLevel) : undefined);

export async function loadSportsProfile(user: AccountUser): Promise<SportsProfile> {
  const saved = await readRecord<SportsProfile>('sports-profile', sportsKey(user.id));
  if (saved) return saved;
  const sports: SportEntry[] = user.sports.map((s) => ({ sport: s.sport, position: s.position, level: asLevel(user.skills?.find((k) => k.sport === s.sport)?.level) }));
  return { sports, availability: {}, places: [] };
}
export async function saveSportsProfile(user: AccountUser, p: SportsProfile): Promise<void> {
  await writeRecord('sports-profile', sportsKey(user.id), p);
}

// ---------- Settings & Privacy ----------
const settingsKey = (id: string) => `mm.settings.v1:${id}`;
/** Privacy lives on the Squad backend (it enforces it); the rest are this account's own switches. */
export async function loadSettings(user: AccountUser): Promise<AccountSettings> {
  await asPlayer(user);
    const [own, me, blocked] = await Promise.all([readRecord<Partial<AccountSettings>>('settings', settingsKey(user.id)), squads.getPlayer(user.id), squads.listBlocked()]);
    const base = defaultSettings(isMinor(user.dob ?? null, new Date()));
    const saved = own ?? {};
    return { ...base, ...saved, publicProfile: me.privacy?.profile === 'public', showRanking: me.privacy?.showStats ?? base.showRanking, blocked };
}
export async function saveSettings(user: AccountUser, s: AccountSettings): Promise<void> {
  await asPlayer(user);
  await squads.updateMyProfile({ privacy: { profile: s.publicProfile ? 'public' : 'members', showStats: s.showRanking } });
  const { blocked: _blocked, ...own } = s;
  void _blocked;
  await writeRecord('settings', settingsKey(user.id), own);
}

/** Deleting is asked for twice: a code goes to the player's number first. */
export async function sendDeleteCode(phone: string): Promise<string> {
  const e164 = phone.startsWith('+') ? phone : `+91${phone}`;
  return (await usersApi.post<{ requestId: string }>('/auth/otp/send', { phone: e164 }, { auth: 'none' })).requestId;
}
export async function deleteAccount(requestId: string, otp: string): Promise<void> {
  await usersApi.post('/me/delete', { requestId, otp });
  // The login is gone now; what the other servers hold about this player goes while the token still works.
  await Promise.allSettled([tournamentApi.delete('/me/data'), forgetMySquadData()]);
}
/** Logging in with the number switches it back on. */
export async function deactivateAccount(): Promise<void> {
  await usersApi.post('/me/deactivate');
}

// ---------- My Tournaments (GET /me/tournaments, player entries) ----------
const REG_REASON: Record<string, string> = {
  'squad-short': 'Add players to complete your squad',
  'partner-pending': 'Waiting for your partner to accept',
  waitlisted: 'On the waiting list',
};

export type MyTournamentsPage = { entries: TournamentEntry[]; organising: OrgTournamentSummary[] };
/** My Tournaments: the ones the player organises (any status, last one added first) and the ones they entered. */
export async function loadMyTournamentsPage(): Promise<MyTournamentsPage> {
  const [entries, organising] = await Promise.all([tournamentEntries(), organise.listOrgTournaments()]);
  return { entries, organising: arrangeTournaments(organising) };
}

async function tournamentEntries(): Promise<TournamentEntry[]> {
  const today = dayKey(new Date());
  const [upcoming, done, mine] = await Promise.all([
    myUpcoming().catch(() => []),
    myCompleted(0, 50)
      .then((r) => r.items)
      .catch(() => []),
    organise.myTournaments().catch(() => []),
  ]);
  const list: TournamentEntry[] = [];
  for (const r of upcoming) {
    const t = r.tournament;
    const end = t.endDate ?? t.startDate;
    list.push({
      id: r.registrationId,
      tournamentId: r.tournamentId,
      name: t.name,
      sport: t.sport,
      startDate: t.startDate,
      endDate: end,
      team: r.teamName ?? (r.playerName && r.playerName !== 'You' ? r.playerName : null),
      status: r.status === 'confirmed' ? 'approved' : r.status === 'cancelled' ? 'withdrawn' : 'pending',
      reason: REG_REASON[r.status],
      refund: r.status === 'cancelled' && r.refund ? `₹${r.refund}` : undefined,
      venue: t.venue.name,
      time: t.startTime,
      waitingOn: r.status === 'partner-pending' ? 'partner' : r.status === 'waitlisted' ? 'list' : undefined,
      ...(r.status === 'squad-short' ? { squad: { have: r.playersCount, need: r.squadMin }, inviteUrl: `https://meramaidaan.app/r/${r.registrationId}` } : {}),
    });
  }
  for (const c of done) {
    list.push({
      id: c.registrationId,
      tournamentId: c.tournament.id,
      name: c.tournament.name,
      sport: c.tournament.sport,
      startDate: c.tournament.endDate,
      endDate: c.tournament.endDate,
      team: c.teamName ?? null,
      status: 'completed',
      place: c.result.place,
      result: c.result.label.charAt(0) + c.result.label.slice(1).toLowerCase(),
      reason: c.result.summary,
    });
  }
  // Organise-run tournaments the player entered (the ones they organise are listed apart).
  for (const m of mine.filter((x) => x.role === 'player')) {
    if (list.some((e) => e.tournamentId === m.id)) continue;
    list.push({
      id: `org-${m.id}`,
      tournamentId: m.id,
      name: m.name,
      sport: m.sport,
      startDate: m.startDate,
      endDate: m.endDate,
      team: m.teamName,
      status: m.status === 'completed' || m.endDate < today ? 'completed' : m.status === 'registered' ? 'pending' : 'approved',
      reason: m.status === 'registered' ? 'Waiting for the organiser' : undefined,
    });
  }
  // Certificates the organiser issued, on the finished entry they belong to.
  const certs = await tournamentApi.get<(Certificate & { tournamentId: string })[]>('/me/certificates').catch(() => []);
  for (const e of list) {
    const c = e.status === 'completed' ? certs.find((x) => x.tournamentId === e.tournamentId) : undefined;
    if (c) e.certificate = { kind: c.kind, url: c.url };
  }
  return list;
}

// ---------- Notifications › Activity ----------
/** What the player did, newest first. */
export async function loadActivity(): Promise<ActivityItem[]> {
  return tournamentApi.get<ActivityItem[]>('/me/activity').catch(() => []);
}
