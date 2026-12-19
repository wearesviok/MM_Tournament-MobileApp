import { OFFICIAL_ROLE_SERVICE, officialById, OFFICIALS, sportConfig, type ComplaintStatus, type OfficialRole, type OrgPermission, type OrgRole } from '../config';
import { generateFixtures, matchCode, nextKnockout, pointsTable } from '../ops';
import { phaseOf } from '../rules';
import type {
  AppNotification,
  AuditEntry,
  Complaint,
  Entry,
  EntryInput,
  Match,
  MatchUpdate,
  MediaItem,
  MyEntry,
  OpsView,
  OrgDashboard,
  Organisation,
  OrgTournament,
  OrgTournamentView,
  PublicTournament,
  ResultInput,
  ServiceRequest,
  TournamentAnalytics,
  FileRef,
} from '../types';
import { OrganiseError } from './errors';
import type { StoreData } from './store';
import type { Ctx } from './server';

/** What the operations endpoints borrow from the core server (access checks, audit, ids, clock). */
export type OpsDeps = {
  s: () => StoreData;
  iso: () => string;
  today: () => string;
  id: (prefix: string) => string;
  trim: (v: unknown, max?: number) => string;
  requireUser: (ctx: Ctx) => { id: string; name: string };
  requireAdmin: (ctx: Ctx) => { id: string; name: string };
  isAdmin: (ctx: Ctx) => boolean;
  requirePerm: (ctx: Ctx, orgId: string, p: OrgPermission) => { u: { id: string; name: string }; role: OrgRole };
  viewOrg: (ctx: Ctx, orgId: string) => { u: { id: string; name: string }; o: Organisation; role: OrgRole | null };
  tournamentOr404: (tid: string) => OrgTournament;
  tournamentView: (t: OrgTournament, role: OrgRole | null) => OrgTournamentView;
  audit: (ctx: Ctx, entity: AuditEntry['entity'], entityId: string, action: string, note?: string | null, changes?: AuditEntry['changes']) => void;
  changed: <T>(x: T) => T;
  notify: (userIds: string[], title: string, body: string, link?: string | null) => void;
  checkFile: (f: FileRef | null, kind: 'document' | 'image') => FileRef | null;
  /** Organisation-run tournaments: members allowed to create. MM-run ones (MM Organised, MM Managed): MM Admin only. */
  requireOperator: (ctx: Ctx, t: OrgTournament) => { u: { id: string; name: string } };
  /** May see the tournament's own screens (organisers, the individual organiser, MM). */
  viewTournament: (ctx: Ctx, t: OrgTournament) => { role: OrgRole | null };
  canView: (ctx: Ctx, t: OrgTournament) => boolean;
  /** The organiser as players see it (an organisation, or Mera Maidaan for MM Managed tournaments). */
  organiserCard: (t: OrgTournament) => PublicTournament['org'];
  /** Who hears about registrations and withdrawals. */
  peopleOf: (t: OrgTournament) => string[];
  isPublic: (t: OrgTournament) => boolean;
};

const clone = <T>(x: T): T => structuredClone(x);
const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

