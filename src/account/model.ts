import type { ShareIdentity } from './details';
import type { AccountRecord } from './report';

/**
 * My Account: typed models and the rules for what the main page shows. Pure: no React, no storage.
 * Each part is decided from its own data (never one "new player" flag).
 */

export type AccountRole = 'player' | 'organiser' | 'referee';
/** Verified / Verify / In review / Failed (+ reason). */
export type VerifyState = 'verified' | 'todo' | 'review' | 'failed';
export type VerifyItem = { state: VerifyState; reason?: string };
export type VerifyKey = 'mobile' | 'email' | 'player' | 'age';
export type Verification = Record<VerifyKey, VerifyItem>;
export const VERIFY_KEYS: VerifyKey[] = ['mobile', 'email', 'player', 'age'];

/** What GET /me/account returns for the main page (private fields such as date of birth are not in it). */
export type AccountOverview = {
  /** Name and photo for the share picture; null when a guardian has to consent first. */
  share: ShareIdentity | null;
  mmId: string;
  name: string;
  photo?: string;
  /** Only the roles this account holds; `player` always. The server checks each role's permissions again. */
  roles: AccountRole[];
  verification: Verification;
  /** Whole percent of the profile that is filled in: the lime ring around the picture. */
  profileFilled: number;
  /** Sport ids, primary first. */
  sports: string[];
  record: AccountRecord;
  /** Things waiting on the player (each 0 when there is nothing). */
  waiting: { teamInvites: number; challengesToAnswer: number; refereeToAccept: number };
};

/** Build phase: P0 rows first; P1 and P2 rows appear only after approval. */
export type Phase = 'p0' | 'p1' | 'p2';
export const ACCOUNT_PHASE: Phase = 'p2';
const atLeast = (phase: Phase, min: Phase) => ['p0', 'p1', 'p2'].indexOf(phase) >= ['p0', 'p1', 'p2'].indexOf(min);

export type RowId =
  | 'management'
  | 'organisers'
  | 'assigned'
  | 'details'
  | 'sports'
  | 'tournaments'
  | 'matches'
  | 'performance'
  | 'teams'
  | 'awards'
  | 'challenges'
  | 'social'
  | 'notifications'
  | 'payments'
  | 'settings'
  | 'help';

const PLAYER_ROWS: { id: RowId; phase: Phase }[] = [
  { id: 'details', phase: 'p0' },
  { id: 'sports', phase: 'p0' },
  { id: 'tournaments', phase: 'p0' },
  { id: 'matches', phase: 'p0' },
  { id: 'performance', phase: 'p1' },
  { id: 'teams', phase: 'p1' },
  { id: 'awards', phase: 'p1' },
  { id: 'challenges', phase: 'p1' },
  { id: 'social', phase: 'p2' },
];
const MANAGEMENT_ROWS: { id: RowId; phase: Phase }[] = [
  { id: 'notifications', phase: 'p0' },
  { id: 'payments', phase: 'p2' },
  { id: 'settings', phase: 'p0' },
  { id: 'help', phase: 'p0' },
];

/** The first expandable card: the role's own tools first, then the player rows for this phase. */
export function roleRows(role: AccountRole, phase: Phase = ACCOUNT_PHASE): RowId[] {
  const lead: RowId[] = role === 'organiser' ? ['management', 'organisers'] : role === 'referee' ? ['assigned'] : [];
  return [...lead, ...PLAYER_ROWS.filter((r) => atLeast(phase, r.phase)).map((r) => r.id)];
}
export const managementRows = (phase: Phase = ACCOUNT_PHASE): RowId[] => MANAGEMENT_ROWS.filter((r) => atLeast(phase, r.phase)).map((r) => r.id);

/** The four stat cards. Win Rate and Awards open their pages from P1; before that they show numbers only. */
export type StatId = 'tournaments' | 'challenges' | 'winRate' | 'awards';
export const STAT_IDS: StatId[] = ['tournaments', 'challenges', 'winRate', 'awards'];
export const statTappable = (id: StatId, phase: Phase = ACCOUNT_PHASE) => id === 'tournaments' || id === 'challenges' || atLeast(phase, 'p1');

/** The role to show: the remembered one if the account still holds it, else Player. */
export const pickRole = (roles: AccountRole[], remembered: AccountRole | null): AccountRole => (remembered && roles.includes(remembered) ? remembered : 'player');

export function verificationProgress(v: Verification) {
  const left = VERIFY_KEYS.filter((k) => v[k].state !== 'verified');
  return { done: VERIFY_KEYS.length - left.length, total: VERIFY_KEYS.length, left, complete: left.length === 0 };
}

/** A lime tag: only when the player must act. `n` is how many things wait. */
export type RowTag = { kind: 'verify' | 'invites' | 'answer' | 'accept'; n: number };
export function rowTag(id: RowId, a: AccountOverview, phase: Phase = ACCOUNT_PHASE): RowTag | null {
  switch (id) {
    case 'details':
      return verificationProgress(a.verification).complete ? null : { kind: 'verify', n: 1 };
    case 'teams':
      return atLeast(phase, 'p1') && a.waiting.teamInvites ? { kind: 'invites', n: a.waiting.teamInvites } : null;
    case 'challenges':
      return atLeast(phase, 'p1') && a.waiting.challengesToAnswer ? { kind: 'answer', n: a.waiting.challengesToAnswer } : null;
    case 'assigned':
      return a.waiting.refereeToAccept ? { kind: 'accept', n: a.waiting.refereeToAccept } : null;
    default:
      return null;
  }
}

/** "3 to do" on the closed first card: one per row that has a tag. */
export const todoCount = (role: AccountRole, a: AccountOverview, phase: Phase = ACCOUNT_PHASE) => roleRows(role, phase).filter((id) => rowTag(id, a, phase)).length;

/** Old links into My Account and where they go now. */
export function profileSectionHref(section: string | undefined): '/profile/organisers' | null {
  return section === 'organisers' ? '/profile/organisers' : null;
}
