/// <reference types="jest" />
import {
  acceptTeamChallenge, allMyTeamChallenges, challengeById, confirmResult, disputeResult, enterResult, groundById, groundsAt, loadGrounds, myTeams,
  myTeamById, rankedTeam, removeTeamChallenge, searchTeams, sendTeamChallenge, topTeams, withdrawFromMatch, DEFAULT_FILTERS, type TeamChallengeRow,
} from '@/services/teamChallenges';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const fetchMock = jest.fn();
const reply = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce({ status, headers: { get: () => null }, text: async () => JSON.stringify(body) });
const ok = (d: unknown) => reply(200, { data: d });
const asked = (i = 0) => ({ url: String(fetchMock.mock.calls[i][0]), method: fetchMock.mock.calls[i][1].method, body: fetchMock.mock.calls[i][1].body });

const team = { id: 'tem_1', name: 'Strikers', short: 'Strikers', initials: 'ST', sport: 'cricket', role: 'captain' };
const row = (over: Partial<TeamChallengeRow> = {}) => ({
  id: 'chl_1', opponent: { id: 'tem_2', name: 'Eagles', short: 'Eagles', initials: 'EA' }, sport: 'cricket', status: 'pending', date: '2099-01-02', time: '07:00', groundId: 'gnd_1',
  venue: { name: 'Hub Ground', area: 'Vyttila', lat: 9.9, lng: 76.3 }, createdAt: 1, direction: 'received', fromTeamId: 'tem_1', toTeamId: 'tem_2', category: 'team', pointsWin: 30, pointsLoss: 10, ...over,
});
const history = (...rows: object[]) => ok({ months: [{ data: rows }], total: rows.length });

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as never;
});

describe('team challenges on the server', () => {
  it('knows my teams and my role in them', async () => {
    ok([team]);
    expect(await myTeams()).toEqual([team]);
    expect(asked().url).toMatch(/\/v1\/me\/teams$/);
    expect(myTeamById('tem_1')?.role).toBe('captain');
  });

  it('lists my challenges with their grounds', async () => {
    history(row());
    const [r] = await allMyTeamChallenges();
    expect(r).toMatchObject({ id: 'chl_1', status: 'pending', pointsWin: 30 });
    expect(asked().url).toMatch(/\/me\/challenges\/history\?limit=200/);
    expect(groundById('gnd_1')?.name).toBe('Hub Ground');
  });

  it('opens one that is not in the history', async () => {
    history();
    ok({ row: row({ id: 'chl_9' }) });
    expect((await challengeById('chl_9'))?.id).toBe('chl_9');
    expect(asked(1).url).toMatch(/\/challenges\/chl_9$/);
  });

  it('ranks, searches and shows one team', async () => {
    const ranked = { id: 'tem_2', name: 'Eagles', short: 'Eagles', initials: 'EA', sport: 'cricket', code: 'MM-1', level: 'intermediate', points: 40, w: 1, l: 0, rank: 1, distanceKm: null, mine: false, usual: [] };
    ok([ranked]);
    expect((await topTeams('cricket', DEFAULT_FILTERS, { lat: 10, lng: 76 }))[0]).toMatchObject({ id: 'tem_2', points: 40 });
    expect(asked().url).toMatch(/\/rankings\/teams\?sport=cricket&withinKm=10&season=season&lat=10&lng=76$/);
    ok([ranked]);
    expect((await searchTeams('eag'))[0]!.id).toBe('tem_2');
    expect(await searchTeams('e')).toEqual([]);
    ok({ id: 'tem_2', sport: 'cricket' });
    ok([ranked]);
    expect((await rankedTeam('tem_2'))?.rank).toBe(1);
  });

  it('offers the grounds free at that time', async () => {
    ok([{ id: 'gnd_2', name: 'Turf', kind: 'Turf', area: 'Kaloor', rating: 4, free: true, lat: 10, lng: 76 }]);
    expect(groundsAt('cricket', '2099-01-02', '07:00')).toEqual([]);
    await loadGrounds('cricket', '2099-01-02', '07:00');
    expect(groundsAt('cricket', '2099-01-02', '07:00').map((g) => g.id)).toEqual(['gnd_2']);
    expect(groundById('gnd_2')?.name).toBe('Turf');
    expect(asked().url).toMatch(/\/grounds\/availability\?sport=cricket&date=2099-01-02&time=07(%3A|:)00$/);
  });

  it('sends a challenge', async () => {
    reply(201, { data: row({ id: 'chl_2', direction: 'sent' }) });
    const r = await sendTeamChallenge({ fromTeamId: 'tem_1', opponent: { id: 'tem_2' } as never, sport: 'cricket', date: '2099-01-02', time: '07:00', groundId: 'gnd_1' });
    expect(r.id).toBe('chl_2');
    expect(asked()).toMatchObject({ method: 'POST', url: expect.stringMatching(/\/teams\/tem_1\/challenges$/) });
    expect(JSON.parse(asked().body)).toEqual({ opponentId: 'tem_2', date: '2099-01-02', time: '07:00', groundId: 'gnd_1' });
  });

  it.each([
    ['accept', () => acceptTeamChallenge('chl_1'), /\/challenges\/chl_1\/accept$/, undefined],
    ['withdraw', () => withdrawFromMatch('chl_1'), /\/challenges\/chl_1\/withdraw$/, undefined],
    ['enter a result', () => enterResult('chl_1', { us: 3, them: 1 }), /\/challenges\/chl_1\/result$/, { us: 3, them: 1 }],
    ['confirm', () => confirmResult('chl_1'), /\/challenges\/chl_1\/result\/confirm$/, undefined],
    ['dispute', () => disputeResult('chl_1', ' wrong '), /\/challenges\/chl_1\/result\/dispute$/, { reason: 'wrong' }],
  ])('can %s', async (_, act, url, body) => {
    ok({ row: row({ status: 'accepted' }) });
    expect(await act()).toMatchObject({ ok: true, row: { id: 'chl_1' } });
    expect(asked().url).toMatch(url as RegExp);
    if (body) expect(JSON.parse(asked().body)).toEqual(body);
  });

  it('says why an answer was refused', async () => {
    reply(409, { error: { code: 'CONFLICT', message: 'x' } });
    expect(await acceptTeamChallenge('chl_1')).toMatchObject({ ok: false, reason: 'changed' });
    reply(403, { error: { code: 'FORBIDDEN', message: 'x' } });
    expect(await acceptTeamChallenge('chl_1')).toMatchObject({ ok: false, reason: 'not-allowed' });
  });

  it('takes back a challenge I sent', async () => {
    history(row({ id: 'chl_3', direction: 'sent' }));
    ok([team]);
    ok({ row: row({ id: 'chl_3', status: 'removed', direction: 'sent' }) });
    expect(await removeTeamChallenge('chl_3')).toMatchObject({ ok: true, row: { status: 'removed' } });
    expect(asked(2).url).toMatch(/\/challenges\/chl_3\/withdraw$/);
  });
});
