import { StyleSheet, View } from 'react-native';
import { fill, shortDate } from '@/account/format';
import { dayKey } from '@/account/report';
import { UserBadge } from '@/components/ui/UserBadge';
import { useT } from '@/i18n';
import { loadPublicProfile } from '@/services/accountPages';
import type { PlayerProfile } from '@/squad/types';
import type { SessionUser } from '@/services/auth.model';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Card, EmptyBlock, Pill, SectionHead, usePageLoad } from './kit';
import { IconWell, NavyCard, Row } from './pageParts';
import { SportGlyph, sportLabel } from './SportsScreen';

/** Social › See my profile as others do. The server builds it as a stranger would get it, so nothing private can slip in. */
export function PublicProfileScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const P = dict.account.publicProfile;
  const load = usePageLoad(`public:${user.id}`, () => loadPublicProfile(user));
  return (
    <AccountPage title={P.title} load={load}>
      {load.data ? (
        load.data.profile ? (
          <Body p={load.data.profile} />
        ) : (
          <EmptyBlock icon="eye-off-outline" title={P.nothingTitle} sub={P.nothingSub} />
        )
      ) : null}
    </AccountPage>
  );
}

function Body({ p }: { p: PlayerProfile }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.publicProfile;
  const today = dayKey(new Date());
  const played = p.sports.some((s) => s.matches > 0);
  return (
    <>
      <AT size={14} color={ac.text2} lh={1.4}>
        {P.note}
      </AT>
      <NavyCard style={st.top}>
        <UserBadge user={p} size={76} ring={{ width: 3, color: ac.lime }} />
        <AT size={21} w={800} color={ac.white} style={st.center}>
          {p.name}
        </AT>
        <AT size={14} color={ac.onNavyMuted}>
          {p.location.city}
        </AT>
      </NavyCard>
      {!p.detailsVisible ? (
        <EmptyBlock icon="lock-closed-outline" title={P.hiddenTitle} sub={P.hiddenSub} />
      ) : (
        <>
          {p.sports.length ? (
            <>
              <SectionHead title={P.sports} />
              <Card>
                {p.sports.map((s, i) => (
                  <Row
                    key={s.sport}
                    left={
                      <View style={st.glyph}>
                        <SportGlyph id={s.sport} />
                      </View>
                    }
                    title={sportLabel(s.sport)}
                    sub={s.matches ? fill(P.record, { played: s.matches, won: s.wins }) : undefined}
                    last={i === p.sports.length - 1}
                  />
                ))}
              </Card>
            </>
          ) : null}
          {p.squads.length ? (
            <>
              <SectionHead title={P.teams} />
              <Card>
                {p.squads.map((s, i) => (
                  <Row key={s.id} left={<IconWell icon="people-outline" />} title={s.name} sub={sportLabel(s.sport)} last={i === p.squads.length - 1} />
                ))}
              </Card>
            </>
          ) : null}
          <SectionHead title={P.results} />
          <Card pad={!p.history.length}>
            {p.history.length ? (
              p.history.slice(0, 5).map((m, i, list) => {
                const word = m.outcome === 'won' ? A.matches.won : m.outcome === 'draw' ? A.matches.drew : A.matches.lost;
                const vs = fill(A.awards.vs, { name: m.opponent });
                const line = [sportLabel(m.sport), shortDate(A, dayKey(new Date(m.playedAt)), today), m.score].filter(Boolean).join(' · ');
                return <Row key={m.id} title={vs} sub={line} a11y={`${word} ${vs}. ${line}`} right={<Pill kind={m.outcome === 'won' ? 'lime' : 'muted'} label={word} />} last={i === list.length - 1} />;
              })
            ) : (
              <AT size={14} color={ac.text2} lh={1.4}>
                {played ? P.noStats : P.noResults}
              </AT>
            )}
          </Card>
        </>
      )}
    </>
  );
}

const st = StyleSheet.create({
  top: { alignItems: 'center', gap: 6 },
  center: { textAlign: 'center' },
  glyph: { width: 42, height: 42, borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
