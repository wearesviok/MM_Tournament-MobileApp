import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Award } from '@/account/awards';
import type { Club } from '@/account/clubs';
import { aroundMe } from '@/account/challenges';
import type { Payment } from '@/account/payments';
import { addDays, dayKey, type AccountRecord } from '@/account/report';
import type { TournamentEntry } from '@/account/lists';
import { asPlayer, loadAccountData, respond, type AccountUser } from '@/services/account';
import { squads } from '@/services/squads';
import { myTeams, topTeams, type RankedTeamRow, type TeamChallengeRow } from '@/services/teamChallenges';
import { myUpcoming } from '@/services/tournaments';
import type { FollowLists, FriendLists, Invitation, MyRanking, PlayerProfile, SquadCard, UserLite } from '@/squad/types';

/** Data for the My Account pages added in P1 and P2. One function per request, so a real endpoint can replace each. */

const EMPTY: AccountRecord = { matches: [], upcoming: [], tournaments: [], awards: [] };
const ACTIVE_LEAD = ['admin', 'captain'];

// ---------- My Performance ----------
export type PerformanceData = { record: AccountRecord; sports: string[]; rankings: MyRanking[]; rankingShown: boolean };
export const loadPerformance = (user: AccountUser): Promise<PerformanceData> => {
  const mine = user.sports.map((s) => s.sport);
  return respond(
    async () => {
      const [{ record }, rankings, me] = await Promise.all([loadAccountData(user), asPlayer(user).then(() => squads.myRankings()), asPlayer(user).then(() => squads.getPlayer(user.id))]);
      // The player's own sports first, then any other they have results in.
      const played = [...new Set(record.matches.map((m) => m.sport))].filter((s) => !mine.includes(s));
      return { record, sports: [...mine, ...played], rankings, rankingShown: me.privacy?.showStats ?? true };
    },
    () => ({ record: EMPTY, sports: mine, rankings: [], rankingShown: true }),
  );
};

// ---------- Achievements & Awards ----------
export type AwardsData = { record: AccountRecord; awards: Award[]; entries: TournamentEntry[]; leads: boolean };
export const loadAwards = (user: AccountUser): Promise<AwardsData> =>
  respond(
    async () => {
      const [data, mine] = await Promise.all([loadAccountData(user), asPlayer(user).then(() => squads.mySquads())]);
      return { record: data.record, awards: data.awards, entries: data.entries, leads: mine.squads.some((s) => ACTIVE_LEAD.includes(s.my.role ?? '')) };
    },
    () => ({ record: EMPTY, awards: [], entries: [], leads: false }),
  );

// ---------- My Teams & Clubs ----------
export type TeamRow = { squad: SquadCard & { position: string | null }; /** First three members. */ faces: UserLite[]; canManage: boolean; /** The admin must hand over before leaving (others are still in). */ mustHandOver: boolean };
export type TeamsData = { invitations: Invitation[]; teams: TeamRow[]; clubs: Club[] };
const clubsKey = (id: string) => `mm.clubs.v1:${id}`;
const readClubs = async (id: string): Promise<Club[]> => {
  const raw = await AsyncStorage.getItem(clubsKey(id)).catch(() => null);
  return raw ? (JSON.parse(raw) as Club[]) : [];
};
export const loadTeams = (user: AccountUser): Promise<TeamsData> =>
  respond(
    async () => {
      await asPlayer(user);
      const [mine, clubs] = await Promise.all([squads.mySquads(), readClubs(user.id)]);
      const teams = await Promise.all(
        mine.squads.map(async (squad): Promise<TeamRow> => {
          const d = await squads.getSquad(squad.id);
          return { squad, faces: (d.memberList ?? []).slice(0, 3).map(({ id, name, initials, avatar }) => ({ id, name, initials, avatar })), canManage: d.can.manage, mustHandOver: squad.my.role === 'admin' && squad.members > 1 };
        }),
      );
      return { invitations: mine.invitations, teams, clubs };
    },
    () => ({ invitations: [], teams: [], clubs: [] }),
  );
