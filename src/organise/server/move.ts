import { emptyData, type StoreData } from './store';

const pick = <T>(rows: Record<string, T> | undefined, ok: (x: T) => boolean) => Object.fromEntries(Object.entries(rows ?? {}).filter(([, v]) => ok(v)));

/** Of the data a phone saved, only what belongs to one player: what they organise, and their support requests. */
export function minePart(d: StoreData, userId: string): StoreData {
  const orgs = new Set((d.members ?? []).filter((m) => m.userId === userId && m.role === 'owner').map((m) => m.orgId));
  const individuals = pick(d.individuals, (p) => p.userId === userId);
  const owners = new Set([...orgs, ...Object.values(individuals).map((p) => p.id)]);
  const tournaments = pick(d.tournaments, (t) => owners.has(t.orgId));
  const inMine = (x: { tournamentId: string }) => x.tournamentId in tournaments;
  const supportRequests = pick(d.supportRequests, (r) => r.userId === userId);
  const venues = pick(d.venues, (v) => owners.has(v.orgId));
  const requests = pick(d.requests, inMine);
  const own = new Set([...owners, ...Object.keys(tournaments), ...Object.keys(venues), ...Object.keys(requests)]);
  return {
    ...emptyData(),
    version: d.version,
    organisations: pick(d.organisations, (o) => orgs.has(o.id)),
    members: (d.members ?? []).filter((m) => orgs.has(m.orgId)),
    verifications: pick(d.verifications, (v) => orgs.has(v.orgId)),
    individuals,
    venues,
    tournaments,
    requests,
    audit: (d.audit ?? []).filter((a) => own.has(a.entityId)),
    entries: pick(d.entries, inMine),
    matches: pick(d.matches, inMine),
    announcements: (d.announcements ?? []).filter(inMine),
    media: (d.media ?? []).filter(inMine),
    complaints: pick(d.complaints, inMine),
    supportRequests,
    supportMessages: (d.supportMessages ?? []).filter((m) => m.requestId in supportRequests),
  };
}

const TABLES = ['organisations', 'verifications', 'individuals', 'venues', 'tournaments', 'requests', 'entries', 'matches', 'complaints', 'supportRequests'] as const;
const LISTS = ['audit', 'announcements', 'media', 'supportMessages'] as const;

/**
 * Adds a player's part to the shared data. Two phones number their rows alike, so every row gets a new id, with
 * the links between them kept. Returns how many tournaments came in.
 */
export function takeIn(to: StoreData, part: StoreData, userId: string): number {
  const ids = [...TABLES.flatMap((k) => Object.keys(part[k] ?? {})), ...LISTS.flatMap((k) => (part[k] ?? []).map((r) => r.id))].filter((x) => /^[a-z]+_[a-z0-9]+$/.test(x));
  const fresh = new Map(ids.map((x) => [x, `${x.split('_')[0]}_${(++to.seq).toString(36)}m`]));
  const text = JSON.stringify(part).replace(/\b[a-z]+_[a-z0-9]+\b/g, (x) => fresh.get(x) ?? x);
  const p = JSON.parse(text) as StoreData;
  // One organiser profile per account: the one already here stays, and the tournaments go under it.
  const here = Object.values(to.individuals).find((x) => x.userId === userId);
  for (const x of Object.values(p.individuals)) {
    if (!here) continue;
    delete p.individuals[x.id];
    for (const v of Object.values(p.venues)) if (v.orgId === x.id) v.orgId = here.id;
    for (const t of Object.values(p.tournaments))
      if (t.orgId === x.id) {
        t.orgId = here.id;
        t.organiser = { kind: 'individual', profileId: here.id };
      }
  }
  to.supportRequests ??= {};
  for (const r of Object.values(p.supportRequests ?? {})) r.number = `S-${1000 + (to.supportSeq = (to.supportSeq ?? 0) + 1)}`;
  for (const k of TABLES) Object.assign(to[k]!, p[k]);
  to.members.push(...p.members);
  for (const k of LISTS) ((to[k] ??= []) as unknown[]).push(...(p[k] ?? []));
  return Object.keys(p.tournaments).length;
}