export function createOperations(d: OpsDeps) {
  const { s, iso, today, id, trim, requireUser, requireAdmin, viewOrg, tournamentOr404, audit, changed, notify } = d;

  const entriesOf = (tid: string) =>
    Object.values(s().entries)
      .filter((e) => e.tournamentId === tid)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const approvedOf = (tid: string) => entriesOf(tid).filter((e) => e.status === 'approved');
  const matchesOf = (tid: string) =>
    Object.values(s().matches)
      .filter((m) => m.tournamentId === tid)
      .sort((a, b) => a.code.localeCompare(b.code));
  const tableOf = (t: OrgTournament) => pointsTable(t.basics.sport, approvedOf(t.id), matchesOf(t.id));
  const entryOr404 = (eid: string) => {
    const e = s().entries[eid];
    if (!e) throw new OrganiseError('NOT_FOUND', 'Registration not found.');
    return e;
  };
  const matchOr404 = (tid: string, mid: string) => {
    const m = s().matches[mid];
    if (!m || m.tournamentId !== tid) throw new OrganiseError('NOT_FOUND', 'Match not found.');
    return m;
  };
  const { isPublic } = d;
  const requirePublished = (t: OrgTournament) => {
    if (t.status !== 'published') throw new OrganiseError('INVALID_STATUS', 'Publish the tournament first.');
  };
  const captains = (tid: string, ids?: (string | null)[]) =>
    approvedOf(tid)
      .filter((e) => !ids || ids.includes(e.id))
      .map((e) => e.captainId);
  const link = (tid: string) => `/tournament/${tid}`;

  /** Squad size rules: team entries field at least the players on the field and at most the squad size. */
  const checkPlayers = (t: OrgTournament, kind: Entry['kind'], players: Entry['players']) => {
    const clean = players.map((p) => ({ name: trim(p.name, 60), role: trim(p.role, 40) })).filter((p) => p.name.length >= 2);
    if (kind === 'individual') {
      if (clean.length < 1 || clean.length > 2) throw new OrganiseError('VALIDATION', 'An individual entry has one player (or a pair for doubles).', { players: 'size' });
      return clean;
    }
    const min = Math.min(t.format.playersPerTeam, t.registration.teamSize);
    const max = Math.max(t.format.squadSize, t.registration.teamSize);
    if (clean.length < min || clean.length > max) throw new OrganiseError('VALIDATION', `A squad needs ${min}–${max} players.`, { players: 'size' });
    if (new Set(clean.map((p) => p.name.toLowerCase())).size !== clean.length) throw new OrganiseError('VALIDATION', 'Each player can be listed once.', { players: 'duplicate' });
    return clean;
  };
  const registrationState = (t: OrgTournament, userId: string | null) => {
    if (!isPublic(t)) return { ok: false, note: 'Not open for registration.' };
    const now = today();
    if (now < t.schedule.regOpen) return { ok: false, note: `Registration opens on ${t.schedule.regOpen}.` };
    if (now > t.schedule.regClose) return { ok: false, note: 'Registration has closed.' };
    if (approvedOf(t.id).length >= t.format.maxTeams) return { ok: false, note: 'All places are taken.' };
    if (userId && entriesOf(t.id).some((e) => e.captainId === userId && e.status !== 'withdrawn' && e.status !== 'rejected')) return { ok: false, note: 'You are registered.' };
    return { ok: true, note: '' };
  };

  // Placed after results: open the next knockout round when the current one (or the group stage) is decided.
  const progress = (t: OrgTournament) => {
    const ms = matchesOf(t.id);
    const next = nextKnockout(ms, tableOf(t), t.schedule, t.venues);
    if (!next.length) return;
    next.forEach((m, i) => {
      const row: Match = { ...m, id: id('mat'), tournamentId: t.id, code: matchCode(ms.length + i) };
      s().matches[row.id] = row;
    });
    notify(
      captains(
        t.id,
        next.flatMap((m) => [m.homeId, m.awayId]),
      ),
      `${t.basics.name}: ${next[0]!.roundLabel}`,
      'Your next match is scheduled. Check the fixtures.',
      link(t.id),
    );
  };

  const analytics = (t: OrgTournament): TournamentAnalytics => {
    const es = entriesOf(t.id);
    const ms = matchesOf(t.id).filter((m) => m.summary !== 'Bye');
    const done = ms.filter((m) => m.status === 'completed' && m.score);
    const counts = { pending: 0, approved: 0, rejected: 0, withdrawn: 0 };
    es.forEach((e) => counts[e.status]++);
    const byDayMap = new Map<string, number>();
    es.forEach((e) => byDayMap.set(e.createdAt.slice(0, 10), (byDayMap.get(e.createdAt.slice(0, 10)) ?? 0) + 1));
    let top: TournamentAnalytics['topScore'] = null;
    const name = (eid: string | null) => (eid ? (s().entries[eid]?.name ?? '') : '');
    for (const m of done) {
      for (const [v, who] of [
        [m.score!.home, m.homeId],
        [m.score!.away, m.awayId],
      ] as const)
        if (!top || v > top.value) top = { value: v, by: name(who), match: m.code };
    }
    const reqs = Object.values(s().requests).filter((r) => r.tournamentId === t.id);
    const paid = es.filter((e) => e.status === 'approved' && e.paid).length;
    return {
      entries: counts,
      fillRate: t.format.maxTeams ? Math.round((counts.approved / t.format.maxTeams) * 100) : 0,
      paid,
      feeCollected: t.registration.feeType === 'paid' ? paid * t.registration.fee : 0,
      byDay: [...byDayMap.entries()].sort().map(([day, count]) => ({ day, count })),
      matches: {
        total: ms.length,
        completed: done.length,
        live: ms.filter((m) => m.status === 'live').length,
        remaining: ms.filter((m) => !['completed', 'cancelled'].includes(m.status)).length,
      },
      avgScore: done.length ? Math.round((done.reduce((n, m) => n + m.score!.home + m.score!.away, 0) / (done.length * 2)) * 10) / 10 : null,
      topScore: top,
      services: {
        open: reqs.filter((r) => !['completed', 'cancelled'].includes(r.status)).length,
        confirmed: reqs.filter((r) => ['confirmed', 'assigned', 'in_progress', 'completed'].includes(r.status)).length,
        quoted: reqs.filter((r) => r.quote && r.status !== 'cancelled').reduce((n, r) => n + r.quote!.amount, 0),
      },
      openComplaints: Object.values(s().complaints).filter((c) => c.tournamentId === t.id && (c.status === 'open' || c.status === 'in_review')).length,
    };
  };

  const ops = {
    // ======================= Organiser operations =======================
    async orgDashboard(ctx: Ctx, orgId: string): Promise<OrgDashboard> {
      viewOrg(ctx, orgId);
      const ts = Object.values(s().tournaments).filter((t) => t.orgId === orgId);
      const phase = (t: OrgTournament) => phaseOf(t, today());
      const ids = new Set(ts.map((t) => t.id));
      const es = Object.values(s().entries).filter((e) => ids.has(e.tournamentId));
      return {
        total: ts.length,
        draft: ts.filter((t) => t.status === 'draft').length,
        pending: ts.filter((t) => ['submitted', 'under_review', 'changes_required', 'approved'].includes(t.status)).length,
        published: ts.filter((t) => t.status === 'published').length,
        live: ts.filter((t) => phase(t) === 'live').length,
        completed: ts.filter((t) => phase(t) === 'completed').length,
        registeredTeams: es.filter((e) => e.status === 'approved').length,
        pendingEntries: es.filter((e) => e.status === 'pending').length,
      };
    },
    async getOps(ctx: Ctx, tid: string): Promise<OpsView> {
      const t = tournamentOr404(tid);
      const { role } = d.viewTournament(ctx, t);
      return clone({
        tournament: d.tournamentView(t, role),
        entries: entriesOf(tid).sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1)),
        matches: matchesOf(tid),
        table: tableOf(t),
        announcements: s()
          .announcements.filter((a) => a.tournamentId === tid)
          .reverse(),
        media: s()
          .media.filter((m) => m.tournamentId === tid)
          .reverse(),
        complaints: Object.values(s().complaints).filter((c) => c.tournamentId === tid),
        analytics: analytics(t),
      });
    },
    async reviewEntry(ctx: Ctx, tid: string, entryId: string, action: 'approve' | 'reject', note = ''): Promise<Entry> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      requirePublished(t);
      const e = entryOr404(entryId);
      if (e.tournamentId !== tid) throw new OrganiseError('NOT_FOUND', 'Registration not found.');
      if (e.status === 'withdrawn') throw new OrganiseError('INVALID_STATUS', 'This team withdrew.');
      if (matchesOf(tid).length) throw new OrganiseError('INVALID_STATUS', 'Fixtures are out: entries can’t change now.');
      if (action === 'approve' && e.status !== 'approved' && approvedOf(tid).length >= t.format.maxTeams)
        throw new OrganiseError('CONFLICT', `All ${t.format.maxTeams} places are taken.`);
      if (action === 'reject' && trim(note).length < 5) throw new OrganiseError('VALIDATION', 'Tell the team why (a short note).', { note: 'required' });
      e.status = action === 'approve' ? 'approved' : 'rejected';
      e.note = trim(note) || null;
      e.updatedAt = iso();
      audit(ctx, 'tournament', tid, action === 'approve' ? 'entry_approved' : 'entry_rejected', `${e.name}${e.note ? ` · ${e.note}` : ''}`);
      notify(
        [e.captainId],
        action === 'approve' ? `You’re in: ${t.basics.name}` : `Registration not accepted: ${t.basics.name}`,
        action === 'approve' ? `${e.name} is confirmed.` : (e.note ?? ''),
        link(tid),
      );
      return changed(clone(e));
    },
    async markEntryPaid(ctx: Ctx, tid: string, entryId: string, paid: boolean): Promise<Entry> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      const e = entryOr404(entryId);
      e.paid = paid;
      e.updatedAt = iso();
      audit(ctx, 'tournament', tid, paid ? 'entry_paid' : 'entry_unpaid', e.name);
      return changed(clone(e));
    },
    /** The captain until the squad deadline, or the organisers until the tournament ends. */
    async updateSquad(ctx: Ctx, entryId: string, players: Entry['players']): Promise<Entry> {
      const u = requireUser(ctx);
      const e = entryOr404(entryId);
      const t = tournamentOr404(e.tournamentId);
      let organiser = true;
      try {
        d.requireOperator(ctx, t);
      } catch {
        organiser = false;
      }
      if (!organiser && e.captainId !== u.id) throw new OrganiseError('FORBIDDEN', 'Only the captain or the organisers can change this squad.');
      if (!organiser && today() > t.schedule.squadDeadline) throw new OrganiseError('INVALID_STATUS', 'The squad deadline has passed. Ask the organisers.');
      if (today() > t.schedule.endDate) throw new OrganiseError('INVALID_STATUS', 'The tournament is over.');
      if (e.status === 'withdrawn' || e.status === 'rejected') throw new OrganiseError('INVALID_STATUS', 'This registration isn’t active.');
      e.players = checkPlayers(t, e.kind, players);
      e.updatedAt = iso();
      audit(ctx, 'tournament', t.id, 'squad_updated', `${e.name} · ${e.players.length} players`);
      return changed(clone(e));
    },
    async withdrawEntry(ctx: Ctx, entryId: string): Promise<Entry> {
      const u = requireUser(ctx);
      const e = entryOr404(entryId);
      const t = tournamentOr404(e.tournamentId);
      if (e.captainId !== u.id) throw new OrganiseError('FORBIDDEN', 'Only the captain can withdraw.');
      if (matchesOf(t.id).length) throw new OrganiseError('INVALID_STATUS', 'Fixtures are out. Contact the organisers to withdraw.');
      if (e.status === 'withdrawn') return clone(e);
      e.status = 'withdrawn';
      e.updatedAt = iso();
      notify(d.peopleOf(t), `${e.name} withdrew`, t.basics.name, `/organise/manage/${t.id}`);
      return changed(clone(e));
    },
    /** Builds every fixture for the format from the approved entries. Allowed again until a match is played. */
    async generateFixtures(ctx: Ctx, tid: string): Promise<Match[]> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      requirePublished(t);
      const ms = matchesOf(tid);
      if (ms.some((m) => m.summary !== 'Bye' && (m.status === 'completed' || m.status === 'live')))
        throw new OrganiseError('INVALID_STATUS', 'Matches have been played: fixtures can’t be regenerated.');
      const es = approvedOf(tid);
      const min = Math.max(2, t.format.minTeams);
      if (es.length < min) throw new OrganiseError('VALIDATION', `Approve at least ${min} entries first (${es.length} so far).`, { entries: 'min' });
      ms.forEach((m) => delete s().matches[m.id]);
      const { matches, groups } = generateFixtures(t.format, t.schedule, t.venues, es);
      es.forEach((e) => (e.group = groups[e.id] ?? null));
      matches.forEach((m, i) => {
        const row: Match = { ...m, id: id('mat'), tournamentId: tid, code: matchCode(i) };
        s().matches[row.id] = row;
      });
      audit(ctx, 'tournament', tid, 'fixtures_generated', `${matches.length} matches`);
      notify(captains(tid), `Fixtures are out: ${t.basics.name}`, 'See when and where you play.', link(tid));
      return changed(clone(matchesOf(tid)));
    },
    async updateMatch(ctx: Ctx, tid: string, matchId: string, u: MatchUpdate): Promise<Match> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      const m = matchOr404(tid, matchId);
      if (m.status === 'completed' && u.status && u.status !== 'completed') throw new OrganiseError('INVALID_STATUS', 'This match has a result.');
      if (u.status === 'completed') throw new OrganiseError('VALIDATION', 'Record the result to complete a match.');
      if (u.venueId !== undefined) {
        const v = t.venues.find((x) => x.venueId === u.venueId);
        if (u.venueId && !v) throw new OrganiseError('VALIDATION', 'Pick one of the tournament’s venues.');
        m.venueId = u.venueId;
        m.venueName = v?.name ?? '';
      }
      const before = `${m.date} ${m.time} ${m.status}`;
      if (u.date) m.date = u.date;
      if (u.time !== undefined) m.time = trim(u.time, 5);
      if (u.status) m.status = u.status;
      if (u.referee !== undefined) m.referee = trim(u.referee, 80) || null;
      if (u.scorer !== undefined) m.scorer = trim(u.scorer, 80) || null;
      const after = `${m.date} ${m.time} ${m.status}`;
      if (before !== after) {
        audit(ctx, 'tournament', tid, 'match_updated', m.code, [{ field: m.code, from: before, to: after }]);
        if (m.status === 'postponed' || m.status === 'cancelled' || u.date || u.time)
          notify(
            captains(tid, [m.homeId, m.awayId]),
            `${m.code} ${m.status === 'scheduled' || m.status === 'upcoming' ? 'rescheduled' : m.status}`,
            `${t.basics.name}: now ${m.date} ${m.time}`,
            link(tid),
          );
      }
      return changed(clone(m));
    },
    async updateLiveScore(ctx: Ctx, tid: string, matchId: string, live: { home: string; away: string; note: string }): Promise<Match> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      const m = matchOr404(tid, matchId);
      if (!m.homeId || !m.awayId || m.status === 'completed' || m.status === 'cancelled') throw new OrganiseError('INVALID_STATUS', 'This match can’t be scored live.');
      m.status = 'live';
      m.live = { home: trim(live.home, 30), away: trim(live.away, 30), note: trim(live.note, 120), updatedAt: iso() };
      return changed(clone(m));
    },
    /** Enter a result. Unconfirmed results show as provisional and don't count until confirmed. */
    async recordResult(ctx: Ctx, tid: string, matchId: string, r: ResultInput): Promise<Match> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      const m = matchOr404(tid, matchId);
      if (!m.homeId || !m.awayId) throw new OrganiseError('INVALID_STATUS', 'Both sides must be known.');
      if (m.status === 'cancelled') throw new OrganiseError('INVALID_STATUS', 'This match was cancelled.');
      if (m.confirmed && m.stage === 'knockout' && matchesOf(tid).some((x) => x.stage === 'knockout' && x.round > m.round))
        throw new OrganiseError('INVALID_STATUS', 'The next round has started; this result is final.');
      const scoring = sportConfig(t.basics.sport)!.scoring;
      const sc = r.score;
      if (!isInt(sc.home) || !isInt(sc.away)) throw new OrganiseError('VALIDATION', `Enter the ${scoring.unit} for both sides.`, { score: 'required' });
      if (scoring.overs && (!(Number(sc.homeOvers) > 0) || !(Number(sc.awayOvers) > 0)))
        throw new OrganiseError('VALIDATION', 'Enter the overs each side faced.', { overs: 'required' });
      let winner = r.winnerId;
      if (winner && winner !== m.homeId && winner !== m.awayId) throw new OrganiseError('VALIDATION', 'The winner must be one of the two sides.');
      if (!winner && sc.home !== sc.away) winner = sc.home > sc.away ? m.homeId : m.awayId;
      if (!winner && (m.stage === 'knockout' || !scoring.draws))
        throw new OrganiseError('VALIDATION', 'This match needs a winner (tie-breaker, super over or penalties).', { winner: 'required' });
      m.score = {
        home: sc.home,
        away: sc.away,
        homeOvers: scoring.overs ? Number(sc.homeOvers) : null,
        awayOvers: scoring.overs ? Number(sc.awayOvers) : null,
        detail: trim(sc.detail, 120),
      };
      m.winnerId = winner;
      m.summary = trim(r.summary, 200);
      m.status = 'completed';
      m.live = null;
      m.confirmed = !!r.confirm;
      audit(ctx, 'tournament', tid, m.confirmed ? 'result_confirmed' : 'result_entered', `${m.code} ${sc.home}–${sc.away}`);
      if (m.confirmed) {
        const name = winner ? (s().entries[winner]?.name ?? '') : 'Draw';
        notify(captains(tid, [m.homeId, m.awayId]), `Result: ${m.code}`, `${t.basics.name}: ${sc.home}–${sc.away}${winner ? `, ${name} won` : ', drawn'}.`, link(tid));
        progress(t);
      }
      return changed(clone(m));
    },
    async confirmResult(ctx: Ctx, tid: string, matchId: string): Promise<Match> {
      const m = matchOr404(tid, matchId);
      if (m.status !== 'completed' || !m.score) throw new OrganiseError('INVALID_STATUS', 'Enter the result first.');
      return ops.recordResult(ctx, tid, matchId, { score: m.score, winnerId: m.winnerId, summary: m.summary, confirm: true });
    },
    async postAnnouncement(ctx: Ctx, tid: string, text: string) {
      const t = tournamentOr404(tid);
      const { u } = d.requireOperator(ctx, t);
      requirePublished(t);
      const body = trim(text, 600);
      if (body.length < 5) throw new OrganiseError('VALIDATION', 'Write the announcement.', { text: 'required' });
      const a = { id: id('ann'), tournamentId: tid, text: body, at: iso(), by: u.name };
      s().announcements.push(a);
      notify(captains(tid), `Update: ${t.basics.name}`, body, link(tid));
      return changed(clone(a));
    },
    /** Photos, highlight reels and stream links: by the organisers or by MM (media services). */
    async addMedia(ctx: Ctx, tid: string, input: { kind: MediaItem['kind']; title: string; url: string; matchId?: string | null }): Promise<MediaItem> {
      const t = tournamentOr404(tid);
      const { u } = d.requireOperator(ctx, t);
      const url = trim(input.url, 500);
      if (!/^(https:\/\/|file:|blob:|data:image\/|seed:)/.test(url)) throw new OrganiseError('VALIDATION', 'Use an https link or pick a photo.', { url: 'invalid' });
      if (!['photo', 'highlight', 'stream'].includes(input.kind)) throw new OrganiseError('VALIDATION', 'Pick the media type.');
      if (input.matchId) matchOr404(tid, input.matchId);
      const item: MediaItem = {
        id: id('med'),
        tournamentId: tid,
        matchId: input.matchId ?? null,
        kind: input.kind,
        title: trim(input.title, 100) || 'Untitled',
        url,
        at: iso(),
        by: d.isAdmin(ctx) ? 'Mera Maidaan' : u.name,
      };
      s().media.push(item);
      if (item.kind === 'stream') notify(captains(tid), `Watch live: ${t.basics.name}`, item.title, link(tid));
      return changed(clone(item));
    },
    async removeMedia(ctx: Ctx, tid: string, mediaId: string) {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      s().media = s().media.filter((m) => !(m.id === mediaId && m.tournamentId === tid));
      return changed({ ok: true as const });
    },

    // ---------- marketplace ----------
    async listOfficials(ctx: Ctx, q: { sport?: string; role?: OfficialRole } = {}) {
      return OFFICIALS.filter((o) => (!q.sport || o.sports.includes(q.sport)) && (!q.role || o.role === q.role)).map((o) => ({ ...o }));
    },
    /** Book a verified official through MM: a service request (quoted, confirmed and assigned by MM like any other). */
    async bookOfficial(ctx: Ctx, tid: string, officialId: string, matchId: string | null = null): Promise<ServiceRequest> {
      const t = tournamentOr404(tid);
      d.requireOperator(ctx, t);
      if (!['approved', 'published'].includes(t.status)) throw new OrganiseError('INVALID_STATUS', 'Officials can be booked once MM approves the tournament.');
      const o = officialById(officialId);
      if (!o || !o.sports.includes(t.basics.sport)) throw new OrganiseError('VALIDATION', 'This official doesn’t cover the sport.');
      const m = matchId ? matchOr404(tid, matchId) : null;
      if (Object.values(s().requests).some((r) => r.tournamentId === tid && r.officialId === o.id && (r.matchId ?? null) === matchId && r.status !== 'cancelled'))
        throw new OrganiseError('CONFLICT', `${o.name} is already requested${m ? ` for ${m.code}` : ''}.`);
      const r: ServiceRequest = {
        id: id('req'),
        tournamentId: tid,
        kind: 'service',
        serviceId: OFFICIAL_ROLE_SERVICE[o.role],
        name: `${o.name} (${o.role})`,
        quantity: 1,
        dates: [m?.date ?? t.schedule.startDate],
        location: m?.venueName ?? t.venues.find((v) => v.primary)?.name ?? '',
        time: m?.time ?? '',
        notes: m ? `For ${m.code}` : 'For the tournament',
        status: 'requested',
        quote: null,
        assignee: null,
        updatedAt: iso(),
        officialId: o.id,
        officialRole: o.role,
        matchId,
      };
      s().requests[r.id] = r;
      audit(ctx, 'service', r.id, 'requested', r.name);
      return changed(clone(r));
    },
    // ======================= Players / public =======================
    async publicTournament(ctx: Ctx, tid: string): Promise<PublicTournament> {
      const t = tournamentOr404(tid);
      const member = d.canView(ctx, t);
      if (!isPublic(t) && !member && !d.isAdmin(ctx)) throw new OrganiseError('NOT_FOUND', 'Tournament not found.');
      const es = entriesOf(tid);
      const reg = registrationState(t, ctx.userId);
      const mine = ctx.userId ? (es.find((e) => e.captainId === ctx.userId && e.status !== 'withdrawn') ?? null) : null;
      return clone({
        id: t.id,
        status: t.status,
        phase: phaseOf(t, today()),
        org: d.organiserCard(t),
        basics: t.basics,
        format: t.format,
        schedule: t.schedule,
        registration: t.registration,
        prizes: t.prizes,
        venues: t.venues,
        teams: es.filter((e) => e.status === 'approved').map((e) => ({ id: e.id, name: e.name, players: e.players.length, kind: e.kind, group: e.group, status: e.status })),
        pendingCount: es.filter((e) => e.status === 'pending').length,
        matches: matchesOf(tid),
        table: tableOf(t),
        announcements: s()
          .announcements.filter((a) => a.tournamentId === tid)
          .reverse(),
        media: s()
          .media.filter((m) => m.tournamentId === tid)
          .reverse(),
        myEntry: mine,
        canRegister: reg.ok && !!ctx.userId,
        registrationNote: !ctx.userId && reg.ok ? 'Log in to register.' : reg.note,
      });
    },
    async registerEntry(ctx: Ctx, tid: string, input: EntryInput): Promise<Entry> {
      const u = requireUser(ctx);
      const t = tournamentOr404(tid);
      const reg = registrationState(t, u.id);
      if (!reg.ok) throw new OrganiseError(reg.note === 'You are registered.' ? 'CONFLICT' : 'INVALID_STATUS', reg.note);
      const kind = input.kind === 'individual' ? 'individual' : 'team';
      if (kind === 'individual' && t.registration.mode === 'team') throw new OrganiseError('VALIDATION', 'This tournament takes team entries.');
      if (kind === 'team' && t.registration.mode === 'individual') throw new OrganiseError('VALIDATION', 'This tournament takes individual entries.');
      const name = trim(input.name, 60) || (kind === 'individual' ? u.name : '');
      if (name.length < 2) throw new OrganiseError('VALIDATION', 'Enter the team name.', { name: 'required' });
      if (entriesOf(tid).some((e) => e.name.toLowerCase() === name.toLowerCase() && e.status !== 'withdrawn' && e.status !== 'rejected'))
        throw new OrganiseError('CONFLICT', 'A team with this name is already registered.', { name: 'taken' });
      const phone = trim(input.phone, 20);
      if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(phone.replace(/\s/g, ''))) throw new OrganiseError('VALIDATION', 'Enter a 10-digit mobile number.', { phone: 'invalid' });
      const e: Entry = {
        id: id('ent'),
        tournamentId: tid,
        kind,
        name,
        captainId: u.id,
        captainName: u.name,
        phone,
        players: checkPlayers(t, kind, input.players),
        status: 'pending',
        note: null,
        paid: t.registration.feeType === 'free',
        group: null,
        createdAt: iso(),
        updatedAt: iso(),
      };
      s().entries[e.id] = e;
      notify(d.peopleOf(t), `New registration: ${name}`, t.basics.name, `/organise/manage/${tid}`);
      return changed(clone(e));
    },
    async myEntries(ctx: Ctx): Promise<MyEntry[]> {
      const u = requireUser(ctx);
      return clone(
        Object.values(s().entries)
          .filter((e) => e.captainId === u.id && e.status !== 'withdrawn' && s().tournaments[e.tournamentId]?.status !== 'withdrawn')
          .map((e) => {
            const t = s().tournaments[e.tournamentId]!;
            return { ...e, tournamentName: t.basics.name, sport: t.basics.sport, startDate: t.schedule.startDate, venueName: t.venues.find((v) => v.primary)?.name ?? null };
          })
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
      );
    },
    async fileComplaint(ctx: Ctx, tid: string, input: { subject: string; text: string; matchId?: string | null }): Promise<Complaint> {
      const u = requireUser(ctx);
      const t = tournamentOr404(tid);
      if (input.matchId) matchOr404(tid, input.matchId);
      const subject = trim(input.subject, 100);
      const text = trim(input.text, 2000);
      if (subject.length < 3 || text.length < 15) throw new OrganiseError('VALIDATION', 'Add a subject and describe what happened (15+ characters).', { text: 'required' });
      const c: Complaint = {
        id: id('cmp'),
        tournamentId: tid,
        matchId: input.matchId ?? null,
        userId: u.id,
        userName: u.name,
        subject,
        text,
        status: 'open',
        resolution: null,
        at: iso(),
        updatedAt: iso(),
      };
      s().complaints[c.id] = c;
      audit(ctx, 'tournament', t.id, 'complaint_filed', subject);
      return changed(clone(c));
    },
    async myNotifications(ctx: Ctx): Promise<AppNotification[]> {
      const u = requireUser(ctx);
      return clone(
        s()
          .notifications.filter((n) => n.userId === u.id)
          .reverse()
          .slice(0, 100),
      );
    },
    async markNotificationsRead(ctx: Ctx, ids?: string[]) {
      const u = requireUser(ctx);
      s().notifications.forEach((n) => {
        if (n.userId === u.id && (!ids || ids.includes(n.id))) n.read = true;
      });
      return changed({ ok: true as const });
    },

    // ======================= MM Admin =======================
    async adminComplaints(ctx: Ctx): Promise<(Complaint & { tournamentName: string; orgName: string })[]> {
      requireAdmin(ctx);
      return clone(
        Object.values(s().complaints)
          .sort((a, b) => Number(a.status === 'resolved' || a.status === 'dismissed') - Number(b.status === 'resolved' || b.status === 'dismissed') || b.at.localeCompare(a.at))
          .map((c) => {
            const t = s().tournaments[c.tournamentId];
            return { ...c, tournamentName: t?.basics.name ?? '', orgName: t ? d.organiserCard(t).name : '' };
          }),
      );
    },
    async adminResolveComplaint(ctx: Ctx, complaintId: string, status: ComplaintStatus, resolution = ''): Promise<Complaint> {
      requireAdmin(ctx);
      const c = s().complaints[complaintId];
      if (!c) throw new OrganiseError('NOT_FOUND', 'Complaint not found.');
      if ((status === 'resolved' || status === 'dismissed') && trim(resolution).length < 5)
        throw new OrganiseError('VALIDATION', 'Write the outcome for the person who complained.', { resolution: 'required' });
      c.status = status;
      c.resolution = trim(resolution, 1000) || c.resolution;
      c.updatedAt = iso();
      audit(ctx, 'tournament', c.tournamentId, `complaint_${status}`, c.subject);
      if (status === 'resolved' || status === 'dismissed') notify([c.userId], `Your report: ${c.subject}`, c.resolution ?? '', link(c.tournamentId));
      return changed(clone(c));
    },
    /** Live scoring and tournament monitoring: published tournaments and their live matches. */
    async adminMonitor(ctx: Ctx) {
      requireAdmin(ctx);
      const ts = Object.values(s().tournaments).filter((t) => t.status === 'published');
      return clone(
        ts
          .map((t) => {
            const ms = matchesOf(t.id).filter((m) => m.summary !== 'Bye');
            const name = (eid: string | null) => (eid ? (s().entries[eid]?.name ?? 'TBD') : 'TBD');
            return {
              id: t.id,
              name: t.basics.name,
              orgName: d.organiserCard(t).name,
              sport: t.basics.sport,
              phase: phaseOf(t, today()),
              entries: approvedOf(t.id).length,
              maxTeams: t.format.maxTeams,
              matches: ms.length,
              completed: ms.filter((m) => m.status === 'completed').length,
              unconfirmed: ms.filter((m) => m.status === 'completed' && !m.confirmed).length,
              live: ms
                .filter((m) => m.status === 'live')
                .map((m) => ({ id: m.id, code: m.code, home: name(m.homeId), away: name(m.awayId), venue: m.venueName, live: m.live, scorer: m.scorer })),
              openComplaints: Object.values(s().complaints).filter((c) => c.tournamentId === t.id && (c.status === 'open' || c.status === 'in_review')).length,
            };
          })
          .sort((a, b) => b.live.length - a.live.length || a.name.localeCompare(b.name)),
      );
    },
    async adminAddMedia(ctx: Ctx, tid: string, input: { kind: MediaItem['kind']; title: string; url: string; matchId?: string | null }): Promise<MediaItem> {
      requireAdmin(ctx);
      return ops.addMedia(ctx, tid, input);
    },
    async adminAudit(ctx: Ctx, entity?: AuditEntry['entity']): Promise<(AuditEntry & { label: string })[]> {
      requireAdmin(ctx);
      const label = (a: AuditEntry) =>
        a.entity === 'organisation'
          ? (s().organisations[a.entityId]?.name ?? a.entityId)
          : a.entity === 'venue'
            ? (s().venues[a.entityId]?.name ?? a.entityId)
            : a.entity === 'tournament'
              ? (s().tournaments[a.entityId]?.basics.name ?? a.entityId)
              : (s().requests[a.entityId]?.name ?? a.entityId);
      return clone(
        s()
          .audit.filter((a) => !entity || a.entity === entity)
          .slice(-150)
          .reverse()
          .map((a) => ({ ...a, label: label(a) })),
      );
    },
  };
  /** Called by the core when MM assigns a service request: a booked official is put on the match. */
  const onServiceAssigned = (r: ServiceRequest) => {
    if (!r.matchId || !r.officialRole) return;
    const m = s().matches[r.matchId];
    if (!m) return;
    if (r.officialRole === 'scorer') m.scorer = r.assignee;
    else if (r.officialRole === 'referee' || r.officialRole === 'umpire') m.referee = r.assignee;
  };
  return { ops, onServiceAssigned };
}
