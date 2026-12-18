import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Skeleton } from '@/components/ui/Skeleton';
import { SKILL_LEVELS } from '@/components/ui/SkillLevel';
import { PLAYER_CHALLENGE_SPORTS } from '@/config/challengeFormats';
import { interestSport } from '@/config/challengeSports';
import { citiesOf, positionsFor, type SquadSkill } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { useSquadSession } from '@/screens/squad/kit';
import type { Opponent } from '@/services/challengeBrowse';
import { invitesOf } from '@/services/challengeInbox';
import { findPlayers, recentOpponents, type ChallengePlayer } from '@/services/challengePlayers';
import { useSession } from '@/state/session';
import { ch } from '@/theme';
import { useMyRows } from './ManageTabs';
import { PlayerChallengeSheet, type Target } from './PlayerChallengeSheet';
import { sportName } from './parts';
import { Btn, Chevron, ChipRow, Choice, Empty, IconDot, Level, Muted, Page, Person, Pick, Pill, Row, Rows, Search, Section } from './ui';

export const LAST: Record<Opponent['last'], { label: string; color: string }> = { won: { label: 'Won', color: ch.greenText }, lost: { label: 'Lost', color: ch.red }, draw: { label: 'Draw', color: ch.muted } };
const CITIES = citiesOf('Kerala', 'Ernakulam');

/** /challenge/players: find a player (name, MM ID, sport, place, level, position) and challenge them. */
export function PlayersScreen() {
  const params = useLocalSearchParams<{ sport?: string }>();
  const { user } = useSession();
  useSquadSession();
  const mine = useMyRows();
  const [sport, setSport] = useState<string>(params.sport && PLAYER_CHALLENGE_SPORTS.includes(params.sport) ? params.sport : (interestSport(user?.skills?.map((k) => k.sport) ?? []) ?? PLAYER_CHALLENGE_SPORTS[0]!));
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState<string | undefined>();
  const [skill, setSkill] = useState<SquadSkill | undefined>();
  const [position, setPosition] = useState<string | undefined>();
  const [again, setAgain] = useState<Opponent[]>([]);
  const [target, setTarget] = useState<Target | null>(null);
  const [res, setRes] = useState<{ key: string; items: ChallengePlayer[]; next: number | null; total: number; failed?: boolean } | null>(null);
  const [more, setMore] = useState(false);
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  useFocusEffect(
    useCallback(() => {
      recentOpponents().then((l) => setAgain(l.slice(0, 8)));
    }, []),
  );
  const key = JSON.stringify([sport, q, city, skill, position, n]);
  const query = useCallback((page: number) => ({ sport, q: q || undefined, skill, position, page, pageSize: 10, ...(city ? { state: 'Kerala', district: 'Ernakulam', city } : null) }), [sport, q, city, skill, position]);
  useEffect(() => {
    let alive = true;
    findPlayers(query(1), user?.id)
      .then((r) => alive && setRes({ key, ...r }))
      .catch(() => alive && setRes({ key, items: [], next: null, total: 0, failed: true }));
    return () => {
      alive = false;
    };
  }, [query, key, user?.id]);
  const now = res?.key === key ? res : null;
  const loadMore = async () => {
    if (!now?.next) return;
    setMore(true);
    const r = await findPlayers(query(now.next), user?.id).catch(() => null);
    setMore(false);
    if (r) setRes((x) => (x?.key === key ? { ...x, items: [...x.items, ...r.items], next: r.next } : x));
  };
  const waiting = mine.rows ? invitesOf(mine.rows, [], mine.meId, () => '').filter((i) => i.category === 'player' && i.state === 'pending').length : 0;
  const searching = !!(q || city || skill || position);

  return (
    <Page title="Player challenge" sub="Challenge one player">
      <View style={st.top}>
        <Search value={text} onChange={setText} placeholder="Player name or MM ID" />
        <ChipRow>
          {PLAYER_CHALLENGE_SPORTS.map((x) => (
            <Choice key={x} label={sportName(x)} on={x === sport} onPress={() => (setSport(x), setPosition(undefined))} />
          ))}
        </ChipRow>
        <ChipRow>
          <Pick any="Any place" title="Location" value={city} onChange={setCity} options={CITIES.map((v) => ({ v, label: v }))} />
          <Pick any="Any level" title="Skill level" value={skill} onChange={setSkill} options={SKILL_LEVELS.map((l) => ({ v: l.id, label: l.label }))} />
          <Pick any="Any position" title="Position" value={position} onChange={setPosition} options={positionsFor(sport).map((v) => ({ v, label: v }))} />
        </ChipRow>
      </View>
      {!searching && (
        <Rows>
          <Row left={<IconDot icon="mail-outline" />} title="Player invitations" sub="Received and sent" right={<View style={st.right}>{waiting > 0 && <Pill label={String(waiting)} tone="lime" />}<Chevron /></View>} onPress={() => router.push({ pathname: '/challenge/mine', params: { tab: 'invitations' } })} a11y={`Player invitations, ${waiting} waiting`} />
        </Rows>
      )}
      {!searching && again.length > 0 && (
        <Section title="Recently played">
          <AgainRow list={again} onPick={(o) => setTarget({ id: o.id, name: o.name, initials: o.initials, sport: o.sport, detail: `${sportName(o.sport)} · ${o.won} won · ${o.lost} lost` })} />
        </Section>
      )}
      <Section title={searching ? 'Players' : 'Suggested players'} right={<Muted>{now ? `${now.total} in ${sportName(sport)}` : ''}</Muted>}>
        {!now ? (
          <View style={st.gap}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} width="100%" height={76} r={16} />
            ))}
          </View>
        ) : now.failed ? (
          <Empty icon="cloud-offline-outline" title="Could not load players" text="Check your connection and try again." action="Try again" onAction={() => setN((x) => x + 1)} />
        ) : !now.items.length ? (
          <Empty icon="search-outline" title="No players match" text="Try another name, place or level." />
        ) : (
          <Rows>
            {now.items.map((p) => {
              const detail = [sportName(sport), p.position].filter(Boolean).join(' · ');
              return (
                <Row
                  key={p.id}
                  left={
                    <Pressable onPress={() => router.push({ pathname: '/squad/player/[id]', params: { id: p.id } })} accessibilityRole="button" accessibilityLabel={`Open ${p.name}'s profile`}>
                      <Person id={p.id} name={p.name} initials={p.initials} size={48} />
                    </Pressable>
                  }
                  title={p.name}
                  verified={p.verified}
                  sub={detail}
                  sub2={
                    <View style={st.meta}>
                      {p.skill && <Level level={p.skill} />}
                      <T size={13} w={500} color={ch.muted} numberOfLines={1} style={st.shrink}>
                        {p.city}
                      </T>
                    </View>
                  }
                  right={<Btn small kind="navy" label="Challenge" a11y={`Challenge ${p.name}`} onPress={() => setTarget({ ...p, sport, detail: [detail, p.city].filter(Boolean).join(' · ') })} />}
                />
              );
            })}
          </Rows>
        )}
        {!!now?.next && <Btn small kind="grey" label="Show more players" busy={more} onPress={loadMore} />}
      </Section>
      <PlayerChallengeSheet
        target={target}
        onClose={() => setTarget(null)}
        onSent={(row) => {
          setTarget(null);
          router.push({ pathname: '/challenge/[id]', params: { id: row.id } });
        }}
      />
    </Page>
  );
}

