import { useCallback, useEffect, useState } from 'react';
import { byClosestFinish } from '@/components/live/liveCardModel';
import { data, groundById, type Match, type Tournament } from '@/data';

export type LiveTournament = { t: Tournament; match: Match };

/** Tournaments with a game on right now, closest finish first. One with several live games shows the one nearest its end. */
export function liveTournaments(tournaments: Tournament[], matches: Match[]): LiveTournament[] {
  const byId = new Map(tournaments.map((t) => [t.id, t]));
  const out: LiveTournament[] = [];
  for (const match of matches.filter((m) => m.status === 'live').sort(byClosestFinish)) {
    const t = byId.get(match.tournamentId ?? '');
    if (!t) continue;
    byId.delete(t.id);
    out.push({ t, match });
  }
  return out;
}

/** Same search fields as the list below it: name, sport, organiser, venue and area. */
export function filterLive(list: LiveTournament[], sport?: string, q = ''): LiveTournament[] {
  const s = q.trim().toLowerCase();
  return list.filter(({ t }) => (!sport || t.sport === sport) && (!s || [t.name, t.sport, t.organiser, groundById(t.groundId)?.name ?? '', t.area].some((x) => x.toLowerCase().includes(s))));
}

/** null while first loading. A failed load shows no row: an old score must never look live. */
export function useLiveTournaments() {
  const [list, setList] = useState<LiveTournament[] | null>(null);
  const fetchLive = useCallback(
    () =>
      data
        .listMatches({ status: 'live' })
        .then(async (m) => {
          const ids = [...new Set(m.flatMap((x) => (x.tournamentId ? [x.tournamentId] : [])))];
          const t = await Promise.all(ids.map((i) => data.getTournament(i)));
          return liveTournaments(t.filter((x) => x !== null), m);
        })
        .catch(() => []),
    [],
  );
  useEffect(() => {
    let alive = true;
    fetchLive().then((l) => alive && setList(l));
    return () => {
      alive = false;
    };
  }, [fetchLive]);
  const reload = useCallback(() => fetchLive().then(setList), [fetchLive]);
  return { list, reload };
}
