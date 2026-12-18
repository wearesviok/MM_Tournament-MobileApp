import { dateRange, mergeMyTournaments, organiserRow, playerStatus, rowHref, rowSub, type MyTournamentRow } from '@/organise/myTournaments';
import { seedOrganise } from './fixtures/seedOrganise';
import { createOrganiseServer, type Ctx } from '@/organise/server/server';
import { createStore } from '@/organise/server/store';
import type { OrgTournamentSummary } from '@/organise/types';

const ARUN: Ctx = { userId: 'MM-482913', name: 'Arun Thomas' };
const CAPTAIN: Ctx = { userId: 'MM-50001', name: 'Kakkanad Strikers captain' };
const NOBODY: Ctx = { userId: 'MM-799999', name: 'New Person' };

const summary = (over: Partial<OrgTournamentSummary>): OrgTournamentSummary =>
  ({
    id: 't1',
    orgId: 'o1',
    status: 'draft',
    lastStep: 1,
    changesPendingReview: false,
    updatedAt: '2026-12-01T00:00:00Z',
    reviewNote: null,
    organiserKind: 'organisation',
    stage: null,
    name: 'Kochi Cup',
    sport: 'cricket',
    startDate: '2027-01-09',
    endDate: '2027-01-10',
    venueName: null,
    model: 'self',
    phase: null,
    orgName: 'KCC',
    ...over,
  }) as OrgTournamentSummary;
const row = (over: Partial<MyTournamentRow>): MyTournamentRow => ({
  id: 'x',
  name: 'X',
  role: 'organiser',
  teamName: null,
  sport: 'cricket',
  startDate: '2027-01-09',
  endDate: '2027-01-10',
  status: 'published',
  ...over,
});

describe('My tournaments · rows', () => {
  it('maps organiser statuses', () => {
    expect(organiserRow(summary({ status: 'draft' })).status).toBe('draft');
    expect(organiserRow(summary({ status: 'under_review' })).status).toBe('in_review');
    expect(organiserRow(summary({ status: 'changes_required' })).status).toBe('needs_changes');
    expect(organiserRow(summary({ status: 'published', phase: 'live' })).status).toBe('live');
    expect(organiserRow(summary({ status: 'published', phase: 'registration_open' })).status).toBe('published');
    expect(organiserRow(summary({ status: 'under_review', organiserKind: 'individual', stage: 'quotation_sent' })).status).toBe('quotation_sent');
    expect(organiserRow(summary({ status: 'approved', organiserKind: 'individual', stage: 'confirmed' })).status).toBe('confirmed');
  });

  it('player rows are registered, confirmed, live or completed by date', () => {
    expect(playerStatus(false, '2027-01-09', '2027-01-10', '2026-12-14')).toBe('registered');
    expect(playerStatus(true, '2027-01-09', '2027-01-10', '2026-12-14')).toBe('confirmed');
    expect(playerStatus(true, '2027-01-09', '2027-01-10', '2027-01-09')).toBe('live');
    expect(playerStatus(true, '2027-01-09', '2027-01-10', '2027-01-11')).toBe('completed');
  });

  it('orders live and upcoming first, then in review, then drafts, then completed; one row per tournament', () => {
    const list = mergeMyTournaments(
      [
        row({ id: 'd', status: 'draft' }),
        row({ id: 'r', status: 'in_review' }),
        row({ id: 'c', status: 'completed' }),
        row({ id: 'p', status: 'published', startDate: '2027-02-01' }),
      ],
      [
        row({ id: 'l', role: 'player', status: 'live' }),
        row({ id: 'u', role: 'player', status: 'registered', startDate: '2027-01-05' }),
        row({ id: 'p', role: 'player', status: 'confirmed' }),
      ],
    );
    expect(list.map((r) => r.id)).toEqual(['l', 'u', 'p', 'r', 'd', 'c']);
    expect(list.find((r) => r.id === 'p')?.role).toBe('organiser');
  });

  it('sub-lines and where a row opens', () => {
    expect(dateRange('2027-01-09', '2027-01-10')).toBe('9–10 Jan');
    expect(dateRange('2027-01-30', '2027-02-02')).toBe('30 Jan – 2 Feb');
    expect(rowSub(row({}))).toBe('Organising · 9–10 Jan');
    expect(rowSub(row({ status: 'draft' }))).toBe('Organising · draft');
    expect(rowSub(row({ role: 'player', teamName: 'Kakkanad Strikers' }))).toBe('Playing · Kakkanad Strikers');
    expect(rowHref(row({ status: 'draft', id: 'd1' }))).toEqual({ pathname: '/organise/new', params: { id: 'd1' } });
    expect(rowHref(row({ id: 'o1' }))).toEqual({ pathname: '/organise/tournament/[id]', params: { id: 'o1' } });
    expect(rowHref(row({ role: 'player', id: 'p1' }))).toEqual({ pathname: '/tournament/[id]', params: { id: 'p1' } });
  });
});

describe('GET /me/tournaments', () => {
  async function setup() {
    const server = createOrganiseServer({ store: createStore({ now: () => new Date(2026, 11, 13, 10).getTime() }) });
    await seedOrganise(server);
    return server;
  }

  it('lists what an organiser runs, most relevant first', async () => {
    const server = await setup();
    const rows = await server.myTournaments(ARUN);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.role === 'organiser')).toBe(true);
    expect(rows[0]!.status).toBe('live');
    expect(rows.findIndex((r) => r.status === 'draft')).toBeGreaterThan(rows.findIndex((r) => r.status === 'in_review'));
  });

  it('lists the team a captain plays for', async () => {
    const server = await setup();
    const rows = await server.myTournaments(CAPTAIN);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ role: 'player', teamName: 'Kakkanad Strikers', status: 'confirmed' });
  });

  it('is empty for someone with no tournaments', async () => {
    const server = await setup();
    expect(await server.myTournaments(NOBODY)).toEqual([]);
  });
});
