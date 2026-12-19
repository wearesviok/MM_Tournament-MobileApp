/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { data } from '@/data';
import { deactivateAccount, deleteAccount, loadAccountData, loadActivity, loadPersonal } from '@/services/account';
import { loadPayments } from '@/services/accountPages';
import { bindFitnessUser, getFitness } from '@/services/fitnessChallenges';
import { createOpenChallenge, listOpenChallenges } from '@/services/openChallenges';
import { organise } from '@/services/organise';
import { sendPlayerChallenge } from '@/services/playerChallenges';
import { squads } from '@/services/squads';
import * as challenges from '@/services/challenges';
import { actionErrorMessage, NotConnectedError } from '@/services/notConnected';
import * as team from '@/services/teamChallenges';
import * as tournaments from '@/services/tournaments';

const any = {} as never;

/** Pages that aren't connected to the backend yet: no made-up data, and no pretend success. */
describe('not connected yet', () => {
  it('reads are empty', async () => {
    const feed = await data.getHomeFeed('Kakkanad');
    expect([feed.live, feed.promos, feed.upcomingTournaments, feed.nearYou, feed.highlights, feed.grounds]).toEqual([[], [], [], [], [], []]);
    expect(await data.getHomeStats('Kakkanad')).toEqual({});
    expect(await data.listGroups()).toEqual([]);
    expect((await tournaments.listTournaments({ lat: 0, lng: 0, rangeKm: 50 })).items).toEqual([]);
    expect(await tournaments.myUpcoming()).toEqual([]);
    expect(await challenges.getChallengeHub()).toEqual({ needsYou: [], opponents: [], openNearby: [], openTotal: 0 });
    expect(challenges.GROUNDS).toEqual([]);
    expect(await team.allMyTeamChallenges()).toEqual([]);
    expect(await team.topTeams('cricket', team.DEFAULT_FILTERS)).toEqual([]);
    expect(await team.myTeams()).toEqual([]);
  });

  it('actions fail instead of pretending to work', async () => {
    const actions: (() => Promise<unknown>)[] = [
      () => tournaments.createTeam(any),
      () => tournaments.registerTournament(any),
      () => tournaments.startPayment(any),
      () => tournaments.confirmPayment('r'),
      () => challenges.sendChallenge(any),
      () => challenges.createChallenge(any),
      () => challenges.takeOpen('o'),
      () => team.sendTeamChallenge(any),
    ];
    for (const a of actions) await expect(a()).rejects.toBeInstanceOf(NotConnectedError);
    expect(await team.acceptTeamChallenge('c')).toMatchObject({ ok: false });
    expect(await team.confirmResult('c')).toMatchObject({ ok: false });
  });

  it('player, open and fitness challenges, squads, organisers and account pages start empty', async () => {
    const user = { id: 'usr_1', name: 'Asha Rao', verified: true, sports: [], dob: { dd: '02', mm: '04', yyyy: '1995' } };
    await bindFitnessUser(user);
    expect(getFitness().challenges).toEqual([]);
    expect(await listOpenChallenges()).toEqual([]);
    expect(await sendPlayerChallenge(user, any)).toMatchObject({ ok: false, message: new NotConnectedError().message });
    expect(await createOpenChallenge(user, any)).toMatchObject({ ok: false, message: new NotConnectedError().message });
    const a = await loadAccountData(user);
    expect([a.record.matches, a.entries, a.challenges, a.awards]).toEqual([[], [], [], []]);
    expect(await squads.mySquads()).toMatchObject({ squads: [], invitations: [] });
    expect((await squads.listSquads()).items).toEqual([]);
    expect((await squads.listFriends()).friends).toEqual([]);
    expect(await organise.publishedTournaments()).toEqual([]);
    expect(await loadPayments()).toEqual([]);
    expect(await loadActivity()).toEqual([]);
    expect(await loadPersonal(user)).toMatchObject({ phone: null, email: null, gender: null, bio: '' });
    await expect(deleteAccount()).rejects.toBeInstanceOf(NotConnectedError);
    await expect(deactivateAccount()).rejects.toBeInstanceOf(NotConnectedError);
  });

  it('the toast says it is coming soon, and nothing internal for other errors', () => {
    expect(actionErrorMessage(new NotConnectedError())).toMatch(/coming soon/);
    expect(actionErrorMessage(new Error('TypeError: x'))).toBe('Something went wrong. Please try again.');
  });
});