/** TODO(api): PUT /me/clubs. Added by the player, so nothing official reads them. */
export const saveClubs = (user: AccountUser, list: Club[]) => AsyncStorage.setItem(clubsKey(user.id), JSON.stringify(list));

// ---------- My Challenges ----------
export type ChallengesData = { record: AccountRecord; rows: TeamChallengeRow[]; ranking: { sport: string; around: RankedTeamRow[] } | null };
export const loadChallenges = (user: AccountUser): Promise<ChallengesData> =>
  respond(
    async () => {
      const [data, teams] = await Promise.all([loadAccountData(user), myTeams()]);
      // The team in the player's first sport that has one.
      const order = user.sports.map((s) => s.sport);
      const team = [...teams].sort((a, b) => (order.indexOf(a.sport) + 1 || 99) - (order.indexOf(b.sport) + 1 || 99))[0];
      const around = team ? aroundMe(await topTeams(team.sport, { withinKm: null, season: 'season', level: null })) : [];
      return { record: data.record, rows: data.challenges, ranking: team && around.length ? { sport: team.sport, around } : null };
    },
    () => ({ record: EMPTY, rows: [], ranking: null }),
  );

// ---------- Social & Connections ----------
export type SocialData = { friends: FriendLists; follows: FollowLists; publicProfile: boolean };
export const loadSocial = (user: AccountUser): Promise<SocialData> =>
  respond(
    async () => {
      await asPlayer(user);
      const [friends, follows, me] = await Promise.all([squads.listFriends(), squads.listFollows(), squads.getPlayer(user.id)]);
      return { friends, follows, publicProfile: me.privacy?.profile === 'public' };
    },
    () => ({ friends: { incoming: [], sent: [], friends: [] }, follows: { followers: [], following: [] }, publicProfile: true }),
  );
/** What someone who is not connected sees (wrapped, so "nothing" can be told apart from "not loaded"). */
export const loadPublicProfile = (user: AccountUser): Promise<{ profile: PlayerProfile | null }> =>
  respond(async () => {
    await asPlayer(user);
    return { profile: await squads.myPublicProfile() };
  });

// ---------- Payments & Transactions ----------
/**
 * No payment provider is connected yet, so production has nothing to show. Development sample: the entry fees of the
 * sample registrations plus one of each other state. TODO(api): GET /me/payments.
 */
export const loadPayments = (): Promise<Payment[]> =>
  respond(
    async () => {
      if (!__DEV__) return [];
      const today = dayKey(new Date());
      const ago = (n: number) => addDays(today, -n);
      const known: Record<string, string> = { 'MM-SHO-0098': ago(7), 'MM-VHT-0112': ago(4) };
      const regs = (await myUpcoming()).filter((r) => r.paid && r.amount > 0 && r.status !== 'cancelled');
      return [
        ...regs.map((r): Payment => ({
          id: r.registrationId,
          reference: `PAY-${r.registrationId}`,
          title: r.tournament.name,
          tournamentId: r.tournamentId,
          date: known[r.registrationId] ?? null,
          amount: r.amount * 100,
          method: 'upi',
          status: 'paid',
        })),
        { id: 'p-hold', reference: 'PAY-MM-KFC-0208', title: 'Kochi Fives Cup', date: ago(2), amount: 50000, method: 'upi', status: 'on_hold' },
        { id: 'p-failed', reference: 'PAY-MM-PNL-0077', title: 'Palarivattom Night League', date: ago(9), amount: 120000, method: 'card', status: 'failed' },
        {
          id: 'p-refund',
          reference: 'PAY-MM-VYO-0031',
          title: 'Vypin Open',
          date: ago(16),
          amount: 40000,
          method: 'card',
          status: 'refunded',
          refund: { amount: 40000, reason: 'withdrew', asked: ago(5), sent: ago(4) },
        },
      ];
    },
    () => [],
  );
