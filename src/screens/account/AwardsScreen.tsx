import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { awardCounts, milestones, playerBadges, type Award, type AwardKind, type BadgeId, type Milestone, type PlayerBadge } from '@/account/awards';
import { fill, shortDate } from '@/account/format';
import { tournamentTabs } from '@/account/lists';
import { dayKey, parseDay } from '@/account/report';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useT } from '@/i18n';
import { loadAwards, type AwardsData } from '@/services/accountPages';
import type { SessionUser } from '@/services/auth.model';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Certificates } from './Certificates';
import { AccountPage, Btn, Card, EmptyBlock, SectionHead, usePageLoad } from './kit';
import { IconWell, NavyNums, Row } from './pageParts';
import { sportLabel } from './SportsScreen';

type Icon = ComponentProps<typeof Ionicons>['name'];
const KIND_ICON: Record<AwardKind, Icon> = { trophy: 'trophy-outline', silver: 'medal-outline', bronze: 'medal-outline', mvp: 'star-outline' };
const BADGE_ICON: Record<BadgeId, Icon> = { onFire: 'flame-outline', captain: 'people-outline', halfCentury: 'ribbon-outline' };
const FEW = 3;

/** My Account › Achievements & Awards. Everything comes from tournament finishes and verified results. */
export function AwardsScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const load = usePageLoad(`awards:${user.id}`, () => loadAwards(user));
  return (
    <AccountPage title={dict.account.awards.title} load={load}>
      {load.data ? <Body d={load.data} /> : null}
    </AccountPage>
  );
}

function Body({ d }: { d: AwardsData }) {
  const { dict } = useT();
  const A = dict.account;
  const W = A.awards;
  const today = dayKey(new Date());
  const [open, setOpen] = useState<{ award: Award } | { badge: PlayerBadge } | null>(null);
  const [all, setAll] = useState(false);
  const n = awardCounts(d.awards);
  const fromTournaments = d.awards.filter((a) => a.kind !== 'mvp');
  const mvps = d.awards.filter((a) => a.kind === 'mvp');
  const month = (a: Award) => `${A.monthsShort[parseDay(a.date).getMonth()]} ${parseDay(a.date).getFullYear()}`;
  const certs = tournamentTabs(d.entries, today).certificates;

  return (
    <>
      <NavyNums
        items={[
          { value: n.trophies, label: n.trophies === 1 ? W.trophy : W.trophies },
          { value: n.medals, label: n.medals === 1 ? W.medal : W.medals },
          { value: n.mvp, label: n.mvp === 1 ? W.mvp : W.mvps },
        ]}
      />
      {d.awards.length === 0 ? (
        <EmptyBlock icon="trophy-outline" title={W.empty} sub={W.emptySub} action={A.tournaments.find} onAction={() => router.push('/(tabs)/tournaments')} />
      ) : (
        <>
          <SectionHead title={W.tournament} />
          <Card pad={!fromTournaments.length}>
            {fromTournaments.length ? (
              fromTournaments.map((a, i) => (
                <Row
                  key={a.id}
                  left={<IconWell icon={KIND_ICON[a.kind]} />}
                  title={W.kind[a.kind]}
                  sub={`${a.name} · ${month(a)}`}
                  onPress={() => setOpen({ award: a })}
                  last={i === fromTournaments.length - 1}
                />
              ))
            ) : (
              <AT size={14} color={ac.text2} lh={1.4}>
                {W.noTournament}
              </AT>
            )}
          </Card>
          <SectionHead
            title={W.mvpTitle}
            right={
              mvps.length > FEW ? (
                <Pressable onPress={() => setAll(!all)} accessibilityRole="button" style={st.link}>
                  <AT size={14} w={700}>
                    {all ? W.seeLess : fill(W.seeAll, { n: mvps.length })}
                  </AT>
                </Pressable>
              ) : undefined
            }
          />
          <Card pad={!mvps.length}>
            {mvps.length ? (
              (all ? mvps : mvps.slice(0, FEW)).map((a, i, list) => (
                <Row
                  key={a.id}
                  left={<IconWell icon={KIND_ICON.mvp} />}
                  title={W.kind.mvp}
                  sub={`${fill(W.vs, { name: a.name })} · ${shortDate(A, a.date, today)}`}
                  onPress={() => setOpen({ award: a })}
                  last={i === list.length - 1}
                />
              ))
            ) : (
              <AT size={14} color={ac.text2} lh={1.4}>
                {W.noMvp}
              </AT>
            )}
          </Card>
        </>
      )}

      <SectionHead title={W.badges} />
      <View style={st.badges}>
        {playerBadges(d.record, d.leads).map((b) => {
          const need = fill(W.badgeSub[b.id], { n: b.need });
          return (
            <Pressable
              key={b.id}
              onPress={() => setOpen({ badge: b })}
              accessibilityRole="button"
              accessibilityLabel={`${W.badge[b.id]}. ${need}. ${b.earned ? W.earned : W.notEarned}`}
              style={({ pressed }) => [st.badge, pressed && st.pressed]}
            >
              <IconWell icon={BADGE_ICON[b.id]} size={50} off={!b.earned} />
              <AT size={14} w={700} color={b.earned ? ac.navy : ac.text2} lh={1.2} style={st.center}>
                {W.badge[b.id]}
              </AT>
              <AT size={12} color={ac.text2} lh={1.25} style={st.center}>
                {need}
              </AT>
            </Pressable>
          );
        })}
      </View>

      <SectionHead title={W.milestones} />
      <Card pad style={st.miles}>
        {milestones(d.record).map((m) => (
          <Mile key={m.id} m={m} />
        ))}
      </Card>

      <Certificates entries={certs} />

      <Details open={open} today={today} onClose={() => setOpen(null)} />
    </>
  );
}

