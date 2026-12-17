import { QUICK_SERVICES, quickServiceId, RESPONSIBILITIES, sportConfig, type FormatType, type QuickServiceId } from '@/organise/config';
import { addDays, daysBetween, managementIssues, standardRulesText, suggestedSchedule, tournamentIssues } from '@/organise/rules';
import type { Management, OrgTournamentView, TournamentDraft, VenueSnapshot } from '@/organise/types';

/**
 * The 3-step wizard's working copy and the pure helpers behind it. The screen is simpler than before, but it still
 * fills the same TournamentDraft sections (basics, format, venues, schedule, registration, prizes, management).
 */
export type Draft = Omit<TournamentDraft, 'venues'>;
export const draftOf = (t: OrgTournamentView | TournamentDraft): Draft => ({
  basics: t.basics,
  format: t.format,
  schedule: t.schedule,
  registration: t.registration,
  prizes: t.prizes,
  management: t.management,
});

export type VenueChoice = { id: string; name: string } | null;
export type ManualVenue = {
  name: string;
  address: string;
  location: { lat: number; lng: number } | null;
  permission: 'owned' | 'booking' | 'permission';
  letter: import('@/organise/types').FileRef | null;
};
export const EMPTY_MANUAL: ManualVenue = { name: '', address: '', location: null, permission: 'permission', letter: null };

export const datesBetween = (a: string, b: string) => Array.from({ length: Math.max(1, daysBetween(a, b) + 1) }, (_, i) => addDays(a, i));
export const FORMAT_CHIP: Record<string, string> = { league: 'League', knockout: 'Knockout', round_robin: 'Round robin', group_knockout: 'Group + knockout' };
export const isStandardRules = (d: Draft) => d.prizes.rules.trim() === standardRulesText(d.basics.sport).trim();
export const teamLine = (d: Draft) => {
  const n = d.format.playersPerTeam;
  return n === 1 ? 'Singles · 1 per team' : n === 2 ? 'Doubles · 2 per team' : `${n}-a-side · squads of ${d.format.squadSize}`;
};

/** A new sport: its team sizes and match length, a format it supports, and its standard rules if they were on. */
export function applySport(d: Draft, sport: string): Draft {
  const cfg = sportConfig(sport);
  if (!cfg) return d;
  const standard = isStandardRules(d);
  return {
    ...d,
    basics: { ...d.basics, sport },
    format: {
      ...d.format,
      type: cfg.formats.includes(d.format.type) ? d.format.type : cfg.formats[0]!,
      playersPerTeam: cfg.playersPerTeam,
      squadSize: cfg.squadSize,
      substitutes: cfg.substitutes,
      matchDuration: cfg.matchDuration,
      durationUnit: cfg.durationUnit,
    },
    registration: { ...d.registration, teamSize: cfg.squadSize, mode: cfg.individual ? d.registration.mode : 'team' },
    prizes: standard ? { ...d.prizes, rules: standardRulesText(sport) } : d.prizes,
  };
}

/** New dates: the rest of the schedule follows (registration closes 4 days before unless the organiser moved it). */
export function reschedule(d: Draft, startDate: string, endDate: string, today: string, keepClose: boolean): Draft {
  const end = endDate < startDate ? startDate : endDate;
  const s = suggestedSchedule(startDate, today, daysBetween(startDate, end) + 1);
  const regClose = keepClose && d.schedule.regClose < startDate ? d.schedule.regClose : s.regClose;
  return {
    ...d,
    schedule: {
      ...d.schedule,
      ...s,
      endDate: end,
      regOpen: today,
      regClose,
      teamConfirm: s.teamConfirm < regClose ? regClose : s.teamConfirm,
      squadDeadline: s.squadDeadline < regClose ? regClose : s.squadDeadline,
      fixturesDate: s.fixturesDate < regClose ? regClose : s.fixturesDate,
    },
  };
}

// ---------- step 2: the short service checklist ----------
export const selectedQuick = (d: Draft): QuickServiceId[] =>
  QUICK_SERVICES.filter((q) => d.management.services.some((x) => x.serviceId === quickServiceId(q.id, d.basics.sport))).map((q) => q.id);

/** Turn the ticked checklist into service selections (quantity 1, every tournament day, at the main venue). */
export function withQuick(d: Draft, picked: QuickServiceId[], venueName: string): Management {
  const ids = picked.map((q) => quickServiceId(q, d.basics.sport));
  const days = datesBetween(d.schedule.startDate, d.schedule.endDate);
  const services = ids.map(
    (serviceId) => d.management.services.find((x) => x.serviceId === serviceId) ?? { serviceId, quantity: 1, dates: days, location: venueName, time: '', notes: '' },
  );
  const responsibilities = { ...d.management.responsibilities };
  if (d.management.model !== 'mm_managed') for (const r of RESPONSIBILITIES) responsibilities[r.id] = r.service && ids.includes(r.service) ? 'mm' : 'organisation';
  return { ...d.management, services: services.map((x) => ({ ...x, dates: days, location: venueName || x.location })), responsibilities };
}

