import { router } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import {
  AVAILABILITY,
  AVAILABILITY_LABEL,
  citiesOf,
  districtsOf,
  positionsFor,
  SKILL_LABEL,
  SKILL_LEVELS,
  sportLabel,
  STATES,
  type Availability,
  type SquadSkill,
} from '@/config/squad';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import type { PlayerCard } from '@/squad/types';
import { usePlayerActions } from './actions';
import { availabilityStatus, playerBadges } from './cards';
import { EmptyNote, ErrorNote, FilterMenu, Loading, OptionSheet, page, pageBottom, SearchFilterRow, SportChips, useSquadSession, SquadTop, useFromTop } from './kit';
import { card, SquadCard, type CardAction } from './SquadCard';

export type PlayerFilters = {
  state?: string;
  district?: string;
  city?: string;
  position?: string;
  availability?: Availability;
  skill?: SquadSkill;
};
type SheetKind = 'state' | 'district' | 'city' | 'position' | 'availability' | 'skill' | null;

/** Find Players: one sport at a time (ranked per sport), filters combine, default sort wins → points → recently active. */
export function FindPlayers({ pageTop, on, initialSport, onTotal }: { pageTop: ReactNode; on: boolean; initialSport: string; onTotal?: (n: number) => void }) {
  const { isGuest } = useSquadSession();
  const [sport, setSport] = useState(initialSport);
  const [f, setF] = useState<PlayerFilters>({});
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [res, setRes] = useState<{
    key: string;
    items: PlayerCard[];
    total: number;
    next: number | null;
    error: string | null;
  } | null>(null);
  const list = useRef<FlatList<PlayerCard>>(null);
  useFromTop(on, () => list.current?.scrollToOffset({ offset: 0, animated: false }));
  const [more, setMore] = useState(false);
  const [n, setN] = useState(0);
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [menu, setMenu] = useState(false);
  const dockSpace = useTabBarSpace();
  const toast = useToast();
  useEffect(() => {
    const t = setTimeout(() => setQuery(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const key = JSON.stringify([sport, f, query]);
  const params = useCallback(
    (page: number) => ({
      sport: sport,
      ...f,
      q: query || undefined,
      page,
      pageSize: 15,
    }),
    [sport, f, query],
  );
  useEffect(() => {
    let alive = true;
    squads
      .listPlayers(params(1))
      .then(
        (r) =>
          alive &&
          setRes({
            key,
            items: r.items,
            total: r.total,
            next: r.nextPage,
            error: null,
          }),
      )
      .catch(
        (e) =>
          alive &&
          setRes({
            key,
            items: [],
            total: 0,
            next: null,
            error: squadErrorText(e),
          }),
      );
    return () => {
      alive = false;
    };
  }, [key, params, n]);
  const fresh = res && res.key === key ? res : null;
  const rows = fresh && !fresh.error ? fresh.items : null;
  const total = fresh?.total ?? 0;
  const error = fresh?.error ?? null;
  useEffect(() => {
    if (rows) onTotal?.(total);
  }, [rows, total, onTotal]);
  const loadMore = () => {
    if (!fresh?.next || more) return;
    setMore(true);
    squads
      .listPlayers(params(fresh.next))
      .then((r) => setRes((x) => (x && x.key === key ? { ...x, items: [...x.items, ...r.items], next: r.nextPage } : x)))
      .catch((e) => toast.show(squadErrorText(e)))
      .finally(() => setMore(false));
  };
  const refresh = useCallback(() => setN((x) => x + 1), []);
  const actions = usePlayerActions(refresh);

  const changeSport = (s: string | null) => {
    if (!s) return;
    setSport(s);
    setF((x) => ({ ...x, position: undefined })); // positions belong to a sport
  };
  const activeCount = Object.values(f).filter(Boolean).length;
  const menuRows = [
    { key: 'state', label: 'State', value: f.state },
    { key: 'district', label: 'District', value: f.district },
    { key: 'city', label: 'Location', value: f.city },
    { key: 'position', label: 'Position', value: f.position },
    {
      key: 'availability',
      label: 'Availability',
      value: f.availability && AVAILABILITY_LABEL[f.availability],
    },
    { key: 'skill', label: 'Skill', value: f.skill && SKILL_LABEL[f.skill] },
  ];
  const place = f.city ?? f.district ?? f.state ?? 'All areas';

  const top = (
    <View style={page.head}>
      <SquadTop>{pageTop}</SquadTop>
      <SearchFilterRow value={q} onChange={setQ} placeholder="Search players by name" filterCount={activeCount} onFilter={() => setMenu(true)} />
      <SportChips value={sport} onChange={changeSport} />
      <View style={page.scope}>
        <T size={13} w={500} color={card.muted} style={page.flex} numberOfLines={1}>
          {rows ? `${total} ${sportLabel(sport)} player${total === 1 ? '' : 's'} · ${place}` : ' '}
        </T>
        <T size={13} w={800} color="#2350B8">
          Most wins first
        </T>
      </View>
      {error ? <ErrorNote text={error} onRetry={refresh} /> : null}
      {rows === null && !error ? <Loading /> : null}
      {rows?.length === 0 ? (
        <EmptyNote
          title={`No ${sportLabel(sport)} players match`}
          body="Try another location or clear a filter."
          action={activeCount ? 'Clear filters' : undefined}
          onAction={() => setF({})}
        />
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        ref={list}
        data={rows ?? []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={top}
        renderItem={({ item }) => <PlayerListCard p={item} guest={isGuest} busy={actions.busy} onFriend={actions.friend} />}
        ItemSeparatorComponent={Gap}
        contentContainerStyle={[page.content, pageBottom(dockSpace)]}
        onEndReachedThreshold={0.4}
        onEndReached={loadMore}
        ListFooterComponent={
          rows?.length ? (
            <View style={page.footer}>
              {more ? <Loading /> : null}
              <T size={12} w={500} color={card.muted} align="center">
                Wins and points come from verified results only.
              </T>
            </View>
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
      <FilterMenu
        visible={menu}
        rows={menuRows}
        onClose={() => setMenu(false)}
        onClear={() => setF({})}
        onPick={(k) => {
          setMenu(false);
          setSheet(k as SheetKind);
        }}
      />
      <FilterSheets sheet={sheet} sport={sport} f={f} setF={setF} onClose={() => setSheet(null)} />
      {actions.sheet}
    </>
  );
}

const Gap = () => <View style={page.rowGap} />;

function FilterSheets({
  sheet,
  sport,
  f,
  setF,
  onClose,
}: {
  sheet: SheetKind;
  sport: string;
  f: PlayerFilters;
  setF: (fn: (x: PlayerFilters) => PlayerFilters) => void;
  onClose: () => void;
}) {
  const any = <V,>(label: string) => ({ label, v: undefined as V | undefined });
  return (
    <>
      <OptionSheet
        visible={sheet === 'state'}
        title="State"
        value={f.state}
        onClose={onClose}
        options={[any<string>('Any state'), ...STATES.map((s) => ({ label: s, v: s as string | undefined }))]}
        onPick={(v) => setF(() => ({ ...f, state: v, district: undefined, city: undefined }))}
      />
      <OptionSheet
        visible={sheet === 'district'}
        title="District"
        value={f.district}
        onClose={onClose}
        options={[any<string>('Any district'), ...(f.state ? districtsOf(f.state) : STATES.flatMap(districtsOf)).map((d) => ({ label: d, v: d as string | undefined }))]}
        onPick={(v) =>
          setF(() => ({
            ...f,
            state: f.state ?? (v ? STATES.find((s) => districtsOf(s).includes(v)) : undefined),
            district: v,
            city: undefined,
          }))
        }
      />
      <OptionSheet
        visible={sheet === 'city'}
        title="Location"
        value={f.city}
        onClose={onClose}
        options={[
          any<string>('Anywhere'),
          ...STATES.flatMap((s) =>
            districtsOf(s)
              .filter((d) => !f.district || d === f.district)
              .flatMap((d) =>
                citiesOf(s, d).map((c) => ({
                  label: `${c} · ${d}`,
                  v: `${s}|${d}|${c}` as string | undefined,
                })),
              ),
          ),
        ]}
        onPick={(v) => {
          if (!v) return setF(() => ({ ...f, city: undefined }));
          const [state, district, city] = v.split('|');
          setF(() => ({ ...f, state, district, city }));
        }}
      />
      <OptionSheet
        visible={sheet === 'position'}
        title={`${sportLabel(sport)} position`}
        value={f.position}
        onClose={onClose}
        options={[
          any<string>('Any position'),
          ...positionsFor(sport).map((p) => ({
            label: p,
            v: p as string | undefined,
          })),
        ]}
        onPick={(v) => setF(() => ({ ...f, position: v }))}
      />
      <OptionSheet
        visible={sheet === 'availability'}
        title="Availability"
        value={f.availability}
        onClose={onClose}
        options={[
          any<Availability>('Any'),
          ...AVAILABILITY.map((a) => ({
            label: AVAILABILITY_LABEL[a],
            v: a as Availability | undefined,
          })),
        ]}
        onPick={(v) => setF(() => ({ ...f, availability: v }))}
      />
      <OptionSheet
        visible={sheet === 'skill'}
        title="Skill level"
        value={f.skill}
        onClose={onClose}
        options={[
          any<SquadSkill>('Any skill'),
          ...SKILL_LEVELS.map((s) => ({
            label: SKILL_LABEL[s],
            v: s as SquadSkill | undefined,
          })),
        ]}
        onPick={(v) => setF(() => ({ ...f, skill: v }))}
      />
    </>
  );
}

/** What the round button on a player card does, from the friend status. Message and Invite live on the profile. */
function playerAction(p: PlayerCard, busy: string | null, onFriend: (p: PlayerCard) => void): CardAction {
  const b = busy === `f:${p.id}`;
  switch (p.friend) {
    case 'self':
      return {
        kind: 'captain',
        label: 'This is you. Edit your badge',
        onPress: () => router.push('/squad/badge'),
      };
    case 'friends':
      return {
        kind: 'connected',
        label: `Connected with ${p.name}. Open profile`,
        onPress: () => openPlayer(p.id),
      };
    case 'requested':
      return {
        kind: 'sent',
        label: 'Request sent. Tap to cancel',
        onPress: () => onFriend(p),
        busy: b,
      };
    case 'incoming':
      return {
        kind: 'accept',
        label: `Accept request from ${p.name}`,
        onPress: () => onFriend(p),
        busy: b,
      };
    default:
      return {
        kind: 'connect',
        label: `Connect with ${p.name}`,
        onPress: () => onFriend(p),
        busy: b,
      };
  }
}
const openPlayer = (id: string) => router.push({ pathname: '/squad/player/[id]', params: { id } });

export const PlayerListCard = memo(function PlayerListCard({ p, busy, onFriend }: { p: PlayerCard; guest?: boolean; busy: string | null; onFriend: (p: PlayerCard) => void }) {
  // Guests get the sign-in sheet; once signed in, the card they tapped opens.
  const { requireAuth } = useLoginGate();
  return (
    <SquadCard
      who={{ kind: 'person', user: p }}
      name={p.friend === 'self' ? `${p.name} (you)` : p.name}
      badges={playerBadges(p.sports?.length ? p.sports : [p.sport])}
      sub={`${sportLabel(p.sport.sport)} · ${p.sport.position} · ${p.location.city}`}
      status={availabilityStatus(p.availability)}
      rank={p.sport.rank}
      wins={p.sport.wins}
      points={p.sport.points}
      onOpen={() => requireAuth('squad', () => openPlayer(p.id))}
      action={playerAction(p, busy, onFriend)}
    />
  );
});