function Mile({ m }: { m: Milestone }) {
  const { dict } = useT();
  const W = dict.account.awards;
  const of = fill(W.of, { have: m.have, step: m.step });
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${W.milestone[m.id]}: ${of}`}
      aria-valuemin={0}
      aria-valuemax={m.step}
      aria-valuenow={Math.min(m.have, m.step)}
      style={st.mile}
    >
      <View style={st.mileTop}>
        <AT size={15} w={700}>
          {W.milestone[m.id]}
        </AT>
        <AT size={14} color={ac.text2}>
          {of}
        </AT>
      </View>
      <View style={st.track}>
        <View style={[st.fill, { width: `${Math.min(100, (m.have / m.step) * 100)}%` }]} />
      </View>
    </View>
  );
}

function Details({ open, today, onClose }: { open: { award: Award } | { badge: PlayerBadge } | null; today: string; onClose: () => void }) {
  const { dict } = useT();
  const A = dict.account;
  const W = A.awards;
  const [shown, setShown] = useState(open);
  if (open && open !== shown) setShown(open);
  const a = shown && 'award' in shown ? shown.award : null;
  const b = shown && 'badge' in shown ? shown.badge : null;
  const title = a ? W.kind[a.kind] : b ? W.badge[b.id] : '';
  const lines = a
    ? [a.kind === 'mvp' ? fill(W.vs, { name: a.name }) : a.name, `${sportLabel(a.sport)} · ${shortDate(A, a.date, today)}`]
    : b
      ? [fill(W.badgeSub[b.id], { n: b.need }), b.earned ? W.earned : b.need > 1 ? fill(W.badgeHave, { have: b.have, need: b.need }) : W.notEarned]
      : [];
  const go = a?.tournamentId
    ? { label: W.open.tournament, to: () => router.push({ pathname: '/tournament/[id]', params: { id: a.tournamentId! } }) }
    : a?.challengeId
      ? { label: W.open.challenge, to: () => router.push({ pathname: '/challenge/[id]', params: { id: a.challengeId! } }) }
      : null;
  return (
    <BottomSheet visible={!!open} onClose={onClose} hideClose accessibilityLabel={title} swipeToClose>
      <View style={st.detail}>
        <IconWell icon={a ? KIND_ICON[a.kind] : b ? BADGE_ICON[b.id] : 'star-outline'} size={64} off={b ? !b.earned : false} />
        <AT size={21} w={800} lh={1.3} accessibilityRole="header" style={st.center}>
          {title}
        </AT>
        {lines.map((l) => (
          <AT key={l} size={15} color={ac.text2} lh={1.35} style={st.center}>
            {l}
          </AT>
        ))}
        <View style={st.btns}>
          <Btn label={A.close} kind={go ? 'outline' : 'navy'} onPress={onClose} style={st.flex} />
          {go ? (
            <Btn
              label={go.label}
              onPress={() => {
                onClose();
                go.to();
              }}
              style={st.flex}
            />
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  badges: { flexDirection: 'row', gap: 9 },
  badge: { flex: 1, alignItems: 'center', gap: 5, backgroundColor: ac.white, borderWidth: 1, borderColor: ac.border, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 6, boxShadow: ac.card },
  miles: { gap: 16 },
  mile: { gap: 8 },
  mileTop: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 10, borderRadius: 5, backgroundColor: ac.tint, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: ac.navy },
  detail: { alignItems: 'center', gap: 8, paddingTop: 4 },
  btns: { flexDirection: 'row', gap: 10, marginTop: 14, alignSelf: 'stretch' },
});