// ---------- validation ----------
/** A stand-in snapshot so the shared rules can check step 1 before the venue is saved on the server. */
const pendingVenue = (d: Draft, name: string): VenueSnapshot => ({
  venueId: 'pending',
  name,
  type: 'ground',
  ownership: 'external',
  address: { line: name, city: '', district: '', state: 'Kerala', pin: '' },
  location: null,
  sports: [d.basics.sport],
  facilities: [],
  capacity: null,
  status: 'pending',
  authorisation: { kind: 'permission', reference: 'pending', validUntil: null },
  primary: true,
  snapshotAt: '',
});

/** Step 1's inline errors (field → message). Fields inside "More options" are listed in MORE_FIELDS. */
export function step1Errors(d: Draft, venueName: string | null, today: string): Record<string, string> {
  const issues = tournamentIssues({ ...d, venues: venueName ? [pendingVenue(d, venueName)] : [], management: { ...d.management, services: [] } }, today);
  const out: Record<string, string> = {};
  for (const step of ['basics', 'format', 'schedule', 'registration', 'prizes'] as const) for (const [k, m] of Object.entries(issues[step] ?? {})) out[`${step}.${k}`] = m;
  if (!venueName) out.venue = 'Choose a venue or enter one';
  return out;
}
export const MORE_FIELDS = [
  'schedule.regClose',
  'registration.gender',
  'prizes.winner',
  'prizes.runnerUp',
  'prizes.rules',
  'prizes.cancellationPolicy',
  'prizes.paymentInstructions',
  'prizes.refundPolicy',
  'basics.description',
];

export function step2Error(d: Draft, today: string): string | null {
  const m = managementIssues(d.management, d.schedule.startDate, today);
  if (m.services) return 'Pick at least one service';
  if (m.brief) return m.brief;
  const first = Object.values(m)[0];
  return first ?? null;
}

// ======================= Step 1 · the accordion =======================
/** Step 1's four cards. The first three are required; "More options" is optional. */
export type CardId = 'basic' | 'when' | 'teams' | 'more';
export const CARDS: readonly CardId[] = ['basic', 'when', 'teams', 'more'];
export const REQUIRED_CARDS: readonly CardId[] = ['basic', 'when', 'teams'];
export const CARD_TITLE: Record<CardId, string> = { basic: 'Basic information', when: 'When & where', teams: 'Teams & registration', more: 'More options' };
export type CardErrors = Record<CardId, Record<string, string>>;
export type CardStatus = 'done' | 'required' | 'optional' | 'fix';

export const FORMAT_HINT: Record<string, string> = {
  league: 'Everyone plays everyone; most points wins. Best for up to 8 teams.',
  knockout: 'Lose once and you are out. Quick, good for 16–64 teams.',
  round_robin: 'Everyone plays everyone once in each group. Fair, but needs more time.',
  group_knockout: 'Small groups first, then the top teams play knockouts.',
};
export const formatHint = (type: string) => FORMAT_HINT[type] ?? '';

/** The format we suggest until the organiser picks one: a league for up to 8 teams (round robin where the sport has no league), else knockout. */
export function suggestedFormat(sport: string, maxTeams: number): FormatType {
  const formats = sportConfig(sport)?.formats ?? [];
  const want: FormatType = maxTeams <= 8 ? (formats.includes('league') ? 'league' : 'round_robin') : 'knockout';
  return formats.includes(want) ? want : (formats[0] ?? want);
}

/** "Up to ₹<teams × fee> if all <teams> teams join." Hidden (null) when the fee is empty or 0. */
export function feeHint(maxTeams: number, feeText: string): string | null {
  const fee = Number(feeText.replace(/[^\d]/g, ''));
  if (!feeText.trim() || !(fee > 0)) return null;
  return `Up to ₹${(fee * maxTeams).toLocaleString('en-IN')} if all ${maxTeams} teams join.`;
}

export const DEFAULT_PAYMENT = 'Entry fees are collected through Mera Maidaan and paid to you after the tournament.';
/** The entry fee as typed: 0 is free, anything above is paid (fees go through Mera Maidaan). */
export function withFee(d: Draft, feeText: string): Draft {
  const fee = Math.min(999_999, Number(feeText.replace(/[^\d]/g, '')) || 0);
  return {
    ...d,
    registration: { ...d.registration, fee, feeType: fee > 0 ? 'paid' : 'free' },
    prizes: fee > 0 && !d.prizes.paymentInstructions.trim() ? { ...d.prizes, paymentInstructions: DEFAULT_PAYMENT } : d.prizes,
  };
}

