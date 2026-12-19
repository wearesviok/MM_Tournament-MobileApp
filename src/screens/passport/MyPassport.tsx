import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortDate } from '@/account/format';
import { counts, dayKey, reportFor, winRateText, type PlayerMatch } from '@/account/report';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { LevelBars, SKILL_LEVELS, skillLevel } from '@/components/ui/SkillLevel';
import { SportIcon } from '@/components/ui/SportIcon';
import { useTabBarSpace } from '@/components/ui/TabBar';
import { useT } from '@/i18n';
import { sportName } from '@/organise/config';
import { T } from '@/screens/onboarding/kit';
import { EmptyNote, ErrorNote, H, Loading, SectionLabel, sq } from '@/screens/squad/kit';
import type { SessionUser } from '@/services/auth.model';
import { loadAccount, type AccountLoad } from '@/services/account';
import { useSession } from '@/state/session';
import { useScrollTop } from '@/state/useScrollTop';

const RECENT = 3;

/**
 * MM Passport: who the player is on the ground, as one card to show (picture, name, MM-ID, verified or not and the
 * verified record), then their sports and last results. Settings, payments and the rest stay in My Account (/profile).
 */
export function MyPassport() {
  const { user } = useSession();
  const insets = useSafeAreaInsets();
  const dockSpace = useTabBarSpace();
  const [load, setLoad] = useState<AccountLoad | null>(null);
  const [failed, setFailed] = useState(false);
  const [pulling, setPulling] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollTop('passport', list);

  const fetch = useCallback(async () => {
    if (!user) return;
    try {
      setLoad(await loadAccount(user));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      fetch();
    }, [fetch]),
  );
  const pull = async () => {
    setPulling(true);
    await fetch();
    setPulling(false);
  };

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <ScrollView
        ref={list}
        contentContainerStyle={[st.body, { paddingTop: insets.top + 18, paddingBottom: dockSpace }]}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={pull} />}
      >
        <View>
          <H size={32} upper={false}>
            MM Passport
          </H>
          <T size={13.5} w={500} color={sq.muted}>
            Your verified sports record
          </T>
        </View>
        {user && load ? <Passport user={user} load={load} /> : failed ? <ErrorNote text="We couldn’t load your passport." onRetry={fetch} /> : <Loading />}
      </ScrollView>
    </View>
  );
}

