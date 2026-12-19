import {
  catalogueService,
  DISTRICT_CENTRES,
  formatLabel,
  KERALA_DISTRICTS,
  MM_ADMIN_IDS,
  WITHDRAW_NOTE_MIN,
  MM_RUN_MODELS,
  ORG_CAN_PREPARE,
  MAX_ORGANISATIONS,
  ORG_CHECKS,
  ORG_ROLES,
  orgTypeLabel,
  pinLookup,
  regOptional,
  REVIEW_CHECKLIST,
  ROLE_PERMISSIONS,
  sportConfig,
  UPLOAD_LIMITS,
  type OrgPermission,
  type OrgRole,
  type RequestStage,
  type ServiceStatus,
  type TournamentStatus,
} from '../config';
import {
  defaultDraft,
  defaultResponsibilities,
  individualIssues,
  issueCount,
  materialChanges,
  organisationIssues,
  holdsOrganisation,
  removalOf,
  phaseOf,
  requiredOrgDocs,
  tournamentIssues,
  venueIssues,
  ymd,
} from '../rules';
import type {
  AdminQueue,
  AuditEntry,
  CheckAction,
  FileRef,
  IndividualInput,
  IndividualProfile,
  OrganisationVerification,
  PosterInput,
  NotificationEvent,
  NotificationPrefs,
  NotificationTone,
  OrganiserAccount,
  QuickVenueInput,
  StatusCheck,
  SuggestedVenue,
  MyOrganisation,
  OrgAction,
  OrgDocument,
  Organisation,
  OrganisationInput,
  OrgTournament,
  OrgTournamentSummary,
  OrgTournamentView,
  PublishedTournament,
  ServiceRequest,
  ServiceUpdate,
  StepPatch,
  TournamentAction,
  ValidationIssues,
  Venue,
  VenueAction,
  VenueInput,
  VenueSnapshot,
} from '../types';
import { mergeMyTournaments, organiserRow, playerStatus, type MyTournamentRow } from '../myTournaments';
import { isMadePoster, makePoster } from '../poster';
import { OrganiseError } from './errors';
import { createOperations } from './operations';
import { createStore, type Store } from './store';
import { createSupport } from './support';

/** The events Profile › "Verification updates" switches off (push and in-app). */
const VERIFICATION_EVENTS: readonly NotificationEvent[] = [
  'org_submitted',
  'org_verified',
  'org_needs_changes',
  'identity_verified',
  'identity_failed',
  'tournament_check_passed',
  'venue_check_update',
  'tournament_approved',
  'tournament_needs_changes',
];
const PROFILE_LINK = '/profile';

/** Who is calling. Phase 2: from the verified access token (`admin` from its MM Admin role), never from the client. */
export type Ctx = { userId: string | null; name?: string; admin?: boolean };

const clone = <T>(x: T): T => structuredClone(x);
const trim = (s: unknown, max = 2000) => (typeof s === 'string' ? s.trim().slice(0, max) : '');
const flatten = (v: ValidationIssues) => Object.fromEntries(Object.entries(v).flatMap(([step, f]) => Object.entries(f ?? {}).map(([k, m]) => [`${step}.${k}`, m])));

