/// <reference types="jest" />
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockPost = jest.fn();
jest.mock('@/api/client', () => ({ ...jest.requireActual('@/api/client'), organiseApi: { post: (...a: unknown[]) => mockPost(...a) } }));
import { tokenStore } from '@/api/tokens';
import { OfflineError } from '@/data/DataService';
import { DEMO_TOKEN, DEMO_USER } from '@/mocks/demoUser';
import { organiseServer } from '@/organise/server';
import { bindOrganiseSession, organise } from '@/services/organise';

const EKM = { id: 'trn_real1', name: 'EKM BLAST' };
const asked = () => mockPost.mock.calls.map(([path]) => path as string);
beforeEach(() => {
  mockPost.mockReset();
  mockPost.mockImplementation(async (path: string) => (path.endsWith('publishedTournaments') ? [EKM] : []));
});
const login = (token: string | null, who: { id: string; name: string } | null) => {
  jest.spyOn(tokenStore, 'peekAccess').mockReturnValue(token);
  bindOrganiseSession(who);
};

/** The sample-data branch shows the server's tournaments and the sample ones together, without mixing where they are kept. */
describe('sample data beside the Organise server', () => {
  it('lists both, and still the samples when the server is off', async () => {
    login(null, null);
    const names = (await organise.publishedTournaments()).map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['EKM BLAST', 'KCC Monsoon T10 Cup']));
    mockPost.mockRejectedValue(new OfflineError());
    expect((await organise.publishedTournaments()).map((t) => t.name)).toContain('KCC Monsoon T10 Cup');
  });
  it('a sample tournament opens from the phone, a real one from the server', async () => {
    login(null, null);
    const sample = Object.values(organiseServer.store.data.tournaments).find((t) => t.basics.name === 'KCC Monsoon T10 Cup')!;
    expect((await organise.publicTournament(sample.id)).basics.name).toBe('KCC Monsoon T10 Cup');
    expect(asked()).toEqual([]);
    await organise.publicTournament(EKM.id);
    expect(asked()).toEqual(['/organise/publicTournament']);
  });
  it('the sample player organises on the phone and never asks the server as someone', async () => {
    login(DEMO_TOKEN, { id: DEMO_USER.id, name: DEMO_USER.name });
    expect((await organise.listOrgTournaments()).length).toBeGreaterThan(3);
    expect(asked()).toEqual([]);
  });
  it('a real player organises on the server', async () => {
    login('a.b.c', { id: 'MM_real', name: 'Real' });
    expect(await organise.listOrgTournaments()).toEqual([]);
    expect(asked()).toEqual(['/organise/listOrgTournaments']);
  });
});
