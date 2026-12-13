import {
  catalogueService,
  formatLabel,
  MM_ADMIN_IDS,
  ORG_ROLES,
  REVIEW_CHECKLIST,
  ROLE_PERMISSIONS,
  sportConfig,
  UPLOAD_LIMITS,
  type OrgPermission,
  type OrgRole,
  type ServiceStatus,
  type TournamentStatus,
} from '../config';
import { defaultDraft, issueCount, materialChanges, organisationIssues, phaseOf, tournamentIssues, venueIssues, ymd } from '../rules';
import type {
  AdminQueue,
  AuditEntry,
  FileRef,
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
import { OrganiseError } from './errors';
import { createOperations } from './operations';
import { createStore, type Store } from './store';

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

export function createOrganiseServer(opts: { store?: Store; onChange?: () => void } = {}) {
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
  const isAdmin = (ctx: Ctx) => !!ctx.admin && !!ctx.userId && MM_ADMIN_IDS.includes(ctx.userId);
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

  /** In-app notifications (Phase 2 server: also push). */
  const notify = (userIds: string[], title: string, body: string, link: string | null = null) => {
    for (const userId of new Set(userIds)) s().notifications.push({ id: id('ntf'), userId, at: iso(), title, body, link, read: false });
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

  // ---------- views ----------
  const myOrgView = (o: Organisation, role: OrgRole | null): MyOrganisation => ({
    ...clone(o),
    myRole: role ?? 'viewer',
    permissions: perms(role),
    members: clone(s().members.filter((m) => m.orgId === o.id)),
  });
  const tournamentOr404 = (tid: string) => {
    const t = s().tournaments[tid];
    if (!t) throw new OrganiseError('NOT_FOUND', 'Tournament not found.');
    return t;
  };
  const summary = (t: OrgTournament): OrgTournamentSummary => ({
    id: t.id,
    orgId: t.orgId,
    status: t.status,
    lastStep: t.lastStep,
    changesPendingReview: t.changesPendingReview,
    updatedAt: t.updatedAt,
    reviewNote: t.reviewNote,
    name: t.basics.name || 'Untitled tournament',
    sport: t.basics.sport,
    startDate: t.schedule.startDate,
    endDate: t.schedule.endDate,
    venueName: t.venues.find((v) => v.primary)?.name ?? t.venues[0]?.name ?? null,
    model: t.management.model,
    phase: phaseOf(t, today()),
    orgName: s().organisations[t.orgId]?.name ?? '',
  });
  const tournamentView = (t: OrgTournament, role: OrgRole | null): OrgTournamentView => {
    const o = s().organisations[t.orgId]!;
    return {
      ...clone(t),
      org: { id: o.id, name: o.name, status: o.status, logo: o.logo },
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
      orgName: s().organisations[t.orgId]?.name ?? '',
      venue: v?.location ? { name: v.name, area: v.address.city, lat: v.location.lat, lng: v.location.lng } : null,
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
    async addOrgDocument(ctx: Ctx, orgId: string, kind: OrgDocument['kind'], file: FileRef): Promise<MyOrganisation> {
      const { role } = requirePerm(ctx, orgId, 'manage_org');
      const o = orgOr404(orgId);
      if (!['not_submitted', 'changes_required'].includes(o.status))
        throw new OrganiseError('INVALID_STATUS', 'Documents can be changed before submitting, or when MM asks for changes.');
      o.documents.push({ id: id('doc'), kind, file: checkFile(file, 'document')!, uploadedAt: iso() });
      audit(ctx, 'organisation', o.id, 'document_added', kind);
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
      if (Object.keys(issues).length) throw new OrganiseError('VALIDATION', 'Complete the highlighted details first.', issues);
      o.status = 'submitted';
      o.submittedAt = iso();
      o.reviewNote = null;
      audit(ctx, 'organisation', o.id, 'submitted');
      return changed(myOrgView(o, role));
    },

    // ---------- members ----------
    async addMember(ctx: Ctx, orgId: string, input: { userId: string; name: string; role: OrgRole }): Promise<MyOrganisation> {
      const { role: mine } = requirePerm(ctx, orgId, 'manage_members');
      if (!ORG_ROLES.includes(input.role)) throw new OrganiseError('VALIDATION', 'Pick a role.', { role: 'invalid' });
      if (input.role === 'owner' && mine !== 'owner') throw new OrganiseError('FORBIDDEN', 'Only an owner can add another owner.');
      const userId = trim(input.userId, 40).toUpperCase();
      if (!/^MM-[A-Z0-9-]{4,}$/.test(userId)) throw new OrganiseError('VALIDATION', 'Enter their Mera Maidaan ID, like MM-482913.', { userId: 'invalid' });
      if (s().members.some((m) => m.orgId === orgId && m.userId === userId)) throw new OrganiseError('DUPLICATE_MEMBER', 'They are already a member.');
      const name = trim(input.name, 80) || s().users[userId]?.name || userId;
      s().users[userId] ??= { id: userId, name };
      s().members.push({ orgId, userId, name, role: input.role, addedAt: iso() });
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
        const v: Venue = { ...clean, id: id('ven'), orgId, status: 'pending', reviewNote: null, archived: false, createdAt: iso(), updatedAt: iso() };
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
      return Object.values(s().tournaments)
        .filter((t) => mine.has(t.orgId))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map(summary);
    },
    async getOrgTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = viewOrg(ctx, t.orgId);
      return tournamentView(t, role);
    },
    /** Only verified organisations, by members allowed to create. Starts as a draft with sport defaults. */
    async createTournament(ctx: Ctx, orgId: string, input: { sport: string; name?: string }): Promise<OrgTournamentView> {
      const { u, role } = requirePerm(ctx, orgId, 'create_tournament');
      const o = orgOr404(orgId);
      requireVerified(o);
      if (!sportConfig(input.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport.', { sport: 'invalid' });
      const draft = defaultDraft(input.sport, today(), { name: u.name, phone: o.phone, email: o.email }, o.name);
      draft.basics.name = trim(input.name, 120);
      const t: OrgTournament = {
        ...draft,
        id: id('trn'),
        orgId,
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
    /**
     * Save wizard steps. Drafts and "changes required" save freely. Approved or published tournaments save too, but a
     * change to a material field is logged with before / after and flagged for MM review. Locked while MM reviews.
     */
    async saveTournament(ctx: Ctx, tid: string, patch: StepPatch, step = 0): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = requirePerm(ctx, t.orgId, 'create_tournament');
      if (t.status === 'submitted' || t.status === 'under_review')
        throw new OrganiseError('INVALID_STATUS', 'Mera Maidaan is reviewing this tournament. You can edit it after the review.');
      if (t.status === 'rejected' || t.status === 'suspended') throw new OrganiseError('INVALID_STATUS', 'This tournament can’t be edited.');
      const before = clone(t);
      if (patch.basics) {
        const b = patch.basics;
        if (b.sport !== undefined && b.sport !== t.basics.sport && !sportConfig(b.sport)) throw new OrganiseError('VALIDATION', 'Pick a sport.', { 'basics.sport': 'invalid' });
        Object.assign(t.basics, {
          ...b,
          name: b.name !== undefined ? trim(b.name, 120) : t.basics.name,
          poster: b.poster !== undefined ? checkFile(b.poster, 'image') : t.basics.poster,
          description: b.description !== undefined ? trim(b.description, 4000) : t.basics.description,
        });
      }
      if (patch.format) Object.assign(t.format, patch.format);
      if (patch.schedule) Object.assign(t.schedule, patch.schedule);
      if (patch.registration) Object.assign(t.registration, patch.registration, { documents: patch.registration.documents ?? t.registration.documents });
      if (patch.prizes) Object.assign(t.prizes, patch.prizes);
      if (patch.management) {
        const m = patch.management;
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
      const { role } = requirePerm(ctx, t.orgId, 'create_tournament');
      if (!['draft', 'changes_required', 'approved', 'published'].includes(t.status)) throw new OrganiseError('INVALID_STATUS', 'The venues can’t be changed now.');
      const uniq = [...new Map(picks.map((p) => [p.venueId, p])).values()];
      if (uniq.length > 6) throw new OrganiseError('VALIDATION', 'Up to 6 venues.');
      const before = clone(t);
      t.venues = uniq.map((p, i) => {
        const v = s().venues[p.venueId];
        if (!v || v.orgId !== t.orgId || v.archived) throw new OrganiseError('VALIDATION', 'Pick one of your organisation’s venues.', { venues: 'invalid' });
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
      viewOrg(ctx, t.orgId);
      return tournamentIssues(t, today());
    },
    /** Submit for MM verification. Creates the service requests (and the MM Organised request) for MM Admin. */
    async submitTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      const t = tournamentOr404(tid);
      const { role } = requirePerm(ctx, t.orgId, 'create_tournament');
      requireVerified(orgOr404(t.orgId));
      if (t.status !== 'draft' && t.status !== 'changes_required') throw new OrganiseError('INVALID_STATUS', 'Only drafts or tournaments with changes required can be submitted.');
      const issues = tournamentIssues(t, today());
      if (issueCount(issues)) throw new OrganiseError('VALIDATION', 'Complete the highlighted steps first.', flatten(issues));
      // Requests MM hasn't started on are replaced by the current selection; ones in progress stay.
      for (const r of Object.values(s().requests)) if (r.tournamentId === t.id && r.status === 'requested') delete s().requests[r.id];
      const open = Object.values(s().requests).filter((r) => r.tournamentId === t.id && r.status !== 'cancelled');
      const m = t.management;
      if (m.model !== 'organisation')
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
      if (m.model === 'mm_organised' && !open.some((r) => r.kind === 'mm_organised')) {
        const r: ServiceRequest = {
          id: id('req'),
          tournamentId: t.id,
          kind: 'mm_organised',
          name: 'Full tournament organisation (MM Organised)',
          serviceId: 'mm_organised',
          quantity: 1,
          dates: [t.schedule.startDate, t.schedule.endDate],
          location: t.venues.find((v) => v.primary)?.name ?? '',
          time: '',
          notes: m.brief?.scope ?? '',
          status: 'requested',
          quote: null,
          assignee: null,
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
      const { role } = requirePerm(ctx, t.orgId, 'publish');
      requireVerified(orgOr404(t.orgId));
      if (t.status !== 'approved')
        throw new OrganiseError('INVALID_STATUS', t.status === 'published' ? 'Already published.' : 'Only tournaments approved by Mera Maidaan can be published.');
      t.status = 'published';
      t.publishedAt = iso();
      t.updatedAt = iso();
      audit(ctx, 'tournament', t.id, 'published');
      return changed(tournamentView(t, role));
    },
    async deleteDraft(ctx: Ctx, tid: string): Promise<{ ok: true }> {
      const t = tournamentOr404(tid);
      requirePerm(ctx, t.orgId, 'create_tournament');
      if (t.status !== 'draft') throw new OrganiseError('INVALID_STATUS', 'Only drafts can be deleted.');
      delete s().tournaments[t.id];
      audit(ctx, 'tournament', t.id, 'deleted');
      return changed({ ok: true as const });
    },
    /** The organisation accepts MM's quotation, or cancels a request MM hasn't confirmed. */
    async respondToServiceRequest(ctx: Ctx, requestId: string, action: 'accept' | 'cancel'): Promise<ServiceRequest> {
      const r = s().requests[requestId];
      if (!r) throw new OrganiseError('NOT_FOUND', 'Service request not found.');
      const t = tournamentOr404(r.tournamentId);
      requirePerm(ctx, t.orgId, 'create_tournament');
      if (action === 'accept' && r.status !== 'quotation_sent') throw new OrganiseError('INVALID_STATUS', 'There’s no quotation to accept yet.');
      if (action === 'cancel' && !['requested', 'quotation_sent', 'accepted'].includes(r.status))
        throw new OrganiseError('INVALID_STATUS', 'Confirmed services are cancelled through Mera Maidaan.');
      r.status = action === 'accept' ? 'accepted' : 'cancelled';
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, action === 'accept' ? 'quotation_accepted' : 'cancelled', r.name);
      return changed(clone(r));
    },

    // ======================= Public =======================
    /** Published tournaments of organisations in good standing (for Explore). */
    async publishedTournaments(): Promise<PublishedTournament[]> {
      return Object.values(s().tournaments)
        .filter((t) => t.status === 'published' && s().organisations[t.orgId]?.status === 'verified')
        .map(publicView);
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
        .filter((t) => t.status === 'submitted' || t.status === 'under_review' || t.changesPendingReview)
        .sort((a, b) => (a.submittedAt ?? '').localeCompare(b.submittedAt ?? ''))
        .map((t) => ({ ...summary(t), submittedAt: t.submittedAt }));
      const publishing = ts.filter((t) => t.status === 'approved').map(summary);
      const services = Object.values(s().requests)
        .filter((r) => r.status !== 'completed' && r.status !== 'cancelled')
        .map((r) => {
          const t = s().tournaments[r.tournamentId];
          return { ...clone(r), tournamentName: t?.basics.name ?? '', orgName: t ? (s().organisations[t.orgId]?.name ?? '') : '', startDate: t?.schedule.startDate ?? '' };
        })
        .sort((a, b) => a.startDate.localeCompare(b.startDate));
      return {
        organisations,
        venues,
        tournaments,
        publishing,
        services,
        counts: { organisations: organisations.length, venues: venues.length, tournaments: tournaments.length, publishing: publishing.length, services: services.length },
      };
    },
    async adminOrgAudit(ctx: Ctx, orgId: string): Promise<AuditEntry[]> {
      requireAdmin(ctx);
      return clone(auditOf('organisation', orgId));
    },
    async adminReviewOrganisation(ctx: Ctx, orgId: string, action: OrgAction, note = ''): Promise<MyOrganisation> {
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
      o.status = (
        { start_review: 'under_review', verify: 'verified', request_changes: 'changes_required', reject: 'rejected', suspend: 'suspended', reinstate: 'verified' } as const
      )[action];
      if (action === 'verify') o.verifiedAt = iso();
      o.reviewNote = trim(note) || null;
      audit(ctx, 'organisation', o.id, action, o.reviewNote);
      if (action !== 'start_review')
        notify(ownersOf(o.id), `${o.name}: ${o.status.replace('_', ' ')}`, o.reviewNote ?? (o.status === 'verified' ? 'You can create tournaments now.' : ''), '/organise');
      return changed(myOrgView(o, null));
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
        requireVerified(orgOr404(t.orgId));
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
          reject: 'rejected',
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
      if (action !== 'start_review')
        notify(
          [...ownersOf(t.orgId), t.createdBy],
          `${t.basics.name}: ${{ approve: 'approved by MM', request_changes: 'changes requested', reject: 'not approved', suspend: 'suspended', reinstate: 'reinstated', clear_changes: 'changes accepted', start_review: '' }[action]}`,
          trim(note) || (action === 'approve' ? 'You can publish it now.' : ''),
          `/organise/tournament/${t.id}`,
        );
      return changed(tournamentView(t, null));
    },
    async adminPublishTournament(ctx: Ctx, tid: string): Promise<OrgTournamentView> {
      requireAdmin(ctx);
      const t = tournamentOr404(tid);
      requireVerified(orgOr404(t.orgId));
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
      if (u.status === 'quotation_sent') {
        if (!u.quote || !Number.isFinite(u.quote.amount) || u.quote.amount <= 0) throw new OrganiseError('VALIDATION', 'Enter the quotation amount.', { amount: 'required' });
        r.quote = { amount: Math.round(u.quote.amount), note: trim(u.quote.note, 500), sentAt: iso() };
      }
      if (u.status === 'assigned') {
        if (!trim(u.assignee)) throw new OrganiseError('VALIDATION', 'Enter who is assigned.', { assignee: 'required' });
        r.assignee = trim(u.assignee, 120);
      }
      r.status = u.status;
      r.updatedAt = iso();
      audit(ctx, 'service', r.id, u.status, trim(u.note) || null);
      if (u.status === 'assigned') onServiceAssigned(r);
      const rt = s().tournaments[r.tournamentId];
      if (rt && ['quotation_sent', 'confirmed', 'assigned', 'completed'].includes(u.status))
        notify(ownersOf(rt.orgId), `${r.name}: ${u.status === 'quotation_sent' ? 'quotation ready' : u.status}`, rt.basics.name, `/organise/tournament/${rt.id}`);
      return changed(clone(r));
    },
  };
  return { ...server, ...ops };
}
export type OrganiseServer = ReturnType<typeof createOrganiseServer>;
