import { router } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { citiesOf, districtsOf, SQUAD_CATEGORIES, sportLabel, STATES, type SquadCategory } from '@/config/squad';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import { useToast } from '@/state/toast';
import type { SquadCard as SquadData, SquadVisibility } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useSquadActions } from './actions';
import { squadBadges, squadStatus } from './cards';
import { EmptyNote, ErrorNote, FilterMenu, Loading, OptionSheet, page, pageBottom, SearchFilterRow, SportChips, SquadTop, useFromTop } from './kit';
import { card, SquadCard, type CardAction } from './SquadCard';

type TeamFilters = {
  state?: string;
  district?: string;
  city?: string;
  category?: SquadCategory;
  visibility?: SquadVisibility;
  lookingForPlayers?: boolean;
  minSlots?: number;
};
type SheetKind = 'district' | 'city' | 'category' | 'visibility' | 'looking' | 'slots' | null;

/** Explore Teams: ranked per sport (wins → points → recently active). Private squads show, but join only by invitation. */
export function ExploreTeams({
  pageTop,
  on,
  initialSport,
  onTotal,
}: {
  pageTop: ReactNode;
  on: boolean;
  initialSport: string | null;
  onTotal?: (n: number) => void;
}) {
  const { requireAuth } = useLoginGate();
  const [sport, setSport] = useState<string | null>(initialSport);
  const [f, setF] = useState<TeamFilters>({});
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [res, setRes] = useState<{
    key: string;
    items: SquadData[];
    total: number;
    next: number | null;
    error: string | null;
  } | null>(null);
  const list = useRef<FlatList<SquadData>>(null);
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

  const key = JSON.stringify([sport ?? undefined, f, query]);
  const params = useCallback(
    (page: number) => ({
      sport: sport ?? undefined,
      ...f,
      q: query || undefined,
      page,
      pageSize: 12,
    }),
    [sport, f, query],
  );
  useEffect(() => {
    let alive = true;
    squads
      .listSquads(params(1))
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
      .listSquads(params(fresh.next))
      .then((r) => setRes((x) => (x && x.key === key ? { ...x, items: [...x.items, ...r.items], next: r.nextPage } : x)))
      .catch((e) => toast.show(squadErrorText(e)))
      .finally(() => setMore(false));
  };
  const refresh = useCallback(() => setN((x) => x + 1), []);
  const actions = useSquadActions(refresh);

  const activeCount = Object.values(f).filter((v) => v !== undefined).length;
  const menuRows = [
    { key: 'district', label: 'District', value: f.district },
    { key: 'city', label: 'Location', value: f.city },
    { key: 'category', label: 'Category', value: f.category },
    {
      key: 'visibility',
      label: 'Public or private',
      value: f.visibility && (f.visibility === 'public' ? 'Public' : 'Private'),
    },
    {
      key: 'looking',
      label: 'Looking for players',
      value: f.lookingForPlayers === undefined ? undefined : f.lookingForPlayers ? 'Looking for players' : 'Not recruiting',
    },
    {
      key: 'slots',
      label: 'Free slots',
      value: f.minSlots ? `${f.minSlots}+ slots` : undefined,
    },
  ];
  const close = () => setSheet(null);
  const place = f.city ?? f.district ?? f.state ?? 'All areas';
  const create = () => requireAuth('createTeam', () => router.push('/squad/create'));

  const top = (
    <View style={page.head}>
      <SquadTop>{pageTop}</SquadTop>
      <SearchFilterRow value={q} onChange={setQ} placeholder="Search squads by name" filterCount={activeCount} onFilter={() => setMenu(true)} />
      <SportChips value={sport} onChange={setSport} allLabel="All" />
      <View style={page.scope}>
        <T size={13} w={500} color={card.muted} style={page.flex} numberOfLines={1}>
          {rows ? `${total} ${sport ? sportLabel(sport) + ' ' : ''}squad${total === 1 ? '' : 's'} · ${place}` : ' '}
        </T>
        <T size={13} w={800} color="#2350B8">
          Most wins first
        </T>
      </View>
      {!sport ? (
        <T size={12} w={500} color={card.muted} style={styles.note}>
          Ranks are per sport. Pick a sport to see rank numbers.
        </T>
      ) : null}
      {error ? <ErrorNote text={error} onRetry={refresh} /> : null}
      {rows === null && !error ? <Loading /> : null}
      {rows?.length === 0 ? (
        <EmptyNote
          title={`No ${sport ? sportLabel(sport) + ' ' : ''}squads match`}
          body="Widen the area, clear a filter, or start your own squad."
          action="Create a squad"
          onAction={create}
        />
      ) : null}
    </View>
  );

  return (
    <>
      <FlatList
        ref={list}
        data={rows ?? []}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={top}
        renderItem={({ item }) => <TeamListCard s={item} ranked={!!sport} busy={actions.busy} onRequest={actions.request} onToast={toast.show} />}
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
      <OptionSheet
        visible={sheet === 'district'}
        title="District"
        value={f.district}
        onClose={close}
        options={[
          { label: 'Any district', v: undefined as string | undefined },
          ...STATES.flatMap((s) =>
            districtsOf(s).map((d) => ({
              label: d,
              v: d as string | undefined,
            })),
          ),
        ]}
        onPick={(v) =>
          setF({
            ...f,
            state: v ? STATES.find((s) => districtsOf(s).includes(v)) : undefined,
            district: v,
            city: undefined,
          })
        }
      />
      <OptionSheet
        visible={sheet === 'city'}
        title="Location"
        value={f.city}
        onClose={close}
        options={[
          { label: 'Anywhere', v: undefined as string | undefined },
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
          if (!v) return setF({ ...f, city: undefined });
          const [state, district, city] = v.split('|');
          setF({ ...f, state, district, city });
        }}
      />
      <OptionSheet
        visible={sheet === 'category'}
        title="Category"
        value={f.category}
        onClose={close}
        options={[
          { label: 'Any category', v: undefined as SquadCategory | undefined },
          ...SQUAD_CATEGORIES.map((c) => ({
            label: c,
            v: c as SquadCategory | undefined,
          })),
        ]}
        onPick={(v) => setF({ ...f, category: v })}
      />
      <OptionSheet
        visible={sheet === 'visibility'}
        title="Public or private"
        value={f.visibility}
        onClose={close}
        options={[
          { label: 'Both', v: undefined as SquadVisibility | undefined },
          {
            label: 'Public',
            v: 'public' as SquadVisibility | undefined,
            hint: 'Anyone can ask to join',
          },
          {
            label: 'Private',
            v: 'private' as SquadVisibility | undefined,
            hint: 'Join by invitation only',
          },
        ]}
        onPick={(v) => setF({ ...f, visibility: v })}
      />
      <OptionSheet
        visible={sheet === 'looking'}
        title="Looking for players"
        value={f.lookingForPlayers}
        onClose={close}
        options={[
          { label: 'Any', v: undefined as boolean | undefined },
          { label: 'Looking for players', v: true as boolean | undefined },
          { label: 'Not recruiting', v: false as boolean | undefined },
        ]}
        onPick={(v) => setF({ ...f, lookingForPlayers: v })}
      />
      <OptionSheet
        visible={sheet === 'slots'}
        title="Free slots"
        value={f.minSlots}
        onClose={close}
        options={[
          { label: 'Any', v: undefined as number | undefined },
          ...[1, 2, 3, 5].map((n) => ({
            label: `${n}+ free slot${n === 1 ? '' : 's'}`,
            v: n as number | undefined,
          })),
        ]}
        onPick={(v) => setF({ ...f, minSlots: v })}
      />
      {actions.positionsSheet}
    </>
  );
}

const Gap = () => <View style={page.rowGap} />;
const openSquad = (id: string) => router.push({ pathname: '/squad/[id]', params: { id } });

/** The round button on a squad card, from the viewer's relation to the squad and its state. */
function squadAction(s: SquadData, busy: string | null, onRequest: (s: SquadData) => void, onToast: (m: string) => void): CardAction {
  if (s.my.status === 'member')
    return s.my.role === 'admin' || s.my.role === 'captain'
      ? {
          kind: 'captain',
          label: `My squad: manage ${s.name}`,
          onPress: () => openSquad(s.id),
        }
      : {
          kind: 'member',
          label: `You are a member of ${s.name}`,
          onPress: () => openSquad(s.id),
        };
  if (s.my.status === 'invited')
    return {
      kind: 'invited',
      label: `You're invited to ${s.name}. Answer in My Squads`,
      onPress: () => router.push({ pathname: '/players', params: { section: 'mine' } }),
    };
  if (s.my.status === 'requested')
    return {
      kind: 'sent',
      label: 'Join request sent. Cancel it in My Squads',
      onPress: () => onToast('Join request sent. You can cancel it in My Squads.'),
    };
  if (s.visibility === 'private')
    return {
      kind: 'locked',
      label: 'Invite only',
      onPress: () => onToast('Invite only: ask the captain for a link'),
    };
  if (s.slots === 0)
    return {
      kind: 'locked',
      label: 'Squad is full',
      onPress: () => onToast(`${s.name} is full`),
    };
  if (s.recruitment === 'closed')
    return {
      kind: 'locked',
      label: 'Not recruiting',
      onPress: () => onToast(`${s.name} isn't recruiting right now`),
    };
  return {
    kind: 'join',
    label: `Ask to join ${s.name}`,
    onPress: () => onRequest(s),
    busy: busy === `j:${s.id}`,
  };
}

export const TeamListCard = memo(function TeamListCard({
  s,
  ranked,
  busy,
  onRequest,
  onToast,
}: {
  s: SquadData;
  ranked: boolean;
  busy: string | null;
  onRequest: (s: SquadData) => void;
  onToast: (m: string) => void;
}) {
  // Guests get the sign-in sheet; once signed in, the card they tapped opens.
  const { requireAuth } = useLoginGate();
  return (
    <SquadCard
      who={{
        kind: 'squad',
        name: s.name,
        initials: s.initials,
        color: s.color,
        logo: s.logo,
      }}
      name={s.name}
      badges={squadBadges(s)}
      sub={`${sportLabel(s.sport)} · ${s.category} · ${s.location.city}`}
      status={squadStatus(s)}
      rank={ranked ? s.rank : null}
      wins={s.wins}
      points={s.points}
      onOpen={() => requireAuth('squad', () => openSquad(s.id))}
      action={squadAction(s, busy, onRequest, onToast)}
    />
  );
});

const styles = StyleSheet.create({
  note: {
    backgroundColor: '#EEF1F8',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
});
