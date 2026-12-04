import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Area } from '@/data/types';
import { DATE_PRESETS, type DatePreset } from '@/screens/join/format';
import { AREA_CENTRES, myUpcoming, type LatLng, type QuickFilters, type SortKey, type UpcomingEntry } from '@/services/tournaments';
import { useSession } from './session';

const KEY = 'mm.join.v1';

export type LocationStatus = 'pending' | 'granted' | 'denied';
export type JoinTab = 'join' | 'my';
export type MySub = 'upcoming' | 'completed';

type JoinState = {
  /** Search centre: GPS when allowed, else the chosen / saved area. */
  centre: LatLng;
  /** "Kakkanad, Kochi". */
  placeLabel: string;
  area: Area;
  locationStatus: LocationStatus;
  /** GPS fix (null when off / denied). */
  gps: LatLng | null;
  rangeKm: number;
  datePreset: DatePreset;
  sport?: string;
  q: string;
  filters: QuickFilters;
  sort: SortKey;
  /** Bumps after a registration so lists / details refetch fresh slots. */
  version: number;
  setRange: (km: number) => void;
  setDate: (p: DatePreset) => void;
  setSport: (s?: string) => void;
  setQ: (q: string) => void;
  setFilters: (f: QuickFilters) => void;
  setSort: (s: SortKey) => void;
  /** Use a manual area (turns GPS centring off). */
  pickArea: (a: Area) => void;
  /** Ask for location again and centre on it. */
  useMyLocation: () => Promise<void>;
  bump: () => void;
  tab: JoinTab;
  sub: MySub;
  setTab: (t: JoinTab) => void;
  setSub: (s: MySub) => void;
  /** Signed-in player's upcoming registrations (null while loading; [] for guests). */
  upcoming: UpcomingEntry[] | null;
  registeredIds: Set<string>;
  /** Optimistic add right after payment (before the refetch lands). */
  addUpcoming: (e: UpcomingEntry) => void;
  /** Ask for location once (first visit to the join screens). */
  ensureLocation: () => void;
};

const Ctx = createContext<JoinState | null>(null);

/** Shared state for the Tournaments list + full map (range, date, filters, location). */
export function JoinProvider({ children }: { children: ReactNode }) {
  const { area: sessionArea, setArea, isGuest } = useSession();
  const [area, setLocalArea] = useState<Area>(sessionArea);
  const [gps, setGps] = useState<LatLng | null>(null);
  const [locationStatus, setStatus] = useState<LocationStatus>('pending');
  const [rangeKm, setRangeKm] = useState(5);
  const [datePreset, setDatePreset] = useState<DatePreset>('month');
  const [sport, setSport] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState<QuickFilters>({});
  const [sort, setSort] = useState<SortKey>('soonest');
  const [version, setVersion] = useState(0);
  const [tab, setTabState] = useState<JoinTab>('join');
  const [sub, setSub] = useState<MySub>('upcoming');
  const [mine, setMine] = useState<UpcomingEntry[] | null>(null);
  const asked = useRef(false);

  // Restore the last Range / Date choice.
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const v = JSON.parse(raw) as { rangeKm?: number; datePreset?: DatePreset; tab?: JoinTab };
        if (v.tab === 'join' || v.tab === 'my') setTabState(v.tab);
        if (typeof v.rangeKm === 'number') setRangeKm(v.rangeKm);
        if (v.datePreset && DATE_PRESETS.some((d) => d.id === v.datePreset)) setDatePreset(v.datePreset);
      })
      .catch(() => {});
  }, []);
  const persist = (patch: { rangeKm?: number; datePreset?: DatePreset; tab?: JoinTab }) =>
    AsyncStorage.setItem(KEY, JSON.stringify({ rangeKm, datePreset, tab, ...patch })).catch(() => {});

  // Upcoming registrations: refetched after every registration (version bump).
  useEffect(() => {
    if (isGuest) return;
    let alive = true;
    myUpcoming(gps ?? AREA_CENTRES[area])
      .then((r) => alive && setMine(r))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isGuest, version, gps, area]);

  const locate = useCallback(async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus('denied');
        return;
      }
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setStatus('granted');
    } catch {
      setStatus('denied');
    }
  }, []);

  // Asked lazily (first visit to the Tournaments page), never at app launch.
  const ensureLocation = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    locate();
  }, [locate]);

  const value = useMemo<JoinState>(() => {
    const centre = gps ?? AREA_CENTRES[area];
    const upcoming = isGuest ? [] : mine;
    return {
      tab,
      sub,
      setTab: (t) => {
        setTabState(t);
        persist({ tab: t });
      },
      setSub,
      upcoming,
      registeredIds: new Set((upcoming ?? []).map((u) => u.tournamentId)),
      addUpcoming: (e) => setMine((cur) => [...(cur ?? []).filter((x) => x.registrationId !== e.registrationId), e].sort((a, b) => a.tournament.startDate.localeCompare(b.tournament.startDate))),
      centre,
      area,
      placeLabel: `${area}, Kochi`,
      locationStatus,
      gps,
      rangeKm,
      datePreset,
      sport,
      q,
      filters,
      sort,
      version,
      setRange: (km) => {
        setRangeKm(km);
        persist({ rangeKm: km });
      },
      setDate: (p) => {
        setDatePreset(p);
        persist({ datePreset: p });
      },
      setSport,
      setQ,
      setFilters,
      setSort,
      pickArea: (a) => {
        setGps(null);
        setLocalArea(a);
        setArea(a);
      },
      useMyLocation: locate,
      bump: () => setVersion((v) => v + 1),
      ensureLocation,
    };
    // persist reads the latest range/date via closure on each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gps, area, locationStatus, rangeKm, datePreset, sport, q, filters, sort, version, locate, ensureLocation, setArea, tab, sub, mine, isGuest]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useJoin(): JoinState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useJoin must be used inside <JoinProvider>');
  return c;
}