/** "Challenge again" circles with the last result. */
export function AgainRow({ list, onPick, end }: { list: Opponent[]; onPick: (o: Opponent) => void; end?: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.bleed} contentContainerStyle={st.again}>
      {list.map((o) => (
        <Pressable key={`${o.category}:${o.id}`} onPress={() => onPick(o)} accessibilityRole="button" accessibilityLabel={`Challenge ${o.name} again, last result ${LAST[o.last].label}`} style={({ pressed }) => [st.opp, pressed && st.pressed]}>
          <Person id={o.id} name={o.name} initials={o.initials} size={46} />
          <T size={12} w={700} color={ch.text} numberOfLines={1} align="center" style={st.oppName}>
            {o.short}
          </T>
          <T size={11} w={800} color={LAST[o.last].color}>
            {LAST[o.last].label}
          </T>
        </Pressable>
      ))}
      {end}
    </ScrollView>
  );
}
const st = StyleSheet.create({
  top: { gap: 10 },
  gap: { gap: 10 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  shrink: { flexShrink: 1 },
  bleed: { marginHorizontal: -18 },
  again: { paddingHorizontal: 18, gap: 6, paddingVertical: 2 },
  opp: { width: 68, alignItems: 'center', gap: 4 },
  oppName: { maxWidth: '100%' },
  pressed: { opacity: 0.7 },
});