function Passport({ user, load }: { user: SessionUser; load: AccountLoad }) {
  const { dict } = useT();
  const { record, verification } = load.data;
  const today = dayKey(new Date());
  const r = reportFor(record, today, today);
  const verified = verification.player.state === 'verified';
  const last = record.matches
    .filter(counts)
    .sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
    .slice(0, RECENT);
  const stats: [string, string | number][] = [
    ['Matches', r.played],
    ['Tournaments', r.tournaments],
    ['Awards', r.awards],
    ['Win rate', winRateText(r.winRate)],
  ];
  return (
    <>
      <View style={st.card}>
        <View style={st.cardTop}>
          <T size={12} w={800} color={sq.lime} em={0.08} upper>
            Sports Passport
          </T>
          <View style={[st.state, verified && st.stateOn]}>
            <Ionicons name={verified ? 'shield-checkmark' : 'time-outline'} size={14} color={verified ? sq.navy : sq.white} />
            <T size={12} w={800} color={verified ? sq.navy : sq.white}>
              {verified ? 'Verified' : 'Not verified'}
            </T>
          </View>
        </View>
        <View style={st.who}>
          <MyAvatar user={user} size={84} ring={{ width: 3, color: sq.lime }} />
          <View style={st.flex}>
            <H size={25} upper={false} color={sq.white}>
              {user.name}
            </H>
            <T size={14} w={700} color={sq.mutedOnNavy} selectable accessibilityLabel={`MM ID ${user.mmId}`}>
              {user.mmId}
            </T>
          </View>
        </View>
        <View style={st.stats}>
          {stats.map(([k, v]) => (
            <View key={k} style={st.stat} accessible accessibilityLabel={`${k}: ${v}`}>
              <H size={25} color={v && v !== '–' ? sq.lime : sq.white}>
                {String(v)}
              </H>
              <T size={12} w={600} color={sq.mutedOnNavy} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {k}
              </T>
            </View>
          ))}
        </View>
      </View>
      {verified ? null : (
        <Pressable onPress={() => router.push('/profile/details')} accessibilityRole="button" style={({ pressed }) => [st.row, pressed && st.pressed]}>
          <Ionicons name="shield-checkmark-outline" size={22} color={sq.navy} />
          <T size={15} w={700} color={sq.text} style={st.flex}>
            Get your passport verified
          </T>
          <Ionicons name="chevron-forward" size={18} color={sq.muted} />
        </Pressable>
      )}

      <View style={st.section}>
        <SectionLabel>My sports</SectionLabel>
        {user.sports.length ? (
          <View style={st.box}>
            {user.sports.map(({ sport, position }, i) => {
              const level = user.skills?.find((x) => x.sport === sport)?.level;
              const known = SKILL_LEVELS.some((x) => x.id === level) ? skillLevel(level as Parameters<typeof skillLevel>[0]) : null;
              return (
                <View key={sport} style={[st.line, i > 0 && st.divider]}>
                  <View style={st.sport}>
                    <SportIcon sport={sport} size={21} color="lime" />
                  </View>
                  <View style={st.flex}>
                    <T size={15} w={800} color={sq.text}>
                      {sportName(sport)}
                    </T>
                    {position || known ? (
                      <T size={13} w={500} color={sq.muted}>
                        {[position, known?.label].filter(Boolean).join(' · ')}
                      </T>
                    ) : null}
                  </View>
                  {known ? <LevelBars filled={known.bars} color={sq.navy} /> : null}
                </View>
              );
            })}
          </View>
        ) : (
          <EmptyNote title="No sports yet" action="Add your sports" onAction={() => router.push('/profile/sports')} />
        )}
      </View>

      <View style={st.section}>
        <SectionLabel>Last results</SectionLabel>
        {last.length ? (
          <View style={st.box}>
            {last.map((m, i) => (
              <Result key={m.id} m={m} when={shortDate(dict.account, m.date, today)} divider={i > 0} />
            ))}
          </View>
        ) : (
          <EmptyNote title="No verified matches yet" body="A match shows up here once its result is confirmed." />
        )}
      </View>
    </>
  );
}

const OUTCOME: Record<PlayerMatch['outcome'], string> = { won: 'Won', lost: 'Lost', drawn: 'Draw' };
function Result({ m, when, divider }: { m: PlayerMatch; when: string; divider: boolean }) {
  return (
    <View style={[st.line, divider && st.divider]} accessible>
      <View style={st.flex}>
        <T size={15} w={800} color={sq.text} lh={20}>
          {m.us ? `${m.us} vs ${m.opponent}` : `vs ${m.opponent}`}
        </T>
        <T size={13} w={500} color={sq.muted} lh={18}>
          {[when, sportName(m.sport), m.tournamentName, m.score].filter(Boolean).join(' · ')}
        </T>
      </View>
      <View style={[st.outcome, m.outcome === 'won' && st.won]}>
        <T size={12.5} w={800} color={sq.navy}>
          {OUTCOME[m.outcome]}
        </T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { paddingHorizontal: 18, gap: 18 },
  flex: { flex: 1, minWidth: 0 },
  card: { borderRadius: 24, padding: 20, gap: 18, backgroundColor: sq.navy, backgroundImage: 'linear-gradient(120deg, #0B1633 45%, #1B2C63 100%)' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  state: { height: 28, borderRadius: 14, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: sq.white12 },
  stateOn: { backgroundColor: sq.lime },
  who: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: 14, gap: 6 },
  stat: { flexGrow: 1, flexShrink: 1 },
  row: { minHeight: 54, borderRadius: 18, paddingHorizontal: 16, backgroundColor: sq.white, flexDirection: 'row', alignItems: 'center', gap: 12 },
  section: { gap: 10 },
  box: { borderRadius: 20, backgroundColor: sq.white, paddingHorizontal: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13 },
  divider: { borderTopWidth: 1, borderTopColor: sq.grey },
  sport: { width: 42, height: 42, borderRadius: 13, backgroundColor: sq.navy, alignItems: 'center', justifyContent: 'center' },
  outcome: { borderRadius: 12, paddingHorizontal: 11, paddingVertical: 5, backgroundColor: sq.grey },
  won: { backgroundColor: sq.lime },
  pressed: { opacity: 0.7 },
});
