import { challengeFromApi, type ApiChallenge } from '@/api/mappers/challenges';

const base = (over: Partial<ApiChallenge> = {}): ApiChallenge => ({
  id: 'c1', title: 'Friendly', sport: 'cricket', format: 'T10', level: 'advanced', status: 'open', date: '2026-12-10', time: '07:00',
  venue: { name: 'Turf', area: 'Kakkanad', lat: 10, lng: 76 },
  challenger: { id: 't1', name: 'Eagles', initials: 'EE', color: '#000', kind: 'team' }, mine: false, ...over,
});

describe('challengeFromApi', () => {
  it('passes the known statuses through', () => {
    for (const s of ['open', 'pending', 'upcoming', 'completed'] as const) expect(challengeFromApi(base({ status: s }))?.status).toBe(s);
  });
  it('disputed becomes upcoming with resultState', () => {
    const c = challengeFromApi(base({ status: 'disputed' }));
    expect(c?.status).toBe('upcoming');
    expect(c?.resultState).toBe('disputed');
  });
  it('declined, cancelled, expired and unknown are dropped', () => {
    for (const s of ['declined', 'cancelled', 'expired', 'weird']) expect(challengeFromApi(base({ status: s }))).toBeNull();
  });
  it('an unknown level becomes intermediate', () => {
    expect(challengeFromApi(base({ level: 'elite' }))?.level).toBe('intermediate');
    expect(challengeFromApi(base({ level: 'beginner' }))?.level).toBe('beginner');
  });
});
