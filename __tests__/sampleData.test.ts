/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-secure-store', () => {
  const m = new Map<string, string>();
  return { getItemAsync: async (k: string) => m.get(k) ?? null, setItemAsync: async (k: string, v: string) => void m.set(k, v), deleteItemAsync: async (k: string) => void m.delete(k) };
});
import { usersApi } from '@/api/client';
import { data } from '@/data';
import { DEMO_CODE, DEMO_PHONE, DEMO_USER } from '@/mocks/demoUser';
import { loadAccountData } from '@/services/account';
import { loadPayments } from '@/services/accountPages';
import * as auth from '@/services/auth';
import { getChallengeHub } from '@/services/challenges';
import { commentsOf } from '@/services/comments';
import { bindOrganiseSession, organise, organiseIsRemote } from '@/services/organise';
import { listOpenChallenges } from '@/services/openChallenges';
import { bindSquadSession, squads } from '@/services/squads';
import { allMyTeamChallenges } from '@/services/teamChallenges';
import { AREA_CENTRES, listTournaments } from '@/services/tournaments';
import { getVenue, listVenues } from '@/services/venues';

const at = AREA_CENTRES.Kakkanad;
const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset().mockRejectedValue(new Error('no server'));
  globalThis.fetch = fetchMock as never;
});

describe('sample data, with no server running', () => {
  it('fills Home, tournaments, venues, comments and challenges', async () => {
    const home = await data.getHomeFeed('Kakkanad');
    for (const list of [home.live, home.promos, home.upcomingTournaments, home.nearYou, home.highlights, home.grounds]) expect(list?.length).toBeGreaterThan(0);
    expect((await data.listGroups()).length).toBeGreaterThan(0);
    expect((await listTournaments({ ...at, rangeKm: 50 })).items.length).toBeGreaterThan(0);
    const venues = await listVenues(at);
    expect(venues.length).toBeGreaterThan(0);
    expect(venues.map((v) => v.distanceKm)).toEqual(venues.map((v) => v.distanceKm).sort((a, b) => a! - b!));
    expect((await getVenue(venues[0]!.id, at)).name).toBe(venues[0]!.name);
    await expect(getVenue('nope', at)).rejects.toMatchObject({ status: 404 });
    expect(commentsOf(home.highlights[0]!.id).length).toBeGreaterThan(0);
    expect((await getChallengeHub()).opponents.length).toBeGreaterThan(0);
    expect((await listOpenChallenges()).length).toBeGreaterThan(0);
    expect((await allMyTeamChallenges()).length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('the demo player has squads, chats, organisations and a record', async () => {
    bindSquadSession({ id: DEMO_USER.id, name: DEMO_USER.name, minor: false, sports: ['cricket', 'football'] } as never);
    bindOrganiseSession(DEMO_USER);
    expect(organiseIsRemote).toBe(false);
    expect((await squads.mySquads()).squads.length).toBeGreaterThan(0);
    expect((await squads.listChats()).length).toBeGreaterThan(0);
    expect((await organise.listOrgTournaments()).length).toBeGreaterThan(0);
    const a = await loadAccountData(DEMO_USER);
    expect(a.entries.length).toBeGreaterThan(0);
    expect((await loadPayments()).length).toBeGreaterThan(0);
  });
});

describe('demo login', () => {
  it('works without a server, refuses a wrong code and logs out', async () => {
    expect(await auth.sendOtp(DEMO_PHONE)).toBe('sent');
    expect(await auth.verifyOtp(DEMO_PHONE, '000000')).toMatchObject({ ok: false, code: 'INVALID_OTP' });
    expect(await auth.hasStoredSession()).toBe(false);
    expect(await auth.verifyOtp(DEMO_PHONE, DEMO_CODE)).toMatchObject({ ok: true, profileComplete: true, user: { id: DEMO_USER.id } });
    expect((await auth.fetchMe())?.id).toBe(DEMO_USER.id);
    await auth.logoutKeepingLogin();
    expect((await auth.continueSavedLogin())?.id).toBe(DEMO_USER.id);
    expect((await auth.updateSkills([{ sport: 'badminton', level: 'beginner' }])).sports).toEqual([{ sport: 'badminton', position: undefined }]);
    expect(fetchMock).not.toHaveBeenCalled();

    // A real server never sees the demo login, and refusing it doesn't sign the player out.
    fetchMock.mockResolvedValue({ status: 401, text: async () => '{"error":{"code":"UNAUTHORIZED","message":"x"}}' });
    await expect(usersApi.get('/anything')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(await auth.hasStoredSession()).toBe(true);

    await auth.logout();
    expect(await auth.hasStoredSession()).toBe(false);
  });

  it('any other number still uses the real login server', async () => {
    await expect(auth.sendOtp('+919876543210')).rejects.toBeTruthy();
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/otp\/send$/);
  });
});
