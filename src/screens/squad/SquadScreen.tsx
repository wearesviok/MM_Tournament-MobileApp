import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { Animated, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfileHeader } from '@/components/home/ProfileHeader';
import { PageBackground } from '@/components/ui/PageBackground';
import { UserBadge } from '@/components/ui/UserBadge';
import { isSquadSport, SQUAD_LIMITS, SQUAD_SPORT_IDS } from '@/config/squad';
import { AREAS } from '@/screens/join/HelloHeader';
import { AreaSheet, select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { FriendLists, MySquadsOverview } from '@/squad/types';
import { useJoin } from '@/state/join';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { fontFamily, lv } from '@/theme';
import { ExploreTeams } from './ExploreTeams';
import { FindPlayers } from './FindPlayers';
import { LIMIT_MESSAGE, NavyFill, PAGE_PAD, sq, useMyProfile, useSquadSession } from './kit';
import { MySquads, type MineTab } from './MySquads';

type Section = 'players' | 'teams' | 'mine';

/**
 * SQUAD main page, on the same white header and background as Challenges and Tournaments:
 * "Hello {name}" header (your own badge opens "Your badge") · "Squad" · Create a squad · three tab boxes
 * (Find Players, Explore Teams, My Squads) · the selected section's list.
 */
/** My Squads' inner tab, remembered while the app is open. */
let lastMineTab: MineTab = 'squads';
const sectionOf = (v?: string): Section | null => (v === 'players' || v === 'teams' || v === 'mine' ? v : null);

export function SquadScreen() {
  const params = useLocalSearchParams<{ section?: string; sport?: string; tab?: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const { me, isGuest } = useSquadSession();
  const { profile, reload: reloadMe } = useMyProfile();
  const [section, setSection] = useState<Section>(sectionOf(params.section) ?? 'players');
  const [mineTab, setMineTab] = useState<MineTab>(params.tab === 'players' || params.tab === 'squads' ? params.tab : lastMineTab);
  const onMineTab = setMineTab;
  useEffect(() => {
    lastMineTab = mineTab;
  }, [mineTab]);
  const [overview, setOverview] = useState<MySquadsOverview | null>(null);
  const [friends, setFriends] = useState<FriendLists | null>(null);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [counts, setCounts] = useState<{
    players: number | null;
    teams: number | null;
  }>({ players: null, teams: null });
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  const onPlayersTotal = useCallback((n: number) => setCounts((c) => (c.players === n ? c : { ...c, players: n })), []);
  const onTeamsTotal = useCallback((n: number) => setCounts((c) => (c.teams === n ? c : { ...c, teams: n })), []);

  const mySport = me?.sports.map((x) => x.sport).find(isSquadSport);
  const initialSport = isSquadSport(params.sport) ? params.sport : (mySport ?? SQUAD_SPORT_IDS[0]!);

  // My Squads (both inner tabs) and the header's inbox count. Reloaded on focus and whenever My Squads opens,
  // so connecting, accepting or cancelling anywhere in the app shows up here.
  const loadOverview = useCallback(() => {
    if (isGuest) {
      setOverview(null);
      setFriends(null);
      return;
    }
    setOverviewError(null);
    Promise.all([squads.mySquads(), squads.listFriends()])
      .then(([o, f]) => {
        setOverview(o);
        setFriends(f);
      })
      .catch((e) => setOverviewError(squadErrorText(e)));
  }, [isGuest]);
  // Refresh when coming back from a squad, create or badge screen.
  useFocusEffect(
    useCallback(() => {
      loadOverview();
      reloadMe();
    }, [loadOverview, reloadMe]),
  );
  // Tab counts before a tab is opened; the open list keeps them current through onTotal.
  useEffect(() => {
    let alive = true;
    squads
      .listPlayers({ sport: initialSport, pageSize: 1 })
      .then((r) => alive && setCounts((c) => ({ ...c, players: c.players ?? r.total })))
      .catch(() => {});
    squads
      .listSquads({ pageSize: 1 })
      .then((r) => alive && setCounts((c) => ({ ...c, teams: c.teams ?? r.total })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [initialSport]);

  const used = overview?.limits.squads ?? 0;
  const max = overview?.limits.maxSquads ?? SQUAD_LIMITS.maxSquadsPerUser;
  const atLimit = !!overview && used >= max;
  const create = () =>
    requireAuth('createTeam', () => {
      if (atLimit) return toast.show(LIMIT_MESSAGE);
      router.push('/squad/create');
    });
  const onSearch = () => {
    if (section === 'mine') pick('players');
    setTimeout(() => searchRef.current?.focus(), section === 'mine' ? 350 : 0);
  };

  // Sections open on first visit and then stay mounted (hidden), so each keeps its scroll position.
  const [opened, setOpened] = useState<Record<Section, boolean>>({
    players: false,
    teams: false,
    mine: false,
    [section]: true,
  });
  const pick = (v: Section) => {
    setOpened((o) => (o[v] ? o : { ...o, [v]: true }));
    setSection(v);
    if (v === 'mine') loadOverview();
  };
  // Deep links into a page that stays mounted (it's a tab): /players?section=mine&tab=players.
  // Applied while rendering when the link changes; the focus effect reloads the data.
  const [link, setLink] = useState({ section: params.section, tab: params.tab });
  if (link.section !== params.section || link.tab !== params.tab) {
    setLink({ section: params.section, tab: params.tab });
    const s = sectionOf(params.section);
    if (s) {
      setOpened((o) => (o[s] ? o : { ...o, [s]: true }));
      setSection(s);
    }
    if (params.tab === 'players' || params.tab === 'squads') setMineTab(params.tab);
  }

  // The top part is built once here and never scrolls or changes size between sections.
  const top = (
    <View>
      <SquadHello
        badge={me ? <UserBadge user={profile ?? { id: me.id, name: me.name }} size={54} /> : null}
        onAvatar={() => requireAuth('squad', () => router.push('/squad/badge'))}
        onSearch={onSearch}
        topInset={insets.top}
        inbox={(overview?.invitations.length ?? 0) + (friends?.incoming.length ?? 0)}
      />
      <View style={styles.page}>
        <T size={34} w={800} color="#0B1C46" accessibilityRole="header" style={styles.title}>
          Squad
        </T>
        <Pressable
          onPress={() => {
            select();
            create();
          }}
          accessibilityRole="button"
          accessibilityLabel={isGuest ? 'Create a squad. Sign in first' : `Create a squad. You become the captain. ${used} of ${max} squads used`}
          accessibilityHint={atLimit ? LIMIT_MESSAGE : undefined}
          style={({ pressed }) => [styles.create, pressed && styles.pressed]}
        >
          <NavyFill radius={20} />
          <View style={styles.plus}>
            <Ionicons name="add" size={26} color={sq.navy} />
          </View>
          <View style={styles.flex}>
            <T size={20} w={800} color={sq.white} style={styles.italic} numberOfLines={1}>
              Create a squad
            </T>
            <T size={13} w={500} color="#A9B3D1" numberOfLines={1}>
              You become the captain · {used} of {max} squads used
            </T>
          </View>
          <Ionicons name="chevron-forward" size={22} color={sq.lime} />
        </Pressable>
        <TabBoxes
          value={section}
          onChange={pick}
          items={[
            {
              v: 'players',
              label: 'Find Players',
              n: counts.players === null ? ' ' : `${counts.players} near you`,
              icon: 'person-add-outline',
            },
            {
              v: 'teams',
              label: 'Explore Teams',
              n: counts.teams === null ? ' ' : `${counts.teams} team${counts.teams === 1 ? '' : 's'}`,
              icon: 'shield-outline',
            },
            {
              v: 'mine',
              label: 'My Squads',
              n: `${used} of ${max}`,
              icon: 'people-outline',
            },
          ]}
        />
      </View>
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      {top}
      <View style={styles.body}>
        <Pane on={section === 'players'} opened={opened.players}>
          <FindPlayers initialSport={initialSport} searchRef={section === 'teams' ? undefined : searchRef} onTotal={onPlayersTotal} />
        </Pane>
        <Pane on={section === 'teams'} opened={opened.teams}>
          <ExploreTeams initialSport={isSquadSport(params.sport) ? params.sport : null} searchRef={section === 'teams' ? searchRef : undefined} onTotal={onTeamsTotal} />
        </Pane>
        <Pane on={section === 'mine'} opened={opened.mine}>
          <MySquads data={overview} friends={friends} error={overviewError} reload={loadOverview} isGuest={isGuest} tab={mineTab} onTab={onMineTab} onFindPlayers={() => pick('players')} />
        </Pane>
      </View>
    </View>
  );
}

/** The shared "Hello {first name}" header (as on Challenges and Tournaments) with the user's own badge. */
/** `inbox`: squad invitations + incoming connection requests, shown on the bell. */
function SquadHello({ badge, onAvatar, onSearch, topInset, inbox }: { badge: React.ReactNode; onAvatar: () => void; onSearch: () => void; topInset: number; inbox: number }) {
  const { me, isGuest } = useSquadSession();
  const j = useJoin();
  const [areaOpen, setAreaOpen] = useState(false);
  const unread = isGuest ? 0 : inbox;
  const firstName = isGuest || !me ? 'Guest' : (me.name.trim().split(/\s+/)[0] ?? 'Guest');
  return (
    <View style={[styles.hello, { paddingTop: topInset + 12 }]}>
      <ProfileHeader
        name={firstName}
        isGuest={isGuest}
        area={j.area}
        place={j.placeLabel}
        unread={unread}
        searchLabel="Search squads and players"
        onLight
        avatar={badge}
        avatarLabel={isGuest ? 'Sign in' : 'Your badge: change how you show on squad cards'}
        onAvatar={onAvatar}
        onLocation={() => setAreaOpen(true)}
        onSearch={onSearch}
        onNotifications={() => router.push('/notifications')}
      />
      <AreaSheet
        visible={areaOpen}
        areas={AREAS}
        value={j.area}
        usingGps={!!j.gps}
        onPick={(a) => {
          j.pickArea(a);
          setAreaOpen(false);
        }}
        onGps={() => {
          j.useMyLocation();
          setAreaOpen(false);
        }}
        onClose={() => setAreaOpen(false)}
      />
    </View>
  );
}

/** One section under the fixed top. Hidden sections stay mounted (scroll kept) but can't be seen, tapped or read. */
function Pane({ on, opened, children }: { on: boolean; opened: boolean; children: React.ReactNode }) {
  if (!opened) return null;
  return (
    <View
      style={[StyleSheet.absoluteFill, !on && styles.hidden]}
      pointerEvents={on ? 'auto' : 'none'}
      aria-hidden={!on}
      accessibilityElementsHidden={!on}
      importantForAccessibility={on ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </View>
  );
}

/** Small phones (under 360 pt wide) use the app's tighter values, the same rule as Challenges. */
const TAB_SIZES = {
  regular: { label: 14, count: 11, icon: 40, glyph: 19, gap: 6 },
  narrow: { label: 12, count: 10, icon: 34, glyph: 16, gap: 4 },
} as const;
const TAB_LIME = '#D7FF00';
const TAB_FADE_MS = 150;

/**
 * Three equal square boxes acting as tabs. Unselected: navy gradient, white label, grey count.
 * Selected: the whole box is solid lime with navy text. Only colours change, never the size.
 */
function TabBoxes({
  value,
  onChange,
  items,
}: {
  value: Section;
  onChange: (v: Section) => void;
  items: {
    v: Section;
    label: string;
    n: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[];
}) {
  const t = useWindowDimensions().width < 360 ? TAB_SIZES.narrow : TAB_SIZES.regular;
  return (
    <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel="Squad sections">
      {items.map((it) => (
        <TabBox key={it.v} item={it} on={it.v === value} t={t} onPress={() => onChange(it.v)} />
      ))}
    </View>
  );
}

function TabBox({
  item,
  on,
  t,
  onPress,
}: {
  item: { label: string; n: string; icon: keyof typeof Ionicons.glyphMap };
  on: boolean;
  t: (typeof TAB_SIZES)[keyof typeof TAB_SIZES];
  onPress: () => void;
}) {
  // Optional 150 ms fade of the lime fill; skipped when the user asks for reduced motion.
  const reduce = useReducedMotion();
  const [lime] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    if (reduce) return lime.setValue(on ? 1 : 0);
    const a = Animated.timing(lime, {
      toValue: on ? 1 : 0,
      duration: TAB_FADE_MS,
      useNativeDriver: Platform.OS !== 'web',
    });
    a.start();
    return () => a.stop();
  }, [on, reduce, lime]);
  const ink = on ? sq.navy : sq.white;
  return (
    <Pressable
      onPress={() => {
        select();
        onPress();
      }}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      aria-selected={on}
      accessibilityLabel={item.label}
      accessibilityHint={item.n.trim() || undefined}
      style={({ pressed }) => [styles.tab, on && styles.tabOn, pressed && styles.pressed]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: Animated.subtract(1, lime) }]}>
        <NavyFill radius={20} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.tabLime, { opacity: lime }]} />
      <View
        style={[
          styles.tabIcon,
          {
            width: t.icon,
            height: t.icon,
            borderRadius: t.icon / 2,
            marginBottom: t.gap,
          },
        ]}
      >
        <Ionicons name={item.icon} size={t.glyph} color={TAB_LIME} />
      </View>
      <T size={t.label} w={800} color={ink} numberOfLines={1} style={styles.italic} maxFontSizeMultiplier={1}>
        {item.label}
      </T>
      <T size={t.count} w={700} color={on ? sq.navy : '#A9B3D1'} numberOfLines={1} maxFontSizeMultiplier={1}>
        {item.n}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  flex: { flex: 1, minWidth: 0 },
  hello: { paddingBottom: 4 },
  page: { paddingHorizontal: PAGE_PAD, paddingTop: 14, gap: 14 },
  title: {
    fontFamily: fontFamily.bodyHeavyItalic,
    lineHeight: 40,
    letterSpacing: -0.5,
  },
  italic: { fontFamily: fontFamily.bodyHeavyItalic },
  pressed: { opacity: 0.88 },
  create: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    minHeight: 72,
    borderRadius: 20,
    backgroundColor: sq.navy,
    boxShadow: '6px 6px 14px rgba(11,22,51,0.35)',
  },
  plus: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#D8F53A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  hidden: { opacity: 0 },
  tabs: { flexDirection: 'row', gap: 10 },
  tab: {
    flex: 1,
    minWidth: 0,
    aspectRatio: 1,
    overflow: 'hidden',
    minHeight: 44,
    borderRadius: 20,
    backgroundColor: sq.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    boxShadow: '4px 4px 10px rgba(11,22,51,0.28)',
  },
  tabOn: { backgroundColor: TAB_LIME },
  tabLime: { backgroundColor: TAB_LIME, borderRadius: 20 },
  tabIcon: {
    backgroundColor: sq.navy,
    borderWidth: 2,
    borderColor: TAB_LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
