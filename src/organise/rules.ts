/**
 * Pure tournament rules, shared by the server (which enforces them) and the wizard (which shows them as the
 * organiser types). No I/O and no clock: `today` is passed in as YYYY-MM-DD.
 */
import {
  AUTH_KINDS,
  catalogueService,
  DEFAULT_CANCELLATION,
  KERALA_DISTRICTS,
  MM_TERMS,
  regOptional,
  MATERIAL_FIELDS,
  MAX_ORGANISATIONS,
  RESPONSIBILITIES,
  SCHEDULE_DEFAULTS,
  SCHEDULE_LIMITS,
  sportConfig,
  type Party,
  type ResponsibilityId,
} from './config';
import type { Address, IndividualInput, Identity, Management, MyOrganisation, Organisation, OrganisationInput, OrgTournament, TournamentDraft, TournamentPhase, ValidationIssues, VenueInput } from './types';

// ---------- dates (YYYY-MM-DD, local calendar days) ----------
const toDate = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (day: string, n: number) => {
  const d = toDate(day);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
export const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(toDate(s)) === s;

/** The suggested dates for a start date (SCHEDULE_DEFAULTS), never before today. Registration opens on approval (today's date as the earliest). */
export function suggestedSchedule(startDate: string, today: string, days = 1) {
  const before = (n: number) => {
    const d = addDays(startDate, -n);
    return d < today ? today : d;
  };
  return {
    startDate,
    endDate: addDays(startDate, Math.max(0, days - 1)),
    regOpen: today,
    regClose: before(SCHEDULE_DEFAULTS.regClose),
    teamConfirm: before(SCHEDULE_DEFAULTS.teamConfirm),
    squadDeadline: before(SCHEDULE_DEFAULTS.squadDeadline),
    fixturesDate: before(SCHEDULE_DEFAULTS.fixturesDate),
  };
}

// ---------- defaults ----------
export const defaultResponsibilities = (party: Party = 'organisation') => Object.fromEntries(RESPONSIBILITIES.map((r) => [r.id, party])) as Record<ResponsibilityId, Party>;

/** The sport's standard rules, as saved on a tournament when "Standard <sport> rules" is on. */
export const standardRulesText = (sport: string) => (sportConfig(sport)?.standardRules ?? []).join('\n');

/**
 * A new tournament's draft. Everything except the name and the venue has a default that passes validation, so step 1
 * can be completed by filling in only the visible fields: sport defaults, ~45 days out over 2 days, registration
 * opening on approval and closing 4 days before, free entry, standard rules, MM's terms and cancellation policy.
 */
export function defaultDraft(sport: string, today: string, contact: { name: string; phone: string; email: string }): TournamentDraft {
  const cfg = sportConfig(sport) ?? sportConfig('cricket')!;
  const start = addDays(today, 45);
  const s = suggestedSchedule(start, today, 2);
  return {
    basics: {
      name: '',
      sport: cfg.id,
      category: 'Open',
      poster: null,
      description: '',
      objectives: '',
      contactName: contact.name,
      contactPhone: contact.phone,
      contactEmail: contact.email,
    },
    format: {
      type: cfg.formats[0]!,
      minTeams: 4,
      maxTeams: 8,
      playersPerTeam: cfg.playersPerTeam,
      squadSize: cfg.squadSize,
      substitutes: cfg.substitutes,
      matchDuration: cfg.matchDuration,
      durationUnit: cfg.durationUnit,
      rounds: 3,
      groups: 2,
      rules: '',
    },
    venues: [],
    schedule: { ...s, matchNotes: '' },
    registration: {
      mode: 'team',
      age: 'Open',
      gender: 'Open',
      skill: 'All levels',
      teamSize: cfg.squadSize,
      feeType: 'free',
      fee: 0,
      feeUnit: 'team',
      requirements: '',
      documents: ['Player ID proof'],
      collectTeamContacts: true,
      collectPlayerDetails: true,
      terms: MM_TERMS,
    },
    prizes: {
      winner: 0,
      runnerUp: 0,
      mvp: '',
      bestPlayer: '',
      others: '',
      paymentInstructions: '',
      rules: standardRulesText(cfg.id),
      terms: '',
      cancellationPolicy: DEFAULT_CANCELLATION,
      refundPolicy: DEFAULT_CANCELLATION,
    },
    management: { model: 'organisation', responsibilities: defaultResponsibilities(), services: [], brief: null },
  };
}

// ---------- validation ----------
const PHONE = /^(\+91[\s-]?)?[6-9]\d{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PIN = /^6\d{5}$/; // Kerala PIN codes start with 6
export const isPhone = (s: string) => PHONE.test(s.replace(/\s/g, ''));
export const isEmail = (s: string) => EMAIL.test(s.trim());

function addressIssues(a: Address, prefix: string, out: Record<string, string>) {
  if (!a.line.trim()) out[`${prefix}.line`] = 'Enter the address.';
  if (!a.city.trim()) out[`${prefix}.city`] = 'Enter the city or town.';
  if (!(KERALA_DISTRICTS as readonly string[]).includes(a.district)) out[`${prefix}.district`] = 'Pick the district.';
  if (!a.state) out[`${prefix}.state`] = 'Pick the state.';
  if (!PIN.test(a.pin)) out[`${prefix}.pin`] = 'Enter a 6-digit Kerala PIN code.';
}

/** What an organisation needs before it can be submitted for verification. */
export function organisationIssues(o: OrganisationInput & { documents?: { kind: string }[] }): Record<string, string> {
  const out: Record<string, string> = {};
  if (o.name.trim().length < 3) out.name = 'Enter the organisation’s registered name.';
  if (!o.type) out.type = 'Pick the organisation type.';
  if (!o.sports.length) out.sports = 'Pick at least one sport.';
  addressIssues(o.address, 'address', out);
  if (!isPhone(o.phone)) out.phone = 'Enter a 10-digit Indian mobile or landline number.';
  if (!isEmail(o.email)) out.email = 'Enter the official email address.';
  if (o.representative.name.trim().length < 3) out['representative.name'] = 'Enter the authorised representative’s name.';
  if (!o.representative.designation.trim()) out['representative.designation'] = 'Enter their designation.';
  if (!o.representative.self && (!o.representative.idType || o.representative.idNumber.trim().length < 4))
    out['representative.id'] = 'Enter the representative’s ID type and number.';
  if (!regOptional(o.type) && !o.registrationNumber.trim()) out.registrationNumber = 'Enter the registration number.';
  if (o.documents) {
    const missing = requiredOrgDocs(o.type).filter((k) => !o.documents!.some((d) => d.kind === k));
    if (missing.length)
      out.documents = `Upload the ${missing.map((k) => (k === 'registration' ? 'registration certificate' : 'authorisation letter')).join(' and the ')} to continue`;
  }
  return out;
}
/** The documents an organisation must upload: the registration certificate (unless its type makes it optional) and the authorisation letter. */
export const requiredOrgDocs = (type: string): ('registration' | 'authorisation')[] => (regOptional(type) ? ['authorisation'] : ['registration', 'authorisation']);

/**
 * What an individual organiser's profile needs before a request: a profile photo, and identity verified (or an ID
 * uploaded for MM to check). Returns every problem at once, so the photo and identity errors show together.
 */
export function individualIssues(p: IndividualInput & { identity: Identity }): Record<string, string> {
  const out: Record<string, string> = {};
  if (!p.photo) out.photo = 'Add a profile photo to continue';
  if (p.name.trim().length < 3) out.name = 'Enter your full name.';
  if (!isEmail(p.email)) out.email = 'Enter your email address.';
  if (p.address.trim().length < 5) out.address = 'Enter your address.';
  if (!(KERALA_DISTRICTS as readonly string[]).includes(p.district)) out.district = 'Pick your district.';
  if (p.localBody.trim().length < 2) out.localBody = 'Pick your panchayat or municipality.';
  if (p.identity.status === 'none' || p.identity.status === 'rejected') out.identity = 'Verify your identity to continue';
  return out;
}

export function venueIssues(v: VenueInput): Record<string, string> {
  const out: Record<string, string> = {};
  if (v.name.trim().length < 3) out.name = 'Enter the venue name.';
  if (!v.sports.length) out.sports = 'Pick the sports played here.';
  addressIssues(v.address, 'address', out);
  if (!v.location || Math.abs(v.location.lat) > 90 || Math.abs(v.location.lng) > 180) out.location = 'Set the venue on the map.';
  if (v.capacity !== null && (!Number.isInteger(v.capacity) || v.capacity < 0)) out.capacity = 'Capacity must be a whole number.';
  if (v.contactName.trim().length < 2) out.contactName = 'Enter a contact person.';
  if (!isPhone(v.contactPhone)) out.contactPhone = 'Enter a 10-digit contact number.';
  const auth = AUTH_KINDS.find((k) => k.id === v.authorisation.kind);
  if (!auth || auth.ownership !== v.ownership)
    out['authorisation.kind'] = v.ownership === 'external' ? 'Pick how you are authorised to use this venue.' : 'Pick how the organisation holds this venue.';
  // Don't assume ownership: an external venue needs a booking or permission reference.
  if (v.ownership === 'external' && v.authorisation.reference.trim().length < 3) out['authorisation.reference'] = 'Enter the booking or permission reference.';
  return out;
}

const pos = (n: number) => Number.isFinite(n) && n > 0;

/** Every problem that blocks submission, by wizard step. Empty object = ready to submit. */
export function tournamentIssues(t: TournamentDraft, today: string): ValidationIssues {
  const out: ValidationIssues = {};
  const put = (step: keyof ValidationIssues, field: string, msg: string) => ((out[step] ??= {})[field] = msg);
  const cfg = sportConfig(t.basics.sport);

  // 1 · Basics
  const b = t.basics;
  if (b.name.trim().length < 5) put('basics', 'name', 'Give the tournament a name (at least 5 characters).');
  if (!cfg) put('basics', 'sport', 'Pick a sport.');
  if (!b.category) put('basics', 'category', 'Pick a category.');
  if (b.contactName.trim().length < 2) put('basics', 'contactName', 'Enter the tournament contact person.');
  if (!isPhone(b.contactPhone)) put('basics', 'contactPhone', 'Enter a 10-digit contact number.');
  if (b.contactEmail && !isEmail(b.contactEmail)) put('basics', 'contactEmail', 'Enter a valid email or leave it empty.');

  // 2 · Format
  const f = t.format;
  if (cfg && !cfg.formats.includes(f.type)) put('format', 'type', `${cfg.name} doesn’t support this format here.`);
  if (!pos(f.minTeams) || f.minTeams < 2) put('format', 'minTeams', 'At least 2 teams.');
  if (!pos(f.maxTeams) || f.maxTeams < f.minTeams) put('format', 'maxTeams', 'Maximum teams must be at least the minimum.');
  if (f.maxTeams > 128) put('format', 'maxTeams', 'Up to 128 teams.');
  if (cfg && (f.playersPerTeam < cfg.teamSize.min || f.playersPerTeam > cfg.teamSize.max))
    put('format', 'playersPerTeam', `${cfg.name}: ${cfg.teamSize.min}–${cfg.teamSize.max} players on the field.`);
  if (f.squadSize < f.playersPerTeam) put('format', 'squadSize', 'The squad must be at least the players on the field.');
  if (f.substitutes < 0 || f.substitutes > f.squadSize) put('format', 'substitutes', 'Substitutes can’t exceed the squad.');
  if (!pos(f.matchDuration)) put('format', 'matchDuration', 'Enter the match length.');
  if ((f.type === 'league' || f.type === 'round_robin') && !pos(f.rounds)) put('format', 'rounds', 'Enter the number of rounds.');
  if (f.type === 'group_knockout' && (!pos(f.groups) || f.groups * 2 > f.maxTeams)) put('format', 'groups', 'Each group needs at least 2 teams.');

  // 3 · Venue
  if (!t.venues.length) put('venue', 'venues', 'Add the venue where matches will be played.');
  else {
    if (t.venues.filter((v) => v.primary).length !== 1) put('venue', 'primary', 'Mark one venue as the main venue.');
    if (t.venues.some((v) => v.status === 'rejected')) put('venue', 'venues', 'Remove the venue MM rejected, or fix it in Venues.');
    if (t.venues.some((v) => v.ownership === 'external' && !v.authorisation.reference.trim()))
      put('venue', 'authorisation', 'External venues need a booking or permission reference.');
    if (cfg && t.venues.some((v) => !v.sports.includes(cfg.id))) put('venue', 'sports', `Every venue must support ${cfg.name}.`);
  }

  // 4 · Schedule
  const s = t.schedule;
  const dates = ['startDate', 'endDate', 'regOpen', 'regClose', 'teamConfirm', 'squadDeadline', 'fixturesDate'] as const;
  for (const k of dates) if (!isYmd(s[k])) put('schedule', k, 'Pick a date.');
  if (!out.schedule) {
    if (s.startDate <= today) put('schedule', 'startDate', 'The tournament must start after today.');
    if (s.endDate < s.startDate) put('schedule', 'endDate', 'The end date can’t be before the start.');
    if (daysBetween(s.startDate, s.endDate) > SCHEDULE_LIMITS.maxDurationDays) put('schedule', 'endDate', `Up to ${SCHEDULE_LIMITS.maxDurationDays} days long.`);
    if (daysBetween(today, s.startDate) > SCHEDULE_LIMITS.maxLeadDays) put('schedule', 'startDate', 'Start within the next 12 months.');
    // A past opening date just means registration opens on approval.
    if (s.regOpen >= s.regClose) put('schedule', 'regClose', 'Registration must open before it closes.');
    if (s.regClose >= s.startDate) put('schedule', 'regClose', 'Registration must close before the tournament starts.');
    if (s.teamConfirm < s.regClose || s.teamConfirm >= s.startDate) put('schedule', 'teamConfirm', 'Team confirmation falls between registration closing and the start.');
    if (s.squadDeadline < s.regClose || s.squadDeadline >= s.startDate) put('schedule', 'squadDeadline', 'Squad submission falls between registration closing and the start.');
    if (s.fixturesDate < s.regClose || s.fixturesDate > s.startDate) put('schedule', 'fixturesDate', 'Fixtures are published after registration closes and by the start.');
  }

  // 5 · Registration
  const r = t.registration;
  if (r.mode !== 'team' && cfg && !cfg.individual) put('registration', 'mode', `${cfg.name} takes team entries only.`);
  if (r.mode !== 'individual' && (r.teamSize < f.playersPerTeam || r.teamSize > Math.max(f.squadSize, f.playersPerTeam)))
    put('registration', 'teamSize', 'Team size must fit the format’s players and squad.');
  if (r.feeType === 'paid' && (!Number.isInteger(r.fee) || r.fee <= 0)) put('registration', 'fee', 'Enter the registration fee in rupees.');
  if (r.fee > 100000) put('registration', 'fee', 'Up to ₹1,00,000 per entry.');
  if (r.terms.trim().length < 20) put('registration', 'terms', 'Add the registration terms teams agree to.');

  // 6 · Fee, prizes and rules
  const p = t.prizes;
  if (p.winner < 0 || p.runnerUp < 0) put('prizes', 'winner', 'Prize amounts can’t be negative.');
  if (p.runnerUp > p.winner && p.winner > 0) put('prizes', 'runnerUp', 'The runner-up prize can’t be bigger than the winner’s.');
  if (r.feeType === 'paid' && p.paymentInstructions.trim().length < 10) put('prizes', 'paymentInstructions', 'Tell teams how to pay the fee.');
  if (p.rules.trim().length < 20) put('prizes', 'rules', 'Add the tournament rules.');
  if (r.feeType === 'paid' && p.refundPolicy.trim().length < 10) put('prizes', 'refundPolicy', 'Paid entries need a refund policy.');
  if (p.cancellationPolicy.trim().length < 10) put('prizes', 'cancellationPolicy', 'Add the cancellation policy.');

  // 7 · Management model and MM services
  const m = t.management;
  for (const [k, msg] of Object.entries(managementIssues(m, s.startDate, today))) put('management', k, msg);
  return out;
}

export function managementIssues(m: Management, startDate: string, today: string): Record<string, string> {
  const out: Record<string, string> = {};
  const mmRows = RESPONSIBILITIES.filter((r) => m.responsibilities[r.id] === 'mm');
  if (m.model === 'supported' && !m.services.length) out.services = 'Pick at least one MM service, or choose Organisation Managed.';
  if (m.model === 'mm_organised' && (!m.brief || m.brief.scope.trim().length < 20)) out.brief = 'Tell MM what you want organised (20+ characters).';
  // MM Managed: Mera Maidaan handles every row; extras are optional services quoted separately.
  if (m.model !== 'mm_managed')
    for (const r of mmRows) if (r.service && !m.services.some((x) => x.serviceId === r.service)) out[`resp.${r.id}`] = `${r.label} is with MM: add that service.`;
  for (const sel of m.services) {
    const svc = catalogueService(sel.serviceId);
    if (!svc || !svc.available) {
      out[`svc.${sel.serviceId}`] = 'This service isn’t available.';
      continue;
    }
    if (!Number.isInteger(sel.quantity) || sel.quantity < 1) out[`svc.${sel.serviceId}`] = `${svc.name}: enter a quantity.`;
    else if (!sel.dates.length || sel.dates.some((d) => !isYmd(d))) out[`svc.${sel.serviceId}`] = `${svc.name}: pick the dates.`;
    else if (isYmd(startDate) && daysBetween(today, startDate) < svc.leadDays) out[`svc.${sel.serviceId}`] = `${svc.name} must be booked ${svc.leadDays}+ days before the start.`;
  }
  return out;
}

export const issueCount = (v: ValidationIssues) => Object.values(v).reduce((n, x) => n + Object.keys(x ?? {}).length, 0);

/** Where a published tournament is in its life, from its dates. */
export function phaseOf(t: Pick<OrgTournament, 'status' | 'schedule'>, today: string): TournamentPhase | null {
  if (t.status !== 'published') return null;
  const s = t.schedule;
  if (today > s.endDate) return 'completed';
  if (today >= s.startDate) return 'live';
  if (today < s.regOpen) return 'upcoming';
  if (today <= s.regClose) return 'registration_open';
  return 'registration_closed';
}

/**
 * What the ✕ on an organiser's tournament does (owner's rule, Dec 2026): their own drafts, and ones that were refused or
 * withdrawn, are deleted. Anything Mera Maidaan has or has published needs its OK ('ask', then 'asked' until it
 * decides). A finished one stays for its players.
 */
export type Removal = 'delete' | 'ask' | 'asked';
export function removalOf(t: { status: OrgTournament['status']; phase: TournamentPhase | null; withdrawal?: OrgTournament['withdrawal'] }): Removal | null {
  if (['draft', 'rejected', 'withdrawn'].includes(t.status)) return 'delete';
  if (t.phase === 'completed') return null;
  return t.withdrawal ? 'asked' : 'ask';
}

/**
 * A tournament that keeps its organisation from being deleted: teams may be in it (published and not over yet), or
 * Mera Maidaan is working on it. Drafts and refused ones go with the organisation; finished ones stay for the players.
 */
export const holdsOrganisation = (t: { status: OrgTournament['status']; phase: TournamentPhase | null }) =>
  t.status === 'published' ? t.phase !== 'completed' : ['submitted', 'under_review', 'approved', 'suspended'].includes(t.status);

/** My Account › My Organisation shows an organisation only once Mera Maidaan has verified it (owner's rule, Dec 2026). */
export const inMyAccount = (o: Pick<Organisation, 'status'>) => o.status === 'verified';
/** Room for one more? Only the organisations you own count. */
export const canAddOrganisation = (orgs: Pick<MyOrganisation, 'myRole'>[]) => orgs.filter((o) => o.myRole === 'owner').length < MAX_ORGANISATIONS;

/** How an organiser's own tournaments are listed. `from`/`to` (YYYY-MM-DD, both or neither) keep the ones played in those days. */
export type TournamentFilter = { order: 'newest' | 'oldest'; sports: string[]; from: string | null; to: string | null };
export const ALL_TOURNAMENTS: TournamentFilter = { order: 'newest', sports: [], from: null, to: null };
export const isFiltered = (f: TournamentFilter) => f.order !== 'newest' || f.sports.length > 0 || !!f.from;
/** The last one added comes first, unless asked otherwise. */
export function arrangeTournaments<T extends Pick<OrgTournament, 'createdAt'> & { sport: string; startDate: string; endDate: string }>(list: T[], f: TournamentFilter = ALL_TOURNAMENTS): T[] {
  const dir = f.order === 'newest' ? -1 : 1;
  return list
    .filter((t) => (!f.sports.length || f.sports.includes(t.sport)) && (!f.from || !f.to || (!!t.startDate && t.startDate <= f.to && (t.endDate || t.startDate) >= f.from)))
    .sort((a, b) => dir * a.createdAt.localeCompare(b.createdAt));
}

// ---------- material changes ----------
const get = (o: unknown, path: string) => path.split('.').reduce<unknown>((x, k) => (x && typeof x === 'object' ? (x as Record<string, unknown>)[k] : undefined), o);
const show = (v: unknown) =>
  Array.isArray(v)
    ? v.map((x) => (x && typeof x === 'object' && 'name' in x ? String((x as { name: unknown }).name) : String(x))).join(', ')
    : v === null || v === undefined
      ? ''
      : String(v);
/** The material fields that differ between two versions, for the audit log and MM review. */
export function materialChanges(before: TournamentDraft, after: TournamentDraft) {
  return MATERIAL_FIELDS.flatMap((field) => {
    const a = get(before, field);
    const b = get(after, field);
    return JSON.stringify(a) === JSON.stringify(b) ? [] : [{ field, from: show(a), to: show(b) }];
  });
}
/** Estimated cost of the picked services with a list price (quoted ones are excluded and shown as "on quotation"). */
export function servicesEstimate(m: Management) {
  let total = 0;
  let quoted = 0;
  for (const s of m.services) {
    const svc = catalogueService(s.serviceId);
    if (!svc) continue;
    if (svc.price === null) quoted++;
    else total += svc.price * Math.max(1, s.quantity) * Math.max(1, s.dates.length);
  }
  return { total, quoted };
}