/** Which card a field error belongs to. Anything unknown lands on Basic information. */
export function cardOf(key: string): CardId {
  if (key.startsWith('prizes.') || key === 'registration.gender' || key.startsWith('basics.description') || key === 'basics.poster') return 'more';
  if (key === 'schedule.startDate' || key === 'schedule.endDate' || key.startsWith('venue')) return 'when';
  if (key.startsWith('schedule.') || key.startsWith('registration.') || key === 'format.maxTeams' || key === 'format.minTeams') return 'teams';
  return 'basic';
}

/** What step 1 needs to check: the draft, the venue (picked, or entered by hand) and the fee as typed. */
export type Step1State = { d: Draft; today: string; choice: VenueChoice; manualOn: boolean; manual: ManualVenue; feeText: string };

/** The venue the tournament will use: the picked one, or the hand-entered one once it has a name and address. */
export function venueNameOf(x: Pick<Step1State, 'choice' | 'manualOn' | 'manual'>): string | null {
  if (!x.manualOn) return x.choice?.name ?? null;
  return x.manual.name.trim().length >= 3 && x.manual.address.trim().length >= 5 ? x.manual.name.trim() : null;
}

/** Every step-1 error, grouped by card. */
export function cardErrors(x: Step1State): CardErrors {
  const all = step1Errors(x.d, venueNameOf(x), x.today);
  if (x.manualOn) {
    delete all.venue;
    if (x.manual.name.trim().length < 3) all['venue.name'] = 'Enter the venue name';
    if (x.manual.address.trim().length < 5) all['venue.address'] = 'Enter the address';
    if (x.manual.permission === 'permission' && !x.manual.letter) all['venue.letter'] = 'Upload the permission letter';
  }
  if (!x.feeText.trim()) all['registration.fee'] = 'Enter the entry fee · 0 if it is free';
  if (x.d.basics.name.trim().length > 100) all['basics.name'] = 'Up to 100 characters';
  if (x.d.basics.description.length > 500) all['basics.description'] = 'Up to 500 characters';
  if (all['schedule.regClose']) all['schedule.regClose'] = 'Registration must close before the tournament starts';
  const out: CardErrors = { basic: {}, when: {}, teams: {}, more: {} };
  for (const [k, m] of Object.entries(all)) out[cardOf(k)][k] = m;
  return out;
}

const bad = (errs: CardErrors, c: CardId) => Object.keys(errs[c]).length > 0;
export const isComplete = (c: CardId, done: readonly CardId[], errs: CardErrors) => done.includes(c) && !bad(errs, c);

export function cardStatus(c: CardId, done: readonly CardId[], fix: readonly CardId[], errs: CardErrors): CardStatus {
  if (isComplete(c, done, errs)) return 'done';
  if (fix.includes(c) || done.includes(c)) return 'fix';
  return REQUIRED_CARDS.includes(c) ? 'required' : 'optional';
}

/** The first required card that is not complete, starting after `after` and wrapping round; null when all are done. */
export function nextIncomplete(done: readonly CardId[], errs: CardErrors, after?: CardId): CardId | null {
  const start = after ? REQUIRED_CARDS.indexOf(after) + 1 : 0;
  for (let i = 0; i < REQUIRED_CARDS.length; i++) {
    const c = REQUIRED_CARDS[(start + i) % REQUIRED_CARDS.length]!;
    if (!isComplete(c, done, errs)) return c;
  }
  return null;
}
/** A reopened draft opens its first incomplete card (null: everything is done, all cards stay closed). */
export const firstIncomplete = (done: readonly CardId[], errs: CardErrors) => nextIncomplete(done, errs);

/** Done on a card: if it is valid, mark it complete and open the next incomplete required card; else keep it open and show its errors. */
export function pressDone(c: CardId, done: readonly CardId[], errs: CardErrors): { ok: boolean; done: CardId[]; open: CardId | null } {
  if (bad(errs, c)) return { ok: false, done: done.filter((x) => x !== c), open: c };
  const next = [...new Set([...done, c])];
  return { ok: true, done: next, open: nextIncomplete(next, errs, REQUIRED_CARDS.includes(c) ? c : undefined) };
}

/** Next: Management. Every required card must be complete (and More options valid); the first that is not opens, marked Fix. */
export function pressNext(done: readonly CardId[], errs: CardErrors): { ok: true } | { ok: false; fix: CardId[]; open: CardId } {
  const fix = CARDS.filter((c) => (REQUIRED_CARDS.includes(c) ? !isComplete(c, done, errs) : bad(errs, c)));
  return fix.length ? { ok: false, fix, open: fix[0]! } : { ok: true };
}

export const sectionsLine = (done: readonly CardId[], errs: CardErrors) => {
  const n = REQUIRED_CARDS.filter((c) => isComplete(c, done, errs)).length;
  return n === REQUIRED_CARDS.length ? 'All 3 sections done · ready for Management' : `${n} of 3 sections done`;
};
