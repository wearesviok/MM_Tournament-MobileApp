import { QUICK_SERVICES } from '@/organise/config';
import type { OrgTournamentView, StatusCheck } from '@/organise/types';
import { draftOf, selectedQuick, type CardId } from './wizardModel';

/** The organisation status screen's header pill (board TOrgStatus). */
export type HeaderPill = { label: string; tone: 'green' | 'amber' | 'red' | 'grey' | 'navy' };
export function statusPill(t: Pick<OrgTournamentView, 'status' | 'checks' | 'management' | 'requests' | 'org'>): HeaderPill {
  if (t.status === 'published') return { label: 'Published', tone: 'green' };
  if (t.status === 'rejected') return { label: 'Not approved', tone: 'red' };
  if (t.status === 'suspended') return { label: 'Suspended', tone: 'red' };
  if (t.status === 'withdrawn') return { label: 'Withdrawn', tone: 'grey' };
  if (t.status === 'draft') return { label: 'Draft', tone: 'grey' };
  if (t.status === 'changes_required' || t.checks.some((c) => c.status === 'bad')) return { label: 'Needs changes', tone: 'red' };
  if (t.status === 'approved' && t.checks.every((c) => c.status === 'ok') && agreementDone(t))
    return orgVerified(t) ? { label: 'Ready to publish', tone: 'green' } : { label: 'Approved', tone: 'green' };
  return { label: 'In review', tone: 'amber' };
}

/** Publishing also needs the organisation verified (shown in Profile, not here). */
export const orgVerified = (t: Pick<OrgTournamentView, 'org'>) => t.org.status === 'verified';

/** The whole-event request behind "We run it" (MM Organised), if any. */
export const wholeEventRequest = (t: Pick<OrgTournamentView, 'requests'>) => t.requests.find((r) => r.kind === 'mm_organised' && r.status !== 'cancelled') ?? null;
/** "We run it" also needs MM's quotation accepted and the agreement signed before it can be published. */
export const agreementDone = (t: Pick<OrgTournamentView, 'management' | 'requests'>) => t.management.model !== 'mm_organised' || !!wholeEventRequest(t)?.agreementSignedAt;

const MODEL_VALUE: Record<string, string> = { organisation: 'You run it', supported: 'You run it, we help', mm_organised: 'We run it', mm_managed: 'We run it' };

/** The Management card: how it is run, and the services picked (or, for "We run it", where the quotation stands). */
export function managementLine(t: OrgTournamentView): { value: string; line: string } {
  const value = MODEL_VALUE[t.management.model] ?? 'You run it';
  if (t.management.model === 'mm_organised') {
    const r = wholeEventRequest(t);
    const amount = r?.quote ? `₹${r.quote.amount.toLocaleString('en-IN')}` : '';
    const line = !r
      ? 'Mera Maidaan sends a quotation after you submit'
      : r.agreementSignedAt
        ? 'Quotation accepted · agreement signed'
        : r.status === 'accepted'
          ? 'Quotation accepted · sign the agreement'
          : r.status === 'quotation_sent' && r.quote
            ? `Quotation ${amount} · accept it above`
            : 'Mera Maidaan is preparing your quotation';
    return { value, line };
  }
  const picked = selectedQuick(draftOf(t));
  const labels = QUICK_SERVICES.filter((q) => picked.includes(q.id)).map((q) => q.label);
  const names = labels.length ? labels : t.requests.filter((r) => r.kind === 'service' && r.status !== 'cancelled').map((r) => r.name);
  return { value, line: names.length ? names.join(', ') : 'No Mera Maidaan services' };
}

/** Where a failed check's "Fix" link goes: the organisation form, or the right Step 1 card / Step 2. Null: nothing to fix here. */
export type FixTarget = { kind: 'organisation'; orgId: string } | { kind: 'wizard'; open?: CardId; step?: 2 };
export function fixTarget(c: StatusCheck, t: Pick<OrgTournamentView, 'status' | 'orgId' | 'venues'>): FixTarget | null {
  if (c.status !== 'bad') return null;
  if (c.id === 'organisation' || c.id === 'representative') return { kind: 'organisation', orgId: t.orgId };
  if (!['draft', 'changes_required', 'approved', 'published'].includes(t.status)) return null;
  if (c.id === 'venue') return t.venues.some((v) => v.status === 'rejected') ? { kind: 'wizard', open: 'when' } : { kind: 'wizard', step: 2 };
  if (c.id === 'tournament') return { kind: 'wizard', open: 'basic' };
  return null;
}

/** The line above Publish, and whether it links to Profile. `fmt` formats a YYYY-MM-DD date. */
export function publishNote(
  t: Pick<OrgTournamentView, 'checks' | 'canPublish' | 'schedule' | 'permissions' | 'management' | 'requests' | 'status' | 'org'>,
  today: string,
  fmt: (ymd: string) => string,
): { text: string; profile: boolean } {
  if (!t.permissions.includes('publish')) return { text: 'An owner or admin of your organisation can publish', profile: false };
  if (t.canPublish) return { text: t.schedule.regOpen > today ? `Registration opens on ${fmt(t.schedule.regOpen)}` : 'Registration opens as soon as you publish', profile: false };
  if (!orgVerified(t)) return { text: 'Publishing unlocks after your organisation is verified · see Profile', profile: true };
  if (t.checks.every((c) => c.status === 'ok') && !agreementDone(t)) return { text: 'Publishing unlocks after you accept the quotation and sign the agreement', profile: false };
  return { text: t.checks.length === 2 ? 'Publishing unlocks when both checks pass' : `Publishing unlocks when all ${t.checks.length} checks pass`, profile: false };
}

/**
 * Which version of the status screen an organisation tournament gets (boards TOrgStatus, TOrgStatusFix, TOrgStatusReady).
 * Any failed check → fix; both checks approved → ready (or waiting on the organisation / the "We run it" agreement); otherwise review.
 */
export type OrgScreenState = 'draft' | 'review' | 'fix' | 'ready' | 'waiting_org' | 'waiting_agreement' | 'published' | 'rejected' | 'suspended' | 'withdrawn';
export function orgScreenState(t: Pick<OrgTournamentView, 'status' | 'checks' | 'org' | 'management' | 'requests'>): OrgScreenState {
  if (t.status === 'published') return 'published';
  if (t.status === 'rejected') return 'rejected';
  if (t.status === 'suspended' || t.status === 'withdrawn') return t.status;
  if (t.status === 'draft') return 'draft';
  if (t.status === 'changes_required' || t.checks.some((c) => c.status === 'bad')) return 'fix';
  if (t.checks.length && t.checks.every((c) => c.status === 'ok')) {
    if (!agreementDone(t)) return 'waiting_agreement';
    return orgVerified(t) ? 'ready' : 'waiting_org';
  }
  return 'review';
}