/** Service request moves MM Admin may make (the organisation accepts a quotation and can cancel early ones). */
const SERVICE_FLOW: Record<ServiceStatus, readonly ServiceStatus[]> = {
  requested: ['quotation_sent', 'cancelled'],
  quotation_sent: ['accepted', 'cancelled'],
  accepted: ['confirmed', 'cancelled'],
  confirmed: ['assigned', 'cancelled'],
  assigned: ['in_progress', 'cancelled'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
};

export function createOrganiseServer(opts: { store?: Store; onChange?: () => void; adminIds?: () => readonly string[] } = {}) {
  const adminIds = opts.adminIds ?? (() => MM_ADMIN_IDS);
  const store = opts.store ?? createStore();
  const s = () => store.data;
  const now = () => store.clock.now();
  const iso = () => new Date(now()).toISOString();
  const today = () => ymd(new Date(now()));
  const id = (p: string) => `${p}_${(++s().seq).toString(36)}${Math.floor(now() % 1296).toString(36)}`;
  const changed = <T>(x: T): T => {
    opts.onChange?.();
    return x;
  };

  // ---------- who ----------
  const requireUser = (ctx: Ctx) => {
    if (!ctx.userId) throw new OrganiseError('UNAUTHORIZED', 'Log in to continue.');
    const u = (s().users[ctx.userId] ??= { id: ctx.userId, name: ctx.name ?? ctx.userId });
    if (ctx.name && u.name !== ctx.name) u.name = ctx.name;
    return u;
  };
  const isAdmin = (ctx: Ctx) => !!ctx.admin && !!ctx.userId && adminIds().includes(ctx.userId);
  const requireAdmin = (ctx: Ctx) => {
    const u = requireUser(ctx);
    if (!isAdmin(ctx)) throw new OrganiseError('FORBIDDEN', 'Only Mera Maidaan admins can do this.');
    return u;
  };
  const roleIn = (orgId: string, userId: string | null): OrgRole | null => (userId ? (s().members.find((m) => m.orgId === orgId && m.userId === userId)?.role ?? null) : null);
  const perms = (role: OrgRole | null): OrgPermission[] => (role ? [...ROLE_PERMISSIONS[role]] : []);
  const orgOr404 = (orgId: string) => {
    const o = s().organisations[orgId];
    if (!o) throw new OrganiseError('NOT_FOUND', 'Organisation not found.');
    return o;
  };
  /** Member with a permission (MM Admins pass for reads only, via `viewOrg`). */
  const requirePerm = (ctx: Ctx, orgId: string, p: OrgPermission) => {
    const u = requireUser(ctx);
    orgOr404(orgId);
    const role = roleIn(orgId, u.id);
    if (!role) throw new OrganiseError('FORBIDDEN', 'You are not a member of this organisation.');
    if (!ROLE_PERMISSIONS[role].includes(p)) throw new OrganiseError('FORBIDDEN', 'Your role in this organisation doesn’t allow this.');
    return { u, role };
  };
  const viewOrg = (ctx: Ctx, orgId: string) => {
    const u = requireUser(ctx);
    const o = orgOr404(orgId);
    const role = roleIn(orgId, u.id);
    if (!role && !isAdmin(ctx)) throw new OrganiseError('FORBIDDEN', 'You are not a member of this organisation.');
    return { u, o, role };
  };
  const requireVerified = (o: Organisation) => {
    if (o.status !== 'verified')
      throw new OrganiseError(
        'ORG_NOT_VERIFIED',
        o.status === 'suspended' ? 'This organisation is suspended by Mera Maidaan.' : 'Your organisation must be verified by Mera Maidaan first.',
      );
  };
  /** Prepare and submit: allowed while MM checks the organisation (it publishes only once verified). */
  const requireCanPrepare = (o: Organisation) => {
    if (!ORG_CAN_PREPARE.includes(o.status))
      throw new OrganiseError(
        'ORG_NOT_VERIFIED',
        o.status === 'suspended'
          ? 'This organisation is suspended by Mera Maidaan.'
          : o.status === 'rejected'
            ? 'Mera Maidaan didn’t verify this organisation.'
            : 'Submit your organisation for verification first.',
      );
  };

  // ---------- organisation checks (organisation, representative) ----------
  const checksOf = (orgId: string) =>
    Object.values(s().verifications)
      .filter((v) => v.orgId === orgId)
      .sort((a, b) => ORG_CHECKS.findIndex((c) => c.id === a.check) - ORG_CHECKS.findIndex((c) => c.id === b.check));
  /** The organisation's status follows its two checks: verified only when both are. Suspension is MM's separate switch. */
  const syncOrg = (o: Organisation) => {
    if (o.status === 'suspended') return;
    const st = checksOf(o.id).map((c) => c.status);
    if (st.length < ORG_CHECKS.length) return;
    o.status = st.includes('rejected')
      ? 'rejected'
      : st.includes('changes_required')
        ? 'changes_required'
        : st.every((x) => x === 'verified')
          ? 'verified'
          : st.some((x) => x !== 'pending')
            ? 'under_review'
            : 'submitted';
    if (o.status === 'verified') o.verifiedAt ??= iso();
  };
  /** Opens (or re-opens) both checks when the organisation is submitted. Verified checks stay verified. */
  const openChecks = (o: Organisation) => {
    for (const c of ORG_CHECKS) {
      const v = checksOf(o.id).find((x) => x.check === c.id);
      if (!v) {
        const row: OrganisationVerification = { id: id('chk'), orgId: o.id, check: c.id, status: 'pending', note: null, reviewer: null, updatedAt: iso() };
        s().verifications[row.id] = row;
      } else if (v.status !== 'verified') Object.assign(v, { status: 'pending', note: null, updatedAt: iso() });
    }
  };

  // ---------- individual organisers ----------
  const profileOf = (userId: string | null) => (userId ? (Object.values(s().individuals).find((p) => p.userId === userId) ?? null) : null);
  const isMmRun = (t: OrgTournament) => MM_RUN_MODELS.includes(t.management.model);
  const mmRequestOf = (t: OrgTournament) =>
    Object.values(s().requests).find((r) => r.tournamentId === t.id && (r.kind === 'mm_managed' || r.kind === 'mm_organised') && r.status !== 'cancelled') ?? null;
  /** The organisation members, or the individual organiser, who hear about a tournament. */
  const peopleOf = (t: OrgTournament) => (t.organiser.kind === 'individual' ? [s().individuals[t.organiser.profileId]?.userId ?? t.createdBy] : ownersOf(t.orgId));

  const audit = (ctx: Ctx, entity: AuditEntry['entity'], entityId: string, action: string, note: string | null = null, changes: AuditEntry['changes'] = []) => {
    const u = ctx.userId ? s().users[ctx.userId] : null;
    s().audit.push({
      id: id('log'),
      at: iso(),
      actorId: ctx.userId ?? 'system',
      actorName: isAdmin(ctx) ? 'Mera Maidaan' : (u?.name ?? 'System'),
      entity,
      entityId,
      action,
      note,
      changes,
    });
  };
  const auditOf = (entity: AuditEntry['entity'], entityId: string) =>
    s()
      .audit.filter((a) => a.entity === entity && a.entityId === entityId)
      .reverse();

  /**
   * In-app notifications; the app also shows them as push notifications. Verification events are skipped for people
   * who turned off Profile › Verification updates.
   */
  const notify = (userIds: string[], title: string, body: string, link: string | null = null, meta: { event: NotificationEvent; tone: NotificationTone } | null = null) => {
    for (const userId of new Set(userIds)) {
      if (meta && VERIFICATION_EVENTS.includes(meta.event) && s().prefs?.[userId]?.verificationUpdates === false) continue;
      s().notifications.push({ id: id('ntf'), userId, at: iso(), title, body, link, read: false, event: meta?.event ?? null, tone: meta?.tone ?? null });
    }
  };
  /** org_verified when an organisation has just become verified; org_needs_changes with the reviewer's reason. */
  const orgVerdict = (o: Organisation, wasVerified: boolean, problem: string | null) => {
    if (problem) notify(ownersOf(o.id), `${o.name} needs a change`, problem, PROFILE_LINK, { event: 'org_needs_changes', tone: 'bad' });
    else if (!wasVerified && o.status === 'verified')
      notify(ownersOf(o.id), `${o.name} is verified`, 'Your tournaments can now go live once approved.', PROFILE_LINK, { event: 'org_verified', tone: 'ok' });
  };
  const ownersOf = (orgId: string) =>
    s()
      .members.filter((m) => m.orgId === orgId && (m.role === 'owner' || m.role === 'admin'))
      .map((m) => m.userId);

  const checkFile = (f: FileRef | null, kind: 'document' | 'image') => {
    if (!f) return null;
    const types: readonly string[] = kind === 'document' ? UPLOAD_LIMITS.documentTypes : UPLOAD_LIMITS.imageTypes;
    if (!types.includes(f.mimeType))
      throw new OrganiseError('VALIDATION', kind === 'document' ? 'Upload a PDF, JPG or PNG.' : 'Upload a JPG, PNG or WebP image.', { file: 'type' });
    if (!(f.sizeBytes > 0) || f.sizeBytes > UPLOAD_LIMITS.maxBytes) throw new OrganiseError('VALIDATION', 'Files must be under 10 MB.', { file: 'size' });
    return { uri: String(f.uri), name: trim(f.name, 120) || 'file', mimeType: f.mimeType, sizeBytes: f.sizeBytes };
  };

  /** A tournament poster: unchanged, one made by the poster maker (an SVG it marked), or an uploaded image. */
  const posterFile = (f: FileRef | null, cur: FileRef | null) => {
    if (!f) return null;
    if (cur && f.uri === cur.uri) return cur;
    if (isMadePoster(f)) return { uri: f.uri, name: trim(f.name, 120) || 'poster.svg', mimeType: f.mimeType, sizeBytes: f.sizeBytes };
    return checkFile(f, 'image');
  };

  // ---------- views ----------
  const myOrgView = (o: Organisation, role: OrgRole | null): MyOrganisation => ({
    ...clone(o),
    myRole: role ?? 'viewer',
    permissions: perms(role),
    members: clone(s().members.filter((m) => m.orgId === o.id)),
    checks: clone(checksOf(o.id)),
  });
  const tournamentOr404 = (tid: string) => {
    const t = s().tournaments[tid];
    if (!t) throw new OrganiseError('NOT_FOUND', 'Tournament not found.');
    return t;
  };

  // ---------- tournament access ----------
  /** Edit and submit: organisation members allowed to create, or the individual organiser who owns it. */
  const editTournament = (ctx: Ctx, t: OrgTournament): { u: { id: string; name: string }; role: OrgRole | null } => {
    if (t.organiser.kind === 'organisation') return requirePerm(ctx, t.orgId, 'create_tournament');
    const u = requireUser(ctx);
    if (s().individuals[t.organiser.profileId]?.userId !== u.id) throw new OrganiseError('FORBIDDEN', 'This isn’t your tournament.');
    return { u, role: null };
  };
  const viewTournament = (ctx: Ctx, t: OrgTournament): { role: OrgRole | null } => {
    if (t.organiser.kind === 'organisation') return { role: viewOrg(ctx, t.orgId).role };
    if (isAdmin(ctx)) return { role: null };
    return { role: editTournament(ctx, t).role };
  };
  const canView = (ctx: Ctx, t: OrgTournament) => {
    try {
      viewTournament(ctx, t);
      return true;
    } catch {
      return false;
    }
  };
  /** Run the tournament (registrations, fixtures, results, officials). MM Organised and MM Managed: MM only. */
  const requireOperator = (ctx: Ctx, t: OrgTournament) => {
    if (isAdmin(ctx)) return { u: requireAdmin(ctx) };
    if (isMmRun(t) || t.organiser.kind === 'individual') {
      requireUser(ctx);
      throw new OrganiseError('FORBIDDEN', 'Mera Maidaan runs this tournament.');
    }
    return { u: requirePerm(ctx, t.orgId, 'create_tournament').u };
  };
  const organiserCard = (t: OrgTournament) => {
    const o = t.organiser.kind === 'organisation' ? s().organisations[t.orgId] : null;
    if (!o) return { id: 'mm', name: 'Mera Maidaan', logo: null, verified: true, phone: '', email: '', website: '', city: '' };
    return { id: o.id, name: o.name, logo: o.logo, verified: o.status === 'verified', phone: o.phone, email: o.email, website: o.website, city: o.address.city };
  };
  /** Players see a tournament once it is published by a verified organisation, or by MM for an individual. */
  const isPublic = (t: OrgTournament) => t.status === 'published' && (t.organiser.kind === 'individual' || s().organisations[t.orgId]?.status === 'verified');

  /** Teams (or players) registered and not rejected or withdrawn. */
  const teamsIn = (tid: string) => Object.values(s().entries).filter((e) => e.tournamentId === tid && (e.status === 'pending' || e.status === 'approved'));

  // ---------- status ----------
  const stageOf = (t: OrgTournament): RequestStage | null => {
    if (t.organiser.kind !== 'individual' || t.status === 'withdrawn') return null;
    if (t.status === 'draft') return 'draft';
    if (t.status === 'submitted') return 'submitted';
    if (t.status === 'published') {
      const ph = phaseOf(t, today());
      return ph === 'live' ? 'live' : ph === 'completed' ? 'completed' : 'in_preparation';
    }
    const r = mmRequestOf(t);
    if (t.status === 'under_review' || t.status === 'approved') {
      if (r?.status === 'quotation_sent') return 'quotation_sent';
      if (r?.status === 'accepted') return 'awaiting_confirmation';
      if (r && ['confirmed', 'assigned', 'in_progress', 'completed'].includes(r.status)) return 'confirmed';
    }
    return 'under_review';
  };
  const stageDates = (t: OrgTournament): Partial<Record<RequestStage, string>> => {
    if (t.organiser.kind !== 'individual') return {};
    const out: Partial<Record<RequestStage, string>> = { draft: t.createdAt };
    for (const a of auditOf('tournament', t.id).reverse()) {
      if (a.action === 'submitted') out.submitted = a.at;
      if (a.action === 'start_review') out.under_review = a.at;
      if (a.action === 'published') out.in_preparation = a.at;
    }
    const r = mmRequestOf(t);
    if (r?.quote) out.quotation_sent = r.quote.sentAt;
    const accepted = r ? auditOf('service', r.id).find((a) => a.action === 'quotation_accepted') : null;
    if (accepted) out.awaiting_confirmation = accepted.at;
    if (r?.agreementSignedAt) out.confirmed = r.agreementSignedAt;
    if (t.status === 'published') out.live = t.schedule.startDate;
    return out;
  };
  /** "We run it" (MM Organised): publishing also needs MM's quotation accepted and the agreement signed. Other models: nothing extra. */
  const agreementReady = (t: OrgTournament) => t.management.model !== 'mm_organised' || !!mmRequestOf(t)?.agreementSignedAt;
  const shortDate = (isoOrYmd: string | null | undefined) => {
    if (!isoOrYmd) return '';
    const d = new Date(isoOrYmd.length === 10 ? `${isoOrYmd}T00:00:00` : isoOrYmd);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };
  /** The checks a tournament waits on. Organisations: organisation, representative, the tournament, venue & services. */
  const checksFor = (t: OrgTournament): StatusCheck[] => {
    const trn: StatusCheck =
      t.status === 'approved' || t.status === 'published'
        ? { id: 'tournament', label: 'Tournament details', status: 'ok', note: `Approved ${shortDate(t.approvedAt)}` }
        : t.status === 'changes_required' || t.status === 'rejected' || t.status === 'suspended' || t.status === 'withdrawn'
          ? { id: 'tournament', label: 'Tournament details', status: 'bad', note: t.reviewNote ?? 'Changes needed' }
          : t.status === 'draft'
            ? { id: 'tournament', label: 'Tournament details', status: 'wait', note: 'Not submitted yet' }
            : { id: 'tournament', label: 'Tournament details', status: 'wait', note: `In review since ${shortDate(t.submittedAt)}` };
    if (t.organiser.kind === 'individual') {
      const p = s().individuals[t.organiser.profileId];
      const id = p?.identity.status ?? 'none';
      const r = mmRequestOf(t);
      // The organiser's identity is shown in Profile, not here.
      void id;
      return [
        trn,
        {
          id: 'agreement',
          label: 'Quotation & agreement',
          status: r?.agreementSignedAt ? 'ok' : 'wait',
          note: r?.agreementSignedAt ? `Signed ${shortDate(r.agreementSignedAt)}` : 'After review',
        },
      ];
    }
    // The organisation's own checks live in Profile; a tournament shows its own two.
    const live = t.venues.map((v) => s().venues[v.venueId]?.status ?? v.status);
    const reqs = Object.values(s().requests).filter((r) => r.tournamentId === t.id && r.status !== 'cancelled');
    const venueOk = t.status === 'approved' || t.status === 'published' || (live.length > 0 && live.every((x) => x === 'verified') && reqs.every((r) => r.status !== 'requested'));
    const venue: StatusCheck = live.includes('rejected')
      ? { id: 'venue', label: 'Venue & requested services', status: 'bad', note: 'A venue was rejected' }
      : venueOk
        ? { id: 'venue', label: 'Venue & requested services', status: 'ok', note: 'Checked' }
        : { id: 'venue', label: 'Venue & requested services', status: 'wait', note: t.status === 'draft' ? 'Not submitted yet' : `In review since ${shortDate(t.submittedAt)}` };
    return [trn, venue];
  };
  const summary = (t: OrgTournament): OrgTournamentSummary => ({
    id: t.id,
    orgId: t.orgId,
    status: t.status,
    lastStep: t.lastStep,
    changesPendingReview: t.changesPendingReview,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    reviewNote: t.reviewNote,
    name: t.basics.name || 'Untitled tournament',
    sport: t.basics.sport,
    startDate: t.schedule.startDate,
    endDate: t.schedule.endDate,
    venueName: t.venues.find((v) => v.primary)?.name ?? t.venues[0]?.name ?? null,
    model: t.management.model,
    phase: phaseOf(t, today()),
    orgName: t.organiser.kind === 'individual' ? (s().individuals[t.organiser.profileId]?.name ?? '') : (s().organisations[t.orgId]?.name ?? ''),
    withdrawal: t.withdrawal ? clone(t.withdrawal) : null,
    organiserKind: t.organiser.kind,
    stage: stageOf(t),
  });
  const tournamentView = (t: OrgTournament, role: OrgRole | null): OrgTournamentView => {
    const p = t.organiser.kind === 'individual' ? s().individuals[t.organiser.profileId] : null;
    const o = s().organisations[t.orgId];
    const checks = checksFor(t);
    return {
      ...clone(t),
      org: p
        ? { id: p.id, name: p.name, status: p.identity.status === 'verified' ? 'verified' : 'under_review', logo: p.photo }
        : { id: o!.id, name: o!.name, status: o!.status, logo: o!.logo },
      individual: p ? { name: p.name, phone: p.phone, area: `${p.localBody}, ${p.district}`, identity: p.identity.status } : null,
      stage: stageOf(t),
      stageDates: stageDates(t),
      checks,
      // Organisations publish once every check passes; individual tournaments are published by Mera Maidaan.
      canPublish: !p && t.status === 'approved' && o?.status === 'verified' && checks.every((c) => c.status === 'ok') && agreementReady(t) && perms(role).includes('publish'),
      myRole: role,
      permissions: perms(role),
      requests: clone(Object.values(s().requests).filter((r) => r.tournamentId === t.id)),
      audit: clone(auditOf('tournament', t.id)),
      phase: phaseOf(t, today()),
    };
  };
  const snapshot = (v: Venue, primary: boolean): VenueSnapshot => ({
    venueId: v.id,
    name: v.name,
    type: v.type,
    ownership: v.ownership,
    address: clone(v.address),
    location: v.location ? { ...v.location } : null,
    sports: [...v.sports],
    facilities: [...v.facilities],
    capacity: v.capacity,
    status: v.status,
    authorisation: { kind: v.authorisation.kind, reference: v.authorisation.reference, validUntil: v.authorisation.validUntil },
    primary,
    snapshotAt: iso(),
  });
  const publicView = (t: OrgTournament): PublishedTournament => {
    const v = t.venues.find((x) => x.primary) ?? t.venues[0];
    const cfg = sportConfig(t.basics.sport);
    return {
      id: t.id,
      name: t.basics.name,
      sport: t.basics.sport,
      orgName: organiserCard(t).name,
      venue: v ? { name: v.name, area: v.address.city || v.address.district, location: v.location ? { lat: v.location.lat, lng: v.location.lng } : null } : null,
      format: `${cfg?.durationUnit === 'overs' ? `T${t.format.matchDuration} · ` : ''}${formatLabel(t.format.type)}`,
      startDate: t.schedule.startDate,
      endDate: t.schedule.endDate,
      regOpen: t.schedule.regOpen,
      regClose: t.schedule.regClose,
      mode: t.registration.mode,
      teamSize: t.format.playersPerTeam,
      squadSize: t.registration.teamSize,
      fee: t.registration.feeType === 'paid' ? t.registration.fee : 0,
      feeUnit: t.registration.feeUnit,
      maxTeams: t.format.maxTeams,
      prizePool: t.prizes.winner + t.prizes.runnerUp,
      prizeSplit: [t.prizes.winner, t.prizes.runnerUp, 0],
      skill: t.registration.skill,
      rules: t.prizes.rules
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 12),
      publishedAt: t.publishedAt ?? t.updatedAt,
      entriesCount: Object.values(s().entries).filter((e) => e.tournamentId === t.id && e.status === 'approved').length,
      preview: Object.values(s().entries)
        .filter((e) => e.tournamentId === t.id && e.status === 'approved')
        .slice(0, 4)
        .map((e) =>
          e.name
            .split(/\s+/)
            .map((w) => w[0])
            .join('')
            .slice(0, 3)
            .toUpperCase(),
        ),
    };
  };

  // ---------- input cleaning ----------
  const cleanOrg = (i: OrganisationInput): OrganisationInput => ({
    name: trim(i.name, 120),
    type: i.type,
    logo: checkFile(i.logo, 'image'),
    sports: [...new Set((i.sports ?? []).filter((x) => !!sportConfig(x)))],
    registrationNumber: trim(i.registrationNumber, 60),
    address: {
      line: trim(i.address?.line, 200),
      city: trim(i.address?.city, 60),
      district: trim(i.address?.district, 40),
      state: trim(i.address?.state, 40),
      pin: trim(i.address?.pin, 6),
    },
    phone: trim(i.phone, 20),
    email: trim(i.email, 120).toLowerCase(),
    website: trim(i.website, 200),
    representative: {
      name: trim(i.representative?.name, 80),
      designation: trim(i.representative?.designation, 80),
      idType: trim(i.representative?.idType, 40),
      idNumber: trim(i.representative?.idNumber, 40),
      ...(i.representative?.self ? { self: true } : {}),
    },
  });
  const cleanVenue = (i: VenueInput): VenueInput => ({
    name: trim(i.name, 120),
    type: i.type,
    ownership: i.ownership === 'external' ? 'external' : 'organisation',
    sports: [...new Set((i.sports ?? []).filter((x) => !!sportConfig(x)))],
    address: {
      line: trim(i.address?.line, 200),
      city: trim(i.address?.city, 60),
      district: trim(i.address?.district, 40),
      state: trim(i.address?.state, 40),
      pin: trim(i.address?.pin, 6),
    },
    location: i.location && Number.isFinite(i.location.lat) && Number.isFinite(i.location.lng) ? { lat: +i.location.lat.toFixed(6), lng: +i.location.lng.toFixed(6) } : null,
    photos: (i.photos ?? []).slice(0, 8).map((p) => checkFile(p, 'image')!),
    facilities: [...new Set((i.facilities ?? []).map((x) => trim(x, 40)).filter(Boolean))],
    capacity: i.capacity === null || i.capacity === undefined ? null : Number(i.capacity),
    contactName: trim(i.contactName, 80),
    contactPhone: trim(i.contactPhone, 20),
    authorisation: {
      kind: i.authorisation?.kind,
      reference: trim(i.authorisation?.reference, 120),
      validUntil: i.authorisation?.validUntil ?? null,
      document: checkFile(i.authorisation?.document ?? null, 'document'),
    },
  });

  const { ops, onServiceAssigned } = createOperations({
    s,
    iso,
    today,
    id,
    trim,
    requireUser,
    requireAdmin,
    isAdmin,
    requirePerm,
    viewOrg,
    tournamentOr404,
    tournamentView,
    audit,
    changed,
    notify,
    checkFile,
    requireOperator,
    viewTournament,
    canView,
    organiserCard,
    peopleOf,
    isPublic,
  });

  const server = {
    store,

    // ======================= Organisations =======================
    async myOrganisations(ctx: Ctx): Promise<MyOrganisation[]> {
      const u = requireUser(ctx);
      return s()
        .members.filter((m) => m.userId === u.id)
        .map((m) => myOrgView(s().organisations[m.orgId]!, m.role))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    async getOrganisation(ctx: Ctx, orgId: string): Promise<MyOrganisation> {
      const { o, role } = viewOrg(ctx, orgId);
      return myOrgView(o, role);
    },
    /** Create (you become the owner and authorised representative) or update. Locked while MM reviews it. */
    async saveOrganisation(ctx: Ctx, input: OrganisationInput, orgId?: string): Promise<MyOrganisation> {
      const u = requireUser(ctx);
      const clean = cleanOrg(input);
      if (clean.name.length < 3) throw new OrganiseError('VALIDATION', 'Enter the organisation’s name.', { name: 'required' });
      if (!orgId) {
        if (s().members.filter((m) => m.userId === u.id && m.role === 'owner').length >= MAX_ORGANISATIONS)
          throw new OrganiseError('CONFLICT', `You can have up to ${MAX_ORGANISATIONS} organisations. Delete one to add another.`);
        const o: Organisation = { ...clean, id: id('org'), status: 'not_submitted', documents: [], reviewNote: null, createdAt: iso(), submittedAt: null, verifiedAt: null };
        s().organisations[o.id] = o;
        s().members.push({ orgId: o.id, userId: u.id, name: u.name, role: 'owner', addedAt: iso() });
        audit(ctx, 'organisation', o.id, 'created');
        return changed(myOrgView(o, 'owner'));
      }
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (o.status === 'submitted' || o.status === 'under_review')
        throw new OrganiseError('INVALID_STATUS', 'Mera Maidaan is reviewing this organisation. You can edit it after the review.');
      if (o.status === 'rejected' || o.status === 'suspended') throw new OrganiseError('INVALID_STATUS', 'Contact Mera Maidaan to change this organisation.');
      if (o.status === 'verified') {
        // Verified identity can't be changed here: it would bypass verification.
        const locked = (['name', 'type', 'registrationNumber'] as const).filter((k) => clean[k] !== o[k]);
        if (locked.length || JSON.stringify(clean.representative) !== JSON.stringify(o.representative))
          throw new OrganiseError('INVALID_STATUS', 'Verified details (name, type, registration number, representative) can only be changed by Mera Maidaan.', {
            locked: locked.join(',') || 'representative',
          });
      }
      Object.assign(o, clean);
      audit(ctx, 'organisation', o.id, 'edited');
      return changed(myOrgView(o, role));
    },
    /**
     * Owner only, and not while a tournament still needs it (`holdsOrganisation`). Its members, documents, checks and
     * unsent tournaments go; the name stays on finished tournaments, so players keep their results.
     */
    async deleteOrganisation(ctx: Ctx, orgId: string): Promise<{ ok: true }> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      if (role !== 'owner') throw new OrganiseError('FORBIDDEN', 'Only the owner can delete this organisation.');
      const o = orgOr404(orgId);
      if (o.status === 'suspended') throw new OrganiseError('INVALID_STATUS', 'Contact Mera Maidaan to delete this organisation.');
      const ts = Object.values(s().tournaments).filter((t) => t.orgId === orgId);
      const held = ts.find((t) => holdsOrganisation({ status: t.status, phase: phaseOf(t, today()) }));
      if (held) throw new OrganiseError('INVALID_STATUS', `${held.basics.name} has to finish before you can delete ${o.name}.`);
      for (const t of ts.filter((x) => x.status !== 'published')) {
        for (const q of Object.values(s().requests)) if (q.tournamentId === t.id) delete s().requests[q.id];
        delete s().tournaments[t.id];
      }
      for (const v of Object.values(s().venues)) if (v.orgId === orgId) v.archived = true;
      for (const c of checksOf(orgId)) delete s().verifications[c.id];
      s().members = s().members.filter((m) => m.orgId !== orgId);
      Object.assign(o, {
        // An organisation that was still with MM leaves its queue.
        status: o.status === 'verified' ? 'verified' : 'not_submitted',
        documents: [],
        logo: null,
        phone: '',
        email: '',
        website: '',
        registrationNumber: '',
        representative: { name: '', designation: '', idType: '', idNumber: '' },
        deletedAt: iso(),
      });
      audit(ctx, 'organisation', orgId, 'deleted');
      return changed({ ok: true as const });
    },
    async addOrgDocument(ctx: Ctx, orgId: string, kind: OrgDocument['kind'], file: FileRef): Promise<MyOrganisation> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (!['not_submitted', 'changes_required'].includes(o.status))
        throw new OrganiseError('INVALID_STATUS', 'Documents can be changed before submitting, or when MM asks for changes.');
      o.documents.push({ id: id('doc'), kind, file: checkFile(file, 'document')!, uploadedAt: iso() });
      audit(ctx, 'organisation', o.id, 'document_added', kind);
      return changed(myOrgView(o, role));
    },
    /** Profile › "Update documents": replace the registration certificate or authorisation letter, also while MM reviews it. */
    async replaceOrgDocument(ctx: Ctx, orgId: string, kind: 'registration' | 'authorisation', file: FileRef): Promise<MyOrganisation> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (!['not_submitted', 'submitted', 'under_review', 'changes_required'].includes(o.status))
        throw new OrganiseError('INVALID_STATUS', o.status === 'verified' ? 'Verified organisations change documents through Mera Maidaan.' : 'Documents can’t be changed now.');
      if (kind !== 'registration' && kind !== 'authorisation') throw new OrganiseError('VALIDATION', 'Pick a document.', { kind: 'invalid' });
      o.documents = [...o.documents.filter((d) => d.kind !== kind), { id: id('doc'), kind, file: checkFile(file, 'document')!, uploadedAt: iso() }];
      audit(ctx, 'organisation', o.id, 'document_replaced', kind);
      return changed(myOrgView(o, role));
    },
    async removeOrgDocument(ctx: Ctx, orgId: string, docId: string): Promise<MyOrganisation> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (!['not_submitted', 'changes_required'].includes(o.status))
        throw new OrganiseError('INVALID_STATUS', 'Documents can be changed before submitting, or when MM asks for changes.');
      o.documents = o.documents.filter((d) => d.id !== docId);
      return changed(myOrgView(o, role));
    },
    async submitOrganisation(ctx: Ctx, orgId: string): Promise<MyOrganisation> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (!['not_submitted', 'changes_required'].includes(o.status)) throw new OrganiseError('INVALID_STATUS', 'This organisation has already been submitted.');
      const issues = organisationIssues(o);
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', issues.documents ?? 'Complete the highlighted details first.', issues);
      o.status = 'submitted';
      o.submittedAt = iso();
      o.reviewNote = null;
      openChecks(o);
      syncOrg(o);
      audit(ctx, 'organisation', o.id, 'submitted');
      notify(ownersOf(o.id), 'Organisation sent for verification', 'Usually 1–2 working days. We will let you know.', PROFILE_LINK, { event: 'org_submitted', tone: 'wait' });
      return changed(myOrgView(o, role));
    },
    /**
     * One-screen registration: save the organisation, its documents, and submit both checks (organisation and
     * representative) in one go. The signed-in user is the representative unless "someone else" is filled in.
     * Missing required documents are refused with "Upload the … to continue".
     */
    async registerOrganisation(ctx: Ctx, input: OrganisationInput, docs: { kind: OrgDocument['kind']; file: FileRef }[], orgId?: string): Promise<MyOrganisation> {
      const u = requireUser(ctx);
      const missing = requiredOrgDocs(input.type).filter((k) => !docs.some((d) => d.kind === k && d.file));
      if (missing.length)
        throw new OrganiseError(
          'VALIDATION',
          `Upload the ${missing.map((k) => (k === 'registration' ? 'registration certificate' : 'authorisation letter')).join(' and the ')} to continue`,
          {
            documents: missing.join(','),
          },
        );
      const rep = input.representative.self ? { ...input.representative, name: u.name, idType: 'Mera Maidaan verified profile', idNumber: u.id, self: true } : input.representative;
      const issues = organisationIssues({ ...input, representative: rep });
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', 'Complete the highlighted details first.', issues);
      const saved = await server.saveOrganisation(ctx, { ...input, representative: rep }, orgId);
      const o = orgOr404(saved.id);
      const files = docs.map((d) => ({ id: id('doc'), kind: d.kind, file: checkFile(d.file, 'document')!, uploadedAt: iso() }));
      o.documents = [...o.documents.filter((d) => !files.some((f) => f.kind === d.kind)), ...files];
      return server.submitOrganisation(ctx, o.id);
    },

    // ======================= Profile › Organiser accounts =======================
    /** GET /organiser/accounts: the individual organiser account and each organisation the user belongs to, with their checks. */
    async organiserAccounts(ctx: Ctx): Promise<OrganiserAccount[]> {
      const u = requireUser(ctx);
      const out: OrganiserAccount[] = [];
      const p = profileOf(u.id);
      if (p) {
        const idn = p.identity;
        const status = idn.status === 'verified' ? 'verified' : idn.status === 'pending' ? 'in_review' : idn.status === 'rejected' ? 'needs_changes' : 'not_submitted';
        out.push({
          kind: 'individual',
          id: p.id,
          name: p.name,
          detail:
            idn.status === 'verified'
              ? `Identity verified · ${idn.method === 'digilocker' ? 'Aadhaar via DigiLocker' : 'ID checked by Mera Maidaan'}`
              : idn.status === 'pending'
                ? 'ID with Mera Maidaan'
                : idn.status === 'rejected'
                  ? 'Identity not verified'
                  : 'Verify your identity to send requests',
          logo: p.photo,
          status,
          checks: [],
          verifiedAt: idn.status === 'verified' ? idn.at : null,
          note: idn.status === 'rejected' ? (idn.note ?? 'Upload a clearer ID.') : null,
          fix: idn.status === 'rejected' || idn.status === 'none' ? 'identity' : null,
          canManage: true,
        });
      }
      for (const m of s().members.filter((x) => x.userId === u.id)) {
        const o = s().organisations[m.orgId];
        if (!o) continue;
        const checks = checksOf(o.id);
        const of = (c: 'organisation' | 'representative') => checks.find((x) => x.check === c);
        const tone = (v?: OrganisationVerification): 'ok' | 'wait' | 'bad' =>
          v?.status === 'verified' ? 'ok' : v?.status === 'changes_required' || v?.status === 'rejected' ? 'bad' : 'wait';
        const doc = (kind: 'registration' | 'authorisation', follows: 'organisation' | 'representative') => {
          const has = o.documents.some((d) => d.kind === kind);
          return { status: has ? (tone(of(follows)) === 'ok' ? ('ok' as const) : ('wait' as const)) : ('bad' as const), note: has ? null : 'Not uploaded yet' };
        };
        const rows: OrganiserAccount['checks'] = [
          {
            id: 'organisation',
            label: 'Organisation details',
            status: tone(of('organisation')),
            note: tone(of('organisation')) === 'bad' ? (of('organisation')?.note ?? null) : null,
          },
          {
            id: 'representative',
            label: o.representative.self && m.role === 'owner' ? 'You (representative)' : `${o.representative.name || 'Representative'} (representative)`,
            status: tone(of('representative')),
            note: tone(of('representative')) === 'bad' ? (of('representative')?.note ?? null) : null,
          },
          ...(regOptional(o.type) ? [] : [{ id: 'registration' as const, label: 'Registration certificate', ...doc('registration', 'organisation') }]),
          { id: 'authorisation', label: 'Authorisation letter', ...doc('authorisation', 'representative') },
        ];
        const status =
          o.status === 'verified'
            ? 'verified'
            : o.status === 'changes_required' || o.status === 'rejected' || o.status === 'suspended'
              ? 'needs_changes'
              : o.status === 'not_submitted'
                ? 'not_submitted'
                : 'in_review';
        const bad = rows.find((r) => r.status === 'bad');
        const designation =
          o.representative.self && m.role === 'owner' && o.representative.designation
            ? o.representative.designation
            : { owner: 'Owner', admin: 'Admin', organiser: 'Organiser', viewer: 'Viewer' }[m.role];
        out.push({
          kind: 'organisation',
          id: o.id,
          name: o.name,
          detail: `${orgTypeLabel(o.type)} · you are ${designation.toLowerCase()}`,
          logo: o.logo,
          status,
          checks: rows,
          verifiedAt:
            o.status === 'verified'
              ? (o.verifiedAt ??
                checks
                  .map((c) => c.updatedAt)
                  .sort()
                  .pop() ??
                null)
              : null,
          note: status === 'needs_changes' ? (o.reviewNote ?? bad?.note ?? 'Mera Maidaan needs a change.') : null,
          fix: status === 'needs_changes' ? (bad?.id ?? 'organisation') : null,
          canManage: m.role === 'owner' || m.role === 'admin',
        });
      }
      return clone(out);
    },
    /** Profile › "Verification updates": push and in-app notifications about verification and tournament checks. On by default. */
    async notificationPrefs(ctx: Ctx): Promise<NotificationPrefs> {
      const u = requireUser(ctx);
      return { verificationUpdates: s().prefs?.[u.id]?.verificationUpdates ?? true };
    },
    async setNotificationPrefs(ctx: Ctx, prefs: NotificationPrefs): Promise<NotificationPrefs> {
      const u = requireUser(ctx);
      s().prefs ??= {};
      s().prefs[u.id] = { verificationUpdates: prefs.verificationUpdates !== false };
      return changed({ ...s().prefs[u.id]! });
    },

    // ======================= Individual organisers =======================
    async myIndividualProfile(ctx: Ctx): Promise<IndividualProfile | null> {
      const u = requireUser(ctx);
      return clone(profileOf(u.id));
    },
    /** Asked once and reused for every request. The mobile number is the one verified at sign-in. */
    async saveIndividualProfile(ctx: Ctx, input: IndividualInput & { phone?: string }): Promise<IndividualProfile> {
      const u = requireUser(ctx);
      const clean: IndividualInput = {
        name: trim(input.name, 80),
        photo: checkFile(input.photo ?? null, 'image'),
        email: trim(input.email, 120).toLowerCase(),
        address: trim(input.address, 200),
        district: trim(input.district, 40),
        localBody: trim(input.localBody, 80),
      };
      const p = profileOf(u.id);
      // The photo and identity are checked when a request is created, so the details can be saved before them.
      const issues = individualIssues({ ...clean, identity: { method: null, status: 'verified', ref: null, file: null, at: null, note: null } });
      delete issues.photo;
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', 'Complete the highlighted details first.', issues);
      if (p) {
        Object.assign(p, clean, { updatedAt: iso() });
        return changed(clone(p));
      }
      const row: IndividualProfile = {
        ...clean,
        id: id('ind'),
        userId: u.id,
        phone: trim(input.phone, 20),
        identity: { method: null, status: 'none', ref: null, file: null, at: null, note: null },
        createdAt: iso(),
        updatedAt: iso(),
      };
      s().individuals[row.id] = row;
      return changed(clone(row));
    },
    /** DigiLocker verifies at once (stubbed in-app with a reference); an uploaded ID waits for MM with the request. */
    async verifyIdentity(ctx: Ctx, method: 'digilocker' | 'upload', file: FileRef | null = null): Promise<IndividualProfile> {
      const u = requireUser(ctx);
      const p = profileOf(u.id);
      if (!p) throw new OrganiseError('NOT_FOUND', 'Save your details first.');
      if (p.identity.status === 'verified') return clone(p);
      if (method === 'upload' && !file) throw new OrganiseError('VALIDATION', 'Upload a government ID.', { identity: 'required' });
      p.identity =
        method === 'digilocker'
          ? {
              method,
              status: 'verified',
              ref: `DL-${Math.floor(now() % 1e8)
                .toString(36)
                .toUpperCase()}`,
              file: null,
              at: iso(),
              note: null,
            }
          : { method, status: 'pending', ref: null, file: checkFile(file, 'document'), at: iso(), note: null };
      p.updatedAt = iso();
      return changed(clone(p));
    },

    // ---------- members ----------
    async addMember(ctx: Ctx, orgId: string, input: { userId: string; mmId?: string; name: string; role: OrgRole }): Promise<MyOrganisation> {
      const { role: mine } = requirePerm(ctx, orgId, 'manage_members');
      if (!ORG_ROLES.includes(input.role)) throw new OrganiseError('VALIDATION', 'Pick a role.', { role: 'invalid' });
      if (input.role === 'owner' && mine !== 'owner') throw new OrganiseError('FORBIDDEN', 'Only an owner can add another owner.');
      const userId = trim(input.userId, 40); // the screen looks it up from the MM ID typed
      if (!/^MM_[a-z0-9]{4,}$/.test(userId)) throw new OrganiseError('VALIDATION', 'Enter their Mera Maidaan ID, like MM-4827-1936.', { userId: 'invalid' });
      if (s().members.some((m) => m.orgId === orgId && m.userId === userId)) throw new OrganiseError('DUPLICATE_MEMBER', 'They are already a member.');
      const name = trim(input.name, 80) || s().users[userId]?.name || userId;
      s().users[userId] ??= { id: userId, name };
      s().members.push({ orgId, userId, ...(input.mmId && { mmId: trim(input.mmId, 12) }), name, role: input.role, addedAt: iso() });
      audit(ctx, 'organisation', orgId, 'member_added', `${name} · ${input.role}`);
      return changed(myOrgView(orgOr404(orgId), mine));
    },
    async updateMember(ctx: Ctx, orgId: string, userId: string, role: OrgRole | null): Promise<MyOrganisation> {
      const { u, role: mine } = requirePerm(ctx, orgId, 'manage_members');
      const m = s().members.find((x) => x.orgId === orgId && x.userId === userId);
      if (!m) throw new OrganiseError('NOT_FOUND', 'Member not found.');
      if ((m.role === 'owner' || role === 'owner') && mine !== 'owner') throw new OrganiseError('FORBIDDEN', 'Only an owner can change an owner.');
      const owners = s().members.filter((x) => x.orgId === orgId && x.role === 'owner');
      if (m.role === 'owner' && role !== 'owner' && owners.length === 1) throw new OrganiseError('LAST_OWNER', 'Add another owner before removing or changing the last one.');
      if (role === null) s().members = s().members.filter((x) => x !== m);
      else m.role = role;
      audit(ctx, 'organisation', orgId, role ? 'member_role_changed' : 'member_removed', `${m.name}${role ? ` · ${role}` : ''}`);
      return changed(myOrgView(orgOr404(orgId), roleIn(orgId, u.id)));
    },

    // ======================= Venues =======================
    async listVenues(ctx: Ctx, orgId: string, includeArchived = false): Promise<Venue[]> {
      viewOrg(ctx, orgId);
      return clone(
        Object.values(s().venues)
          .filter((v) => v.orgId === orgId && (includeArchived || !v.archived))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    },
    /** New venues wait for MM venue verification (separate from the organisation's). Changing where or how it's held re-opens it. */
    async saveVenue(ctx: Ctx, orgId: string, input: VenueInput, venueId?: string): Promise<Venue> {
      requirePerm(ctx, orgId, 'manage_venues');
      const clean = cleanVenue(input);
      const issues = venueIssues(clean);
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', 'Complete the highlighted details first.', issues);
      if (!venueId) {
        const v: Venue = { ...clean, id: id('ven'), orgId, ownerType: 'org', status: 'pending', reviewNote: null, archived: false, createdAt: iso(), updatedAt: iso() };
        s().venues[v.id] = v;
        audit(ctx, 'venue', v.id, 'created');
        return changed(clone(v));
      }
      const v = s().venues[venueId];
      if (!v || v.orgId !== orgId) throw new OrganiseError('NOT_FOUND', 'Venue not found.');
      if (v.archived) throw new OrganiseError('INVALID_STATUS', 'Restore the venue before editing it.');
      const reverify =
        JSON.stringify([v.address, v.location, v.ownership, v.authorisation.kind, v.authorisation.reference]) !==
        JSON.stringify([clean.address, clean.location, clean.ownership, clean.authorisation.kind, clean.authorisation.reference]);
      Object.assign(v, clean, { updatedAt: iso() });
      if (reverify && v.status !== 'pending') {
        v.status = 'pending';
        v.reviewNote = null;
        audit(ctx, 'venue', v.id, 'edited', 'Location or authorisation changed: sent for verification again.');
      } else audit(ctx, 'venue', v.id, 'edited');
      return changed(clone(v));
    },
    /**
     * Step 1's venue cards: the organiser's saved venues first ("Saved"), then venues Mera Maidaan lists that support
     * the sport, nearest to the organiser's district first.
     */
    /** Venues for step 1. With dates, venues another live tournament uses on any of those days are left out. */
    async suggestedVenues(ctx: Ctx, sport: string, orgId: string | null = null, dates?: { start: string; end: string; exceptId?: string }): Promise<SuggestedVenue[]> {
      const u = requireUser(ctx);
      let owner: string;
      let district: string;
      if (orgId) {
        const { o } = viewOrg(ctx, orgId);
        owner = o.id;
        district = o.address.district;
      } else {
        const p = profileOf(u.id);
        if (!p) throw new OrganiseError('NOT_FOUND', 'Save your details first.');
        owner = p.id;
        district = p.district;
      }
      const from = DISTRICT_CENTRES[district as (typeof KERALA_DISTRICTS)[number]] ?? null;
      const km = (v: Venue) => {
        if (!from || !v.location) return null;
        const R = 6371;
        const rad = (x: number) => (x * Math.PI) / 180;
        const dLat = rad(v.location.lat - from.lat);
        const dLng = rad(v.location.lng - from.lng);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(from.lat)) * Math.cos(rad(v.location.lat)) * Math.sin(dLng / 2) ** 2;
        return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
      };
      const busy = new Set<string>();
      if (dates)
        for (const t of Object.values(s().tournaments))
          if (
            t.id !== dates.exceptId &&
            ['submitted', 'under_review', 'changes_required', 'approved', 'published'].includes(t.status) &&
            t.schedule.startDate <= dates.end &&
            t.schedule.endDate >= dates.start
          )
            for (const v of t.venues) busy.add(v.venueId);
      return Object.values(s().venues)
        .filter((v) => !v.archived && v.status !== 'rejected' && !busy.has(v.id) && (v.orgId === owner || (v.ownerType === 'mm' && v.sports.includes(sport))))
        .map((v) => ({
          id: v.id,
          name: v.name,
          km: km(v),
          courts: v.courts ?? 1,
          sport: v.sports.length > 1 ? 'multi-sport' : (v.sports[0] ?? sport),
          saved: v.orgId === owner,
          area: v.address.city,
          status: v.status,
        }))
        .sort((a, b) => Number(b.saved) - Number(a.saved) || (a.km ?? 999) - (b.km ?? 999));
    },
    /**
     * Step 1's "Create AI poster": a 16:9 poster from the tournament's name, sport, dates and venue. `variant` gives a
     * new look (Regenerate); `text` is the organiser's own title / tagline (Edit text). Nothing is saved until the
     * tournament is saved with it.
     */
    async generatePoster(ctx: Ctx, input: PosterInput): Promise<FileRef> {
      requireUser(ctx);
      if (!sportConfig(input.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport first.', { sport: 'invalid' });
      const text = input.text ? { title: trim(input.text.title, 80), tagline: trim(input.text.tagline, 120) } : null;
      return makePoster({
        name: trim(input.name, 100),
        sport: input.sport,
        startDate: String(input.startDate),
        endDate: String(input.endDate),
        venue: trim(input.venue, 120),
        variant: Math.abs(Math.trunc(Number(input.variant) || 0)),
        text,
      });
    },
    /**
     * "Enter a venue myself" on step 1: a venue with just a name, address, map pin and permission. Saved to the
     * organiser's venues and sent for MM verification; the rest is filled in from the organiser and the PIN.
     */
    async quickVenue(ctx: Ctx, input: QuickVenueInput, sport: string, orgId: string | null = null): Promise<Venue> {
      const u = requireUser(ctx);
      const name = trim(input.name, 120);
      const line = trim(input.address, 200);
      const errs: Record<string, string> = {};
      if (name.length < 3) errs.name = 'Enter the venue name.';
      if (line.length < 5) errs.address = 'Enter the address.';
      if (!['owned', 'booking', 'permission'].includes(input.permission)) errs.permission = 'Pick how you can use it.';
      if (input.permission === 'permission' && !input.letter) errs.letter = 'Upload the permission letter.';
      if (Object.keys(errs).length) throw new OrganiseError('VALIDATION', errs.letter && Object.keys(errs).length === 1 ? errs.letter : 'Complete the venue first.', errs);
      let owner: string;
      let ownerType: Venue['ownerType'];
      let base: { district: string; city: string; pin: string; contactName: string; contactPhone: string };
      if (orgId) {
        requirePerm(ctx, orgId, 'manage_venues');
        const o = orgOr404(orgId);
        owner = o.id;
        ownerType = 'org';
        base = { district: o.address.district, city: o.address.city, pin: o.address.pin, contactName: o.representative.name, contactPhone: o.phone };
      } else {
        const p = profileOf(u.id);
        if (!p) throw new OrganiseError('NOT_FOUND', 'Save your details first.');
        owner = p.id;
        ownerType = 'individual';
        base = { district: p.district, city: p.localBody, pin: '', contactName: p.name, contactPhone: p.phone };
      }
      const pin = trim(input.pin, 6);
      const found = pinLookup(pin);
      const centre = DISTRICT_CENTRES[(found?.district ?? base.district) as (typeof KERALA_DISTRICTS)[number]];
      const letter = checkFile(input.letter, 'document');
      const owned = input.permission === 'owned';
      const v: Venue = {
        name,
        type: sport === 'badminton' || sport === 'pickleball' ? 'indoor' : 'ground',
        ownership: owned ? 'organisation' : 'external',
        sports: sportConfig(sport) ? [sport] : [],
        address: { line, city: found?.city ?? base.city, district: found?.district ?? base.district, state: 'Kerala', pin: found ? pin : base.pin },
        location: input.location ?? (centre ? { ...centre } : null),
        photos: [],
        facilities: [],
        capacity: null,
        courts: null,
        contactName: base.contactName,
        contactPhone: base.contactPhone,
        authorisation: {
          kind: input.permission,
          reference: letter?.name ?? (owned ? 'Owned' : input.permission === 'booking' ? 'Booking to be confirmed' : 'Permission letter to follow'),
          validUntil: null,
          document: letter,
        },
        id: id('ven'),
        orgId: owner,
        ownerType,
        status: 'pending',
        reviewNote: null,
        archived: false,
        createdAt: iso(),
        updatedAt: iso(),
      };
      s().venues[v.id] = v;
      audit(ctx, 'venue', v.id, 'created', 'Entered on the tournament form');
      return changed(clone(v));
    },
    async archiveVenue(ctx: Ctx, orgId: string, venueId: string, archived: boolean): Promise<Venue> {
      requirePerm(ctx, orgId, 'manage_venues');
      const v = s().venues[venueId];
      if (!v || v.orgId !== orgId) throw new OrganiseError('NOT_FOUND', 'Venue not found.');
      v.archived = archived;
      v.updatedAt = iso();
      audit(ctx, 'venue', v.id, archived ? 'archived' : 'restored');
      return changed(clone(v));
    },

    // ======================= Tournaments =======================
    async listOrgTournaments(ctx: Ctx, orgId?: string): Promise<OrgTournamentSummary[]> {
      const u = requireUser(ctx);
      const mine = new Set(
        s()
          .members.filter((m) => m.userId === u.id && (!orgId || m.orgId === orgId))
          .map((m) => m.orgId),
      );
      const me = orgId ? null : profileOf(u.id);
      if (me) mine.add(me.id);
      return Object.values(s().tournaments)
        .filter((t) => mine.has(t.orgId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((t) => {
          const role = t.organiser.kind === 'organisation' ? roleIn(t.orgId, u.id) : null;
          return { ...summary(t), canRemove: t.organiser.kind === 'individual' || (!!role && ROLE_PERMISSIONS[role].includes('create_tournament')) };
        });
    },
    async getOrgTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = viewTournament(ctx, t);
      return tournamentView(t, role);
    },
    /**
     * By members allowed to create, once the organisation is submitted (it can prepare and submit while MM checks it;
     * it publishes only once verified). Starts as a draft with defaults that pass validation.
     */
    async createTournament(ctx: Ctx, orgId: string, input: { sport: string; name?: string }): Promise<OrgTournamentView> {
      const { u, role } = requirePerm(ctx, orgId, 'create_tournament');
      const o = orgOr404(orgId);
      requireCanPrepare(o);
      if (!sportConfig(input.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport.', { sport: 'invalid' });
      const draft = defaultDraft(input.sport, today(), { name: u.name, phone: o.phone, email: o.email });
      draft.basics.name = trim(input.name, 120);
      const t: OrgTournament = {
        ...draft,
        id: id('trn'),
        orgId,
        organiser: { kind: 'organisation', orgId },
        status: 'draft',
        lastStep: 0,
        reviewNote: null,
        checklist: {},
        changesPendingReview: false,
        createdBy: u.id,
        createdAt: iso(),
        updatedAt: iso(),
        submittedAt: null,
        approvedAt: null,
        publishedAt: null,
      };
      s().tournaments[t.id] = t;
      audit(ctx, 'tournament', t.id, 'created');
      return changed(tournamentView(t, role));
    },
    /** An individual organiser's request. Always MM Managed: Mera Maidaan plans, approves, publishes and runs it. */
    async createIndividualTournament(ctx: Ctx, input: { sport: string; name?: string }): Promise<OrgTournamentView> {
      const u = requireUser(ctx);
      const p = profileOf(u.id);
      if (!p) throw new OrganiseError('NOT_FOUND', 'Save your details first.');
      const issues = individualIssues(p);
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', issues.identity ?? issues.photo ?? 'Complete your details first.', issues);
      if (!sportConfig(input.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport.', { sport: 'invalid' });
      const draft = defaultDraft(input.sport, today(), { name: p.name, phone: p.phone, email: p.email });
      draft.basics.name = trim(input.name, 120);
      draft.management = { model: 'mm_managed', responsibilities: defaultResponsibilities('mm'), services: [], brief: { scope: '', budget: null, notes: '' } };
      const t: OrgTournament = {
        ...draft,
        id: id('trn'),
        orgId: p.id,
        organiser: { kind: 'individual', profileId: p.id },
        status: 'draft',
        lastStep: 0,
        reviewNote: null,
        checklist: {},
        changesPendingReview: false,
        createdBy: u.id,
        createdAt: iso(),
        updatedAt: iso(),
        submittedAt: null,
        approvedAt: null,
        publishedAt: null,
      };
      s().tournaments[t.id] = t;
      audit(ctx, 'tournament', t.id, 'created');
      return changed(tournamentView(t, null));
    },
    /**
     * Save wizard steps. Drafts and "changes required" save freely. Approved or published tournaments save too, but a
     * change to a material field is logged with before / after and flagged for MM review. Locked while MM reviews.
     */
    async saveTournament(ctx: Ctx, tid: string, patch: StepPatch, step = 0): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = editTournament(ctx, t);
      if (t.status === 'submitted' || t.status === 'under_review')
        throw new OrganiseError('INVALID_STATUS', 'Mera Maidaan is reviewing this tournament. You can edit it after the review.');
      if (['rejected', 'suspended', 'withdrawn'].includes(t.status)) throw new OrganiseError('INVALID_STATUS', 'This tournament can’t be edited.');
      const before = clone(t);
      if (patch.basics) {
        const b = patch.basics;
        if (b.sport !== undefined && b.sport !== t.basics.sport && !sportConfig(b.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport.', { 'basics.sport': 'invalid' });
        Object.assign(t.basics, {
          ...b,
          name: b.name !== undefined ? trim(b.name, 120) : t.basics.name,
          poster: b.poster !== undefined ? posterFile(b.poster, t.basics.poster) : t.basics.poster,
          posterSource: b.poster !== undefined ? (b.poster ? (b.posterSource === 'ai' && isMadePoster(b.poster) ? 'ai' : 'upload') : null) : (t.basics.posterSource ?? null),
          posterText:
            b.posterText !== undefined
              ? b.posterText && (b.posterText.title.trim() || b.posterText.tagline.trim())
                ? { title: trim(b.posterText.title, 80), tagline: trim(b.posterText.tagline, 120) }
                : null
              : (t.basics.posterText ?? null),
          description: b.description !== undefined ? trim(b.description, 4000) : t.basics.description,
        });
      }
      if (patch.format) Object.assign(t.format, patch.format);
      if (patch.schedule) Object.assign(t.schedule, patch.schedule);
      if (patch.registration) Object.assign(t.registration, patch.registration, { documents: patch.registration.documents ?? t.registration.documents });
      if (patch.prizes) Object.assign(t.prizes, patch.prizes);
      if (patch.management) {
        const m = patch.management;
        // Individuals are always MM Managed; organisations never are.
        if (m.model !== undefined && (t.organiser.kind === 'individual') !== (m.model === 'mm_managed'))
          throw new OrganiseError(
            'VALIDATION',
            t.organiser.kind === 'individual' ? 'Individual tournaments are always MM Managed.' : 'MM Managed is for individual organisers. Pick one of the three models.',
            { 'management.model': 'invalid' },
          );
        Object.assign(t.management, m, {
          services: (m.services ?? t.management.services).filter((x) => !!catalogueService(x.serviceId)).map((x) => ({ ...x, quantity: Math.max(0, Math.floor(x.quantity)) })),
          brief: m.brief === undefined ? t.management.brief : m.brief,
        });
      }
      // `venues` is never taken from the client: use setTournamentVenues (server-side snapshots).
      t.lastStep = Math.max(t.lastStep, Math.min(7, Math.max(0, step)));
      t.updatedAt = iso();
      if (t.status === 'approved' || t.status === 'published') {
        const material = materialChanges(before, t);
        if (material.length) {
          t.changesPendingReview = true;
          audit(ctx, 'tournament', t.id, 'material_change', 'Sent to Mera Maidaan for review.', material);
        } else audit(ctx, 'tournament', t.id, 'edited');
      }
      return changed(tournamentView(t, role));
    },
    /** Pick the tournament's venues from the organisation's saved venues. Each is stored as a snapshot. */
    async setTournamentVenues(ctx: Ctx, tid: string, picks: { venueId: string; primary: boolean }[]): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = editTournament(ctx, t);
      if (!['draft', 'changes_required', 'approved', 'published'].includes(t.status)) throw new OrganiseError('INVALID_STATUS', 'The venues can’t be changed now.');
      const uniq = [...new Map(picks.map((p) => [p.venueId, p])).values()];
      if (uniq.length > 6) throw new OrganiseError('VALIDATION', 'Up to 6 venues.');
      const before = clone(t);
      t.venues = uniq.map((p, i) => {
        const v = s().venues[p.venueId];
        if (!v || (v.orgId !== t.orgId && v.ownerType !== 'mm') || v.archived)
          throw new OrganiseError('VALIDATION', 'Pick one of your venues or a suggested one.', { venues: 'invalid' });
        // Keep an existing snapshot as it was (history), unless it's re-picked as primary / secondary.
        const old = t.venues.find((x) => x.venueId === v.id);
        const primary = uniq.some((x) => x.primary) ? p.primary : i === 0;
        return old ? { ...old, primary } : snapshot(v, primary);
      });
      t.updatedAt = iso();
      if (t.status === 'approved' || t.status === 'published') {
        const material = materialChanges(before, t);
        if (material.length) {
          t.changesPendingReview = true;
          audit(ctx, 'tournament', t.id, 'material_change', 'Venues changed: sent to Mera Maidaan for review.', material);
        }
      }
      return changed(tournamentView(t, role));
    },
    async validateTournament(ctx: Ctx, tid: string): Promise<ValidationIssues> {
      const t = tournamentOr404(tid);
      viewTournament(ctx, t);
      return tournamentIssues(t, today());
    },
    /**
     * Submit for MM verification. Creates the service requests (and the MM Organised / MM Managed request) for MM Admin.
     * Organisations may submit while their own checks are in review; individuals need their identity verified or uploaded.
     */
    async submitTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = editTournament(ctx, t);
      if (t.organiser.kind === 'organisation') requireCanPrepare(orgOr404(t.orgId));
      else {
        const p = s().individuals[t.organiser.profileId]!;
        const pi = individualIssues(p);
        if (pi.photo || pi.identity)
          throw new OrganiseError('VALIDATION', pi.identity ?? pi.photo!, { ...(pi.photo ? { photo: pi.photo } : {}), ...(pi.identity ? { identity: pi.identity } : {}) });
        if (t.management.model !== 'mm_managed') throw new OrganiseError('VALIDATION', 'Individual tournaments are always MM Managed.', { 'management.model': 'invalid' });
      }
      if (t.status !== 'draft' && t.status !== 'changes_required') throw new OrganiseError('INVALID_STATUS', 'Only drafts or tournaments with changes required can be submitted.');
      const issues = tournamentIssues(t, today());
      if (issueCount(issues)) throw new OrganiseError('VALIDATION', 'Complete the highlighted steps first.', flatten(issues));
      // Requests MM hasn't started on are replaced by the current selection; ones in progress stay.
      for (const r of Object.values(s().requests)) if (r.tournamentId === t.id && r.status === 'requested') delete s().requests[r.id];
      const open = Object.values(s().requests).filter((r) => r.tournamentId === t.id && r.status !== 'cancelled');
      const m = t.management;
      for (const sel of m.services) {
        if (open.some((r) => r.kind === 'service' && r.serviceId === sel.serviceId)) continue;
        const svc = catalogueService(sel.serviceId)!;
        const r: ServiceRequest = {
          ...clone(sel),
          id: id('req'),
          tournamentId: t.id,
          kind: 'service',
          name: svc.name,
          status: 'requested',
          quote: null,
          assignee: null,
          updatedAt: iso(),
        };
        s().requests[r.id] = r;
      }
      if ((m.model === 'mm_organised' || m.model === 'mm_managed') && !open.some((r) => r.kind === m.model)) {
        const r: ServiceRequest = {
          id: id('req'),
          tournamentId: t.id,
          kind: m.model,
          name: m.model === 'mm_managed' ? 'MM Managed tournament' : 'Full tournament organisation (MM Organised)',
          serviceId: m.model,
          quantity: 1,
          dates: [t.schedule.startDate, t.schedule.endDate],
          location: t.venues.find((v) => v.primary)?.name ?? '',
          time: '',
          notes: m.brief?.scope ?? '',
          status: 'requested',
          quote: null,
          assignee: null,
          agreementSignedAt: null,
          updatedAt: iso(),
        };
        s().requests[r.id] = r;
      }
      t.status = 'submitted';
      t.submittedAt = iso();
      t.updatedAt = iso();
      t.reviewNote = null;
      audit(ctx, 'tournament', t.id, 'submitted');
      return changed(tournamentView(t, role));
    },
    /** Approval and publication are separate: an approved tournament is published by its organisers (publish permission) or by MM. */
    async publishTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      if (t.organiser.kind === 'individual') {
        editTournament(ctx, t);
        throw new OrganiseError('FORBIDDEN', 'Mera Maidaan publishes individual tournaments.');
      }
      const { role } = requirePerm(ctx, t.orgId, 'publish');
      // Both checks (organisation and representative) must have passed: that is what 'verified' means.
      requireVerified(orgOr404(t.orgId));
      if (t.status !== 'approved')
        throw new OrganiseError('INVALID_STATUS', t.status === 'published' ? 'Already published.' : 'Only tournaments approved by Mera Maidaan can be published.');
      if (checksFor(t).some((c) => c.status !== 'ok')) throw new OrganiseError('INVALID_STATUS', 'Publishing unlocks when all checks pass.');
      if (!agreementReady(t)) throw new OrganiseError('INVALID_STATUS', 'Accept Mera Maidaan’s quotation and sign the agreement first.');
      // Registration opens on its "Registration opens" date, or now if that was "On approval" (a date already past).
      if (t.schedule.regOpen < today()) t.schedule.regOpen = today();
      t.status = 'published';
      t.publishedAt = iso();
      t.updatedAt = iso();
      audit(ctx, 'tournament', t.id, 'published');
      return changed(tournamentView(t, role));
    },
    async deleteDraft(ctx: Ctx, tid: string): Promise<{ ok: true }> {
      const t = tournamentOr404(tid);
      editTournament(ctx, t);
      if (t.status !== 'draft') throw new OrganiseError('INVALID_STATUS', 'Only drafts can be deleted.');
      delete s().tournaments[t.id];
      audit(ctx, 'tournament', t.id, 'deleted');
      return changed({ ok: true as const });
    },
    /** The ✕ on a draft, or on one that was refused or withdrawn: it goes, with everything that belongs to it. */
    async deleteTournament(ctx: Ctx, tid: string): Promise<{ ok: true }> {
      const t = tournamentOr404(tid);
      editTournament(ctx, t);
      if (removalOf({ ...t, phase: phaseOf(t, today()) }) !== 'delete') throw new OrganiseError('INVALID_STATUS', 'Only Mera Maidaan can withdraw this tournament.');
      for (const r of Object.values(s().requests)) if (r.tournamentId === tid) delete s().requests[r.id];
      for (const e of Object.values(s().entries)) if (e.tournamentId === tid) delete s().entries[e.id];
      for (const m of Object.values(s().matches)) if (m.tournamentId === tid) delete s().matches[m.id];
      for (const c of Object.values(s().complaints)) if (c.tournamentId === tid) delete s().complaints[c.id];
      s().announcements = s().announcements.filter((x) => x.tournamentId !== tid);
      s().media = s().media.filter((x) => x.tournamentId !== tid);
      delete s().tournaments[tid];
      audit(ctx, 'tournament', tid, 'deleted', t.basics.name || null);
      return changed({ ok: true as const });
    },
    /** The organiser can't take back a tournament Mera Maidaan has: they say why, and an admin decides. */
    async requestWithdrawal(ctx: Ctx, tid: string, note: string): Promise<OrgTournamentSummary> {
      const t = tournamentOr404(tid);
      const { u } = editTournament(ctx, t);
      const kind = removalOf({ ...t, phase: phaseOf(t, today()) });
      if (kind === 'asked') throw new OrganiseError('CONFLICT', 'Mera Maidaan already has your request.');
      if (kind !== 'ask') throw new OrganiseError('INVALID_STATUS', kind ? 'You can delete this one yourself.' : 'It is over, so it can’t be withdrawn.');
      const why = trim(note, 500);
      if (why.length < WITHDRAW_NOTE_MIN) throw new OrganiseError('VALIDATION', 'Tell Mera Maidaan why.', { note: 'required' });
      t.withdrawal = { note: why, by: u.name, at: iso() };
      audit(ctx, 'tournament', tid, 'withdrawal_requested', why);
      notify([...adminIds()], `Withdraw ${t.basics.name}?`, why, '/mm-admin');
      return changed(summary(t));
    },
    async cancelWithdrawal(ctx: Ctx, tid: string): Promise<OrgTournamentSummary> {
      const t = tournamentOr404(tid);
      editTournament(ctx, t);
      if (!t.withdrawal) throw new OrganiseError('INVALID_STATUS', 'There is no request to take back.');
      t.withdrawal = null;
      audit(ctx, 'tournament', tid, 'withdrawal_cancelled');
      return changed(summary(t));
    },
    /** The organisation accepts MM's quotation, or cancels a request MM hasn't confirmed. */
    async respondToServiceRequest(ctx: Ctx, requestId: string, action: 'accept' | 'cancel'): Promise<ServiceRequest> {
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Service request not found.');
      const t = tournamentOr404(r.tournamentId);
      editTournament(ctx, t);
      if (action === 'accept' && r.status !== 'quotation_sent') throw new OrganiseError('INVALID_STATUS', 'There’s no quotation to accept yet.');
      if (action === 'accept' && r.quote?.validUntil && r.quote.validUntil < today())
        throw new OrganiseError('INVALID_STATUS', 'This quotation has expired. Ask Mera Maidaan for a new one.');
      if (action === 'cancel' && !['requested', 'quotation_sent', 'accepted'].includes(r.status))
        throw new OrganiseError('INVALID_STATUS', 'Confirmed services are cancelled through Mera Maidaan.');
      r.status = action === 'accept' ? 'accepted' : 'cancelled';
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, action === 'accept' ? 'quotation_accepted' : 'cancelled', r.name);
      return changed(clone(r));
    },
    /** After accepting the quotation, the organiser signs the service agreement: only then is the request confirmed. */
    async signAgreement(ctx: Ctx, requestId: string): Promise<ServiceRequest> {
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Request not found.');
      editTournament(ctx, tournamentOr404(r.tournamentId));
      if (r.kind === 'service') throw new OrganiseError('INVALID_STATUS', 'Only whole-event requests have an agreement.');
      if (r.status !== 'accepted') throw new OrganiseError('INVALID_STATUS', r.status === 'quotation_sent' ? 'Accept the quotation first.' : 'There’s no agreement to sign now.');
      r.agreementSignedAt = iso();
      r.status = 'confirmed';
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, 'agreement_signed', r.name);
      return changed(clone(r));
    },
    /** A question about a quotation, for MM's review team. */
    async askAboutQuotation(ctx: Ctx, requestId: string, text: string): Promise<{ ok: true }> {
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Request not found.');
      editTournament(ctx, tournamentOr404(r.tournamentId));
      const q = trim(text, 600);
      if (q.length < 5) throw new OrganiseError('VALIDATION', 'Write your question.', { text: 'required' });
      audit(ctx, 'service', r.id, 'question', q);
      notify([...adminIds()], `Question on ${r.name}`, q, '/mm-admin');
      return changed({ ok: true as const });
    },

    // ======================= Public =======================
    /** Published tournaments of organisations in good standing (for Explore). */
    async publishedTournaments(): Promise<PublishedTournament[]> {
      return Object.values(s().tournaments).filter(isPublic).map(publicView);
    },

    // ======================= MM Admin =======================
    async adminQueue(ctx: Ctx): Promise<AdminQueue> {
      requireAdmin(ctx);
      const owner = (orgId: string) => s().members.find((m) => m.orgId === orgId && m.role === 'owner')?.name ?? '';
      const organisations = Object.values(s().organisations)
        .filter((o) => o.status === 'submitted' || o.status === 'under_review')
        .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
        .map((o) => ({ ...clone(o), ownerName: owner(o.id) }));
      const venues = Object.values(s().venues)
        .filter((v) => v.status === 'pending' && !v.archived)
        .map((v) => ({ ...clone(v), orgName: s().organisations[v.orgId]?.name ?? '' }));
      const ts = Object.values(s().tournaments);
      const tournaments = ts
        .filter((t) => t.organiser.kind === 'organisation' && (t.status === 'submitted' || t.status === 'under_review' || t.changesPendingReview))
        .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
        .map((t) => ({ ...summary(t), submittedAt: t.submittedAt }));
      const publishing = ts.filter((t) => t.status === 'approved').map(summary);
      const withdrawals = ts
        .filter((t) => t.withdrawal && t.status !== 'withdrawn')
        .sort((a, b) => a.withdrawal!.at.localeCompare(b.withdrawal!.at))
        .map((t) => ({ ...summary(t), teams: teamsIn(t.id).length }));
      const services = Object.values(s().requests)
        .filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
        .map((r) => {
          const t = s().tournaments[r.tournamentId];
          return { ...clone(r), tournamentName: t?.basics.name ?? '', orgName: t ? (s().organisations[t.orgId]?.name ?? '') : '', startDate: t?.schedule.startDate ?? '' };
        })
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
      const checks = Object.values(s().verifications)
        .filter((v) => v.status === 'pending' || v.status === 'in_review')
        .map((v) => {
          const o = s().organisations[v.orgId];
          const detail =
            v.check === 'organisation'
              ? `${o?.registrationNumber || 'No registration number'} · ${o?.documents.length ?? 0} documents`
              : `${o?.representative.name ?? ''} · ${o?.representative.designation ?? ''}${o?.representative.self ? ' · signed-in, verified profile' : ''}`;
          return { ...clone(v), orgName: o?.name ?? '', detail };
        });
      const identities = Object.values(s().individuals)
        .filter((p) => p.identity.status === 'pending')
        .map((p) => ({ ...clone(p), requests: ts.filter((t) => t.orgId === p.id && t.status !== 'draft').length }));
      const requests = ts
        .filter((t) => t.organiser.kind === 'individual' && ['submitted', 'under_review', 'approved'].includes(t.status))
        .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
        .map((t) => {
          const r = mmRequestOf(t);
          return { ...summary(t), submittedAt: t.submittedAt, requestId: r?.id ?? null, requestStatus: r?.status ?? null, organiserName: summary(t).orgName };
        });
      return {
        organisations,
        venues,
        tournaments,
        publishing,
        withdrawals,
        services,
        checks,
        identities,
        requests,
        counts: {
          organisations: organisations.length,
          venues: venues.length,
          tournaments: tournaments.length,
          publishing: publishing.length,
          services: services.length,
          checks: checks.length,
          identities: identities.length,
          requests: requests.length,
          withdrawals: withdrawals.length,
        },
      };
    },
    async adminOrgAudit(ctx: Ctx, orgId: string): Promise<AuditEntry[]> {
      requireAdmin(ctx);
      return clone(auditOf('organisation', orgId));
    },
    async adminReviewOrganisation(ctx: Ctx, orgId: string, action: OrgAction, note = ''): Promise<MyOrganisation> {
      const wasVerified = s().organisations[orgId]?.status === 'verified';
      requireAdmin(ctx);
      const o = orgOr404(orgId);
      const from: Record<OrgAction, readonly string[]> = {
        start_review: ['submitted'],
        verify: ['submitted', 'under_review'],
        request_changes: ['submitted', 'under_review'],
        reject: ['submitted', 'under_review'],
        suspend: ['verified'],
        reinstate: ['suspended'],
      };
      if (!from[action].includes(o.status)) throw new OrganiseError('INVALID_STATUS', `Can’t ${action.replace('_', ' ')} an organisation that is ${o.status.replace('_', ' ')}.`);
      if (['request_changes', 'reject', 'suspend'].includes(action) && trim(note).length < 5)
        throw new OrganiseError('VALIDATION', 'Tell the organisation why (a short note).', { note: 'required' });
      if (action === 'suspend' || action === 'reinstate') {
        o.status = action === 'suspend' ? 'suspended' : 'verified';
        if (action === 'reinstate') syncOrg(o);
      } else {
        // Review actions on the whole organisation apply to both checks that aren't verified yet.
        if (!checksOf(o.id).length) openChecks(o);
        const to = ({ start_review: 'in_review', verify: 'verified', request_changes: 'changes_required', reject: 'rejected' } as const)[action];
        for (const v of checksOf(o.id)) if (v.status !== 'verified') Object.assign(v, { status: to, note: trim(note) || null, reviewer: 'Mera Maidaan', updatedAt: iso() });
        syncOrg(o);
      }
      o.reviewNote = trim(note) || null;
      audit(ctx, 'organisation', o.id, action, o.reviewNote);
      if (action === 'verify' || action === 'reinstate') orgVerdict(o, wasVerified, null);
      else if (action === 'request_changes' || action === 'reject' || action === 'suspend') orgVerdict(o, wasVerified, o.reviewNote);
      return changed(myOrgView(o, null));
    },
    /** Review one of the two organisation checks on its own. The organisation is verified when both are. */
    async adminReviewCheck(ctx: Ctx, checkId: string, action: CheckAction, note = ''): Promise<OrganisationVerification> {
      requireAdmin(ctx);
      const v = s().verifications[checkId];
      if (!v) throw new OrganiseError('NOT_FOUND', 'Check not found.');
      const from: Record<CheckAction, readonly string[]> = {
        start_review: ['pending'],
        verify: ['pending', 'in_review'],
        request_changes: ['pending', 'in_review'],
        reject: ['pending', 'in_review'],
      };
      if (!from[action].includes(v.status)) throw new OrganiseError('INVALID_STATUS', `This check is ${v.status.replace('_', ' ')}.`);
      if ((action === 'request_changes' || action === 'reject') && trim(note).length < 5)
        throw new OrganiseError('VALIDATION', 'Tell the organisation why (a short note).', { note: 'required' });
      v.status = ({ start_review: 'in_review', verify: 'verified', request_changes: 'changes_required', reject: 'rejected' } as const)[action];
      v.note = trim(note) || null;
      v.reviewer = 'Mera Maidaan';
      v.updatedAt = iso();
      const o = orgOr404(v.orgId);
      const wasVerified = o.status === 'verified';
      syncOrg(o);
      audit(ctx, 'organisation', o.id, `${v.check}_${action}`, v.note);
      if (action === 'verify') orgVerdict(o, wasVerified, null);
      else if (action === 'request_changes' || action === 'reject') orgVerdict(o, wasVerified, v.note);
      return changed(clone(v));
    },
    /** An individual organiser's uploaded ID. */
    async adminReviewIdentity(ctx: Ctx, profileId: string, action: 'verify' | 'reject', note = ''): Promise<IndividualProfile> {
      requireAdmin(ctx);
      const p = s().individuals[profileId];
      if (!p) throw new OrganiseError('NOT_FOUND', 'Organiser not found.');
      if (p.identity.status !== 'pending') throw new OrganiseError('INVALID_STATUS', 'There’s no ID waiting for review.');
      if (action === 'reject' && trim(note).length < 5) throw new OrganiseError('VALIDATION', 'Tell them why (a short note).', { note: 'required' });
      p.identity = { ...p.identity, status: action === 'verify' ? 'verified' : 'rejected', at: iso(), note: trim(note) || null };
      p.updatedAt = iso();
      if (action === 'verify') notify([p.userId], 'Identity verified', 'You can send tournament requests.', PROFILE_LINK, { event: 'identity_verified', tone: 'ok' });
      else notify([p.userId], 'Identity not verified', trim(note), PROFILE_LINK, { event: 'identity_failed', tone: 'bad' });
      return changed(clone(p));
    },
    /** The signed service agreement arrived by other means (paper, email): MM marks it received, which confirms the request. */
    async adminMarkAgreement(ctx: Ctx, requestId: string): Promise<ServiceRequest> {
      requireAdmin(ctx);
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Request not found.');
      if (r.kind === 'service') throw new OrganiseError('INVALID_STATUS', 'Only whole-event requests have an agreement.');
      if (r.status !== 'accepted') throw new OrganiseError('INVALID_STATUS', 'The organiser must accept the quotation first.');
      r.agreementSignedAt = iso();
      r.status = 'confirmed';
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, 'agreement_received', r.name);
      const t = s().tournaments[r.tournamentId];
      if (t) notify(peopleOf(t), `${t.basics.name}: confirmed`, 'Mera Maidaan received your signed agreement.', `/organise/tournament/${t.id}`);
      return changed(clone(r));
    },
    async adminReviewVenue(ctx: Ctx, venueId: string, action: VenueAction, note = ''): Promise<Venue> {
      requireAdmin(ctx);
      const v = s().venues[venueId];
      if (!v) throw new OrganiseError('NOT_FOUND', 'Venue not found.');
      if (action === 'reject' && trim(note).length < 5) throw new OrganiseError('VALIDATION', 'Tell the organisation why (a short note).', { note: 'required' });
      v.status = action === 'verify' ? 'verified' : 'rejected';
      v.reviewNote = trim(note) || null;
      v.updatedAt = iso();
      // Draft tournaments see the new status; submitted and published ones keep their snapshot (MM sees both).
      for (const t of Object.values(s().tournaments))
        if (t.status === 'draft' || t.status === 'changes_required') for (const sn of t.venues) if (sn.venueId === v.id) sn.status = v.status;
      audit(ctx, 'venue', v.id, action, v.reviewNote);
      // venue_check_update: to the organisers of tournaments on their way to approval that use this venue.
      const ok = v.status === 'verified';
      for (const t of Object.values(s().tournaments))
        if (['draft', 'submitted', 'under_review', 'changes_required'].includes(t.status) && t.venues.some((x) => x.venueId === v.id))
          notify(
            peopleOf(t),
            ok ? 'Venue checked' : 'Venue needs a change',
            ok ? `${v.name} passed the venue check for ${t.basics.name || 'your tournament'}.` : (v.reviewNote ?? `${v.name} was not accepted.`),
            `/organise/tournament/${t.id}`,
            { event: 'venue_check_update', tone: ok ? 'ok' : 'bad' },
          );
      return changed(clone(v));
    },
    async adminGetTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView & { liveVenues: Venue[]; issues: ValidationIssues }> {
      requireAdmin(ctx);
      const t = tournamentOr404(tid);
      return { ...tournamentView(t, null), liveVenues: clone(t.venues.map((v) => s().venues[v.venueId]).filter((v): v is Venue => !!v)), issues: tournamentIssues(t, today()) };
    },
    async adminReviewTournament(ctx: Ctx, tid: string, action: TournamentAction, note = '', checklist: Record<string, boolean> = {}): Promise<OrgTournamentView> {
      requireAdmin(ctx);
      const t = tournamentOr404(tid);
      const from: Record<TournamentAction, readonly TournamentStatus[]> = {
        start_review: ['submitted'],
        approve: ['submitted', 'under_review'],
        request_changes: ['submitted', 'under_review'],
        reject: ['submitted', 'under_review'],
        suspend: ['approved', 'published'],
        reinstate: ['suspended'],
        clear_changes: ['approved', 'published'],
      };
      if (!from[action].includes(t.status)) throw new OrganiseError('INVALID_STATUS', `Can’t ${action.replace('_', ' ')} a tournament that is ${t.status.replace('_', ' ')}.`);
      if (['request_changes', 'reject', 'suspend'].includes(action) && trim(note).length < 5)
        throw new OrganiseError('VALIDATION', 'Tell the organiser why (a short note).', { note: 'required' });
      if (action === 'clear_changes' && !t.changesPendingReview) throw new OrganiseError('INVALID_STATUS', 'There are no changes waiting for review.');
      if (action === 'approve') {
        if (t.organiser.kind === 'individual') {
          // MM Managed: approved only after identity, quotation and agreement, in that order.
          if (s().individuals[t.organiser.profileId]?.identity.status !== 'verified')
            throw new OrganiseError('VALIDATION', 'Verify the organiser’s identity first.', { identity: 'required' });
          if (mmRequestOf(t)?.status !== 'confirmed' && !['assigned', 'in_progress'].includes(mmRequestOf(t)?.status ?? ''))
            throw new OrganiseError('INVALID_STATUS', 'The quotation and agreement must be accepted before approval.');
        } else requireCanPrepare(orgOr404(t.orgId));
        const merged = { ...t.checklist, ...checklist };
        const missing = REVIEW_CHECKLIST.filter((c) => !merged[c.id]);
        if (missing.length)
          throw new OrganiseError('VALIDATION', `Tick every checklist item first (${missing.length} left).`, Object.fromEntries(missing.map((c) => [c.id, 'required'])));
        if (t.venues.some((v) => s().venues[v.venueId]?.status === 'rejected'))
          throw new OrganiseError('VALIDATION', 'A venue on this tournament was rejected.', { venue: 'rejected' });
        t.checklist = merged;
      } else if (Object.keys(checklist).length) t.checklist = { ...t.checklist, ...checklist };
      const to = (
        {
          start_review: 'under_review',
          approve: 'approved',
          request_changes: 'changes_required',
          // An individual's request that isn't approved can be edited and resubmitted.
          reject: t.organiser.kind === 'individual' ? 'changes_required' : 'rejected',
          suspend: 'suspended',
          reinstate: t.publishedAt ? 'published' : 'approved',
          clear_changes: t.status,
        } as const
      )[action];
      t.status = to;
      if (action === 'approve') t.approvedAt = iso();
      if (action === 'clear_changes') t.changesPendingReview = false;
      t.reviewNote = action === 'clear_changes' ? t.reviewNote : trim(note) || null;
      t.updatedAt = iso();
      audit(ctx, 'tournament', t.id, action, trim(note) || null);
      const people = [...peopleOf(t), t.createdBy];
      const link = `/organise/tournament/${t.id}`;
      const name = t.basics.name || 'Your tournament';
      if (action === 'approve')
        notify(
          people,
          t.organiser.kind === 'individual' ? `${name} is approved` : 'Tournament details approved',
          t.organiser.kind === 'individual' ? 'Mera Maidaan will publish it.' : `${name} passed the details check.`,
          link,
          t.organiser.kind === 'individual' ? { event: 'tournament_approved', tone: 'ok' } : { event: 'tournament_check_passed', tone: 'ok' },
        );
      else if (action === 'request_changes' || action === 'reject')
        notify(people, action === 'reject' ? `${name} was not approved` : `${name} needs changes`, trim(note), link, { event: 'tournament_needs_changes', tone: 'bad' });
      else if (action !== 'start_review')
        notify(people, `${name}: ${{ suspend: 'suspended', reinstate: 'reinstated', clear_changes: 'changes accepted' }[action]}`, trim(note), link);
      return changed(tournamentView(t, null));
    },
    /** An organiser's withdrawal request. Accepted: players no longer see it and its teams are told. Kept: the organiser is told why. */
    async adminReviewWithdrawal(ctx: Ctx, tid: string, action: 'accept' | 'keep', note = ''): Promise<OrgTournamentSummary> {
      requireAdmin(ctx);
      const t = tournamentOr404(tid);
      if (!t.withdrawal) throw new OrganiseError('INVALID_STATUS', 'There is no withdrawal request for this tournament.');
      const why = trim(note, 500);
      if (action === 'keep' && why.length < WITHDRAW_NOTE_MIN) throw new OrganiseError('VALIDATION', 'Tell the organiser why (a short note).', { note: 'required' });
      const name = t.basics.name;
      const people = [...peopleOf(t), t.createdBy];
      const link = `/organise/tournament/${tid}`;
      if (action === 'accept') {
        const players = teamsIn(tid).map((e) => e.captainId);
        t.status = 'withdrawn';
        t.reviewNote = why || null;
        t.changesPendingReview = false;
        for (const r of Object.values(s().requests))
          if (r.tournamentId === tid && r.status !== 'completed') {
            r.status = 'cancelled';
            r.updatedAt = iso();
          }
        notify(people, `${name} is withdrawn`, why || 'Players no longer see it.', link);
        notify(players, `${name} won’t take place`, 'The organiser withdrew it.');
      } else notify(people, `${name} was not withdrawn`, why, link);
      t.withdrawal = null;
      t.updatedAt = iso();
      audit(ctx, 'tournament', tid, action === 'accept' ? 'withdrawn' : 'withdrawal_refused', why || null);
      return changed(summary(t));
    },
    async adminPublishTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      requireAdmin(ctx);
      const t = tournamentOr404(tid);
      if (t.organiser.kind === 'organisation') requireVerified(orgOr404(t.orgId));
      if (t.status !== 'approved') throw new OrganiseError('INVALID_STATUS', 'Only approved tournaments can be published.');
      t.status = 'published';
      t.publishedAt = iso();
      t.updatedAt = iso();
      audit(ctx, 'tournament', t.id, 'published', 'Published by Mera Maidaan on behalf of the organisation.');
      return changed(tournamentView(t, null));
    },
    async adminUpdateServiceRequest(ctx: Ctx, requestId: string, u: ServiceUpdate): Promise<ServiceRequest> {
      requireAdmin(ctx);
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Service request not found.');
      // 'accepted' is the organisation's step (it accepts the quotation).
      if (!SERVICE_FLOW[r.status].includes(u.status) || u.status === 'accepted')
        throw new OrganiseError('INVALID_STATUS', `Can’t move a ${r.status.replace('_', ' ')} request to ${u.status.replace('_', ' ')}.`);
      const rt0 = s().tournaments[r.tournamentId];
      if (u.status === 'quotation_sent') {
        if (!u.quote || !Number.isFinite(u.quote.amount) || u.quote.amount <= 0) throw new OrganiseError('VALIDATION', 'Enter the quotation amount.', { amount: 'required' });
        if (r.kind === 'mm_managed' && rt0?.status !== 'under_review') throw new OrganiseError('INVALID_STATUS', 'Start the review before sending a quotation.');
        r.quote = {
          amount: Math.round(u.quote.amount),
          note: trim(u.quote.note, 500),
          sentAt: iso(),
          scope: trim(u.quote.scope, 600),
          validUntil: u.quote.validUntil && /^\d{4}-\d{2}-\d{2}$/.test(u.quote.validUntil) ? u.quote.validUntil : null,
        };
      }
      // MM Managed: never confirmed before the organiser has accepted the quotation and signed the agreement.
      if (u.status === 'confirmed' && r.kind === 'mm_managed' && !r.agreementSignedAt)
        throw new OrganiseError('INVALID_STATUS', 'Waiting for the signed agreement. Mark it received when it arrives.');
      if (u.status === 'assigned') {
        if (!trim(u.assignee)) throw new OrganiseError('VALIDATION', 'Enter who is assigned.', { assignee: 'required' });
        r.assignee = trim(u.assignee, 120);
      }
      r.status = u.status;
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, u.status, trim(u.note) || null);
      if (u.status === 'assigned') onServiceAssigned(r);
      const rt = s().tournaments[r.tournamentId];
      if (rt && u.status === 'quotation_sent')
        notify(peopleOf(rt), 'Quotation from Mera Maidaan', `${rt.basics.name || r.name}: review and accept it.`, `/organise/tournament/${rt.id}`, {
          event: 'quotation_sent',
          tone: 'info',
        });
      else if (rt && ['confirmed', 'assigned', 'completed'].includes(u.status)) notify(peopleOf(rt), `${r.name}: ${u.status}`, rt.basics.name, `/organise/tournament/${rt.id}`);
      return changed(clone(r));
    },
  };
  const me = {
    /** GET /me/tournaments (Profile › My tournaments): what the caller organises and the teams they play for, most relevant first. */
    async myTournaments(ctx: Ctx): Promise<MyTournamentRow[]> {
      const u = requireUser(ctx);
      const organising = (await server.listOrgTournaments(ctx)).map(organiserRow);
      const playing = Object.values(s().entries)
        .filter((e) => e.captainId === u.id && (e.status === 'pending' || e.status === 'approved'))
        .flatMap((e): MyTournamentRow[] => {
          const t = s().tournaments[e.tournamentId];
          if (!t || t.status === 'withdrawn') return [];
          const { startDate, endDate } = t.schedule;
          return [
            {
              id: t.id,
              name: t.basics.name,
              role: 'player',
              teamName: e.name,
              sport: t.basics.sport,
              startDate,
              endDate,
              status: playerStatus(e.status === 'approved', startDate, endDate, today()),
            },
          ];
        });
      return mergeMyTournaments(organising, playing);
    },
  };
  const support = createSupport({
    s,
    iso,
    nowMs: now,
    id,
    requireUser,
    requireAdmin,
    notify,
    changed,
    async aboutOptions(ctx) {
      const u = requireUser(ctx);
      const rows = await me.myTournaments(ctx);
      const mine = Object.values(s().entries).filter((e) => e.captainId === u.id && (e.status === 'pending' || e.status === 'approved'));
      const teamIds = new Set(mine.map((e) => e.id));
      const tName = (tid: string) => s().tournaments[tid]?.basics.name ?? '';
      const eName = (eid: string | null) => (eid ? (s().entries[eid]?.name ?? 'TBC') : 'TBC');
      const matches = Object.values(s().matches)
        .filter((m) => (m.homeId && teamIds.has(m.homeId)) || (m.awayId && teamIds.has(m.awayId)))
        .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
        .slice(0, 10);
      return [
        ...rows.map((r) => ({ type: 'tournament' as const, id: r.id, label: r.name })),
        ...mine.map((e) => ({ type: 'team' as const, id: e.id, label: `${e.name} · ${tName(e.tournamentId)}` })),
        ...matches.map((m) => ({ type: 'match' as const, id: m.id, label: `${eName(m.homeId)} vs ${eName(m.awayId)} · ${m.date.slice(8)}/${m.date.slice(5, 7)}` })),
      ];
    },
  });
  return { ...server, ...ops, ...me, ...support };
}
export type OrganiseServer = ReturnType<typeof createOrganiseServer>;
