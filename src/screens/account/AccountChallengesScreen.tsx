import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CHALLENGE_TABS, challengeResults, challengeTabs, toAnswer, type ChallengeTab } from '@/account/challenges';
import { fill, shortDate, whenText } from '@/account/format';
import { dayKey, parseDay, reportFor, type PlayerMatch } from '@/account/report';
import { useT } from '@/i18n';
import { loadChallenges } from '@/services/accountPages';
import { acceptTeamChallenge, canManageResult, declineTeamChallenge, formatOf, groundById, needsAction, type TeamChallengeRow } from '@/services/teamChallenges';
import type { MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, Pill, SectionHead, TabChips, usePageLoad, type PillKind } from './kit';
import { NavyNums, Row, ShowMore, useBusy, useParts } from './pageParts';
import { sportLabel } from './SportsScreen';

const openChallenge = (id: string) => router.push({ pathname: '/challenge/[id]', params: { id } });
const STATUS_PILL: Partial<Record<TeamChallengeRow['status'], PillKind>> = { accepted: 'approved', match_day: 'approved', live: 'approved', disputed: 'bad' };
/** Fitness challenges name their activity in the title already. */
const sportAnd = (c: TeamChallengeRow, rest: string) => (c.sport === 'fitness' ? rest : `${sportLabel(c.sport)} · ${rest}`);

/** My Account › My Challenges: the Challenge tab's own data and rules, grouped for the player. */
export function AccountChallengesScreen({ user }: { user: MockUser }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const toast = useToast();
  const load = usePageLoad(`challenges:${user.id}`, () => loadChallenges(user));
  const { busy, run } = useBusy();
  const [tab, setTab] = useState<ChallengeTab>('pending');
  const d = load.data;
  const today = dayKey(new Date());

  const answer = (c: TeamChallengeRow, yes: boolean) =>
    run(`${c.id}:${yes}`, async () => {
      try {
        const r = await (yes ? acceptTeamChallenge(c.id) : declineTeamChallenge(c.id));
        toast.show(r.ok ? (yes ? C.accepted : C.declined) : r.reason === 'not-allowed' ? C.notAllowed : C.changed);
      } catch {
        toast.show(A.couldNotSave);
      }
      await load.reload();
    });

  const t = d ? challengeTabs(d.rows, needsAction) : null;
  const results = d ? challengeResults(d.record) : [];
  const total = d ? reportFor(d.record, today, today).challenges : 0;
  const mine = d?.ranking?.around.find((r) => r.mine);
  const count = t ? { pending: t.answer.length + t.results.length, created: t.created.length, accepted: t.accepted.length, history: results.length + t.closed.length } : null;

  return (
    <AccountPage title={C.title} load={load}>
      {d && t && count ? (
        <>
          <NavyNums
            items={[
              { value: total, label: C.played },
              { value: results.filter((m) => m.outcome === 'won').length, label: C.won },
              ...(mine ? [{ value: `#${mine.rank}`, label: C.ranking }] : []),
            ]}
          />
          <TabChips tabs={CHALLENGE_TABS.map((k) => ({ key: k, label: C.tabs[k], count: count[k] }))} value={tab} onChange={setTab} />

          {tab === 'pending' ? (
            <>
              {t.answer.map((c) => (
                <AnswerCard key={c.id} c={c} busy={busy} onAnswer={(yes) => answer(c, yes)} />
              ))}
              {t.results.length ? (
                <>
                  <SectionHead title={C.resultsTitle} />
                  {t.results.map((c) => (
                    <EntryCard key={c.id} c={c} note={c.score && c.enteredBy === 'them' ? fill(C.confirmResult, { score: `${c.score.us}–${c.score.them}` }) : C.enterResult} action={C.open} />
                  ))}
                </>
              ) : null}
            </>
          ) : null}
          {tab === 'created' ? t.created.map((c) => <EntryCard key={c.id} c={c} note={C.note[c.status as 'pending' | 'expired' | 'declined']} action={C.view} />) : null}
          {tab === 'accepted'
            ? t.accepted.map((c) => (
                <EntryCard key={c.id} c={c} note={C.note[c.status as keyof typeof C.note] ?? (c.place || groundById(c.groundId).name)} action={C.view} />
              ))
            : null}
          {tab === 'history' ? <History results={results} closed={t.closed} today={today} /> : null}
          {count[tab] === 0 ? <EmptyBlock icon="flash-outline" title={C.empty[tab]} sub={C.emptySub} /> : null}

          <Btn label={C.new} icon="add" kind="lime" onPress={() => router.push('/challenge/new')} />

          {d.ranking ? (
            <>
              <SectionHead title={C.rankingTitle} sub={fill(C.rankingArea, { sport: sportLabel(d.ranking.sport) })} />
              <Card style={st.clip}>
                {d.ranking.around.map((r, i, list) => (
                  <Row
                    key={r.id}
                    mark={r.mine}
                    left={
                      <AT size={22} w={800} condensed style={st.rank} maxFontSizeMultiplier={1.3}>
                        {r.rank}
                      </AT>
                    }
                    title={r.name}
                    sub={r.w === 1 ? C.win : fill(C.wins, { n: r.w })}
                    a11y={`#${r.rank}. ${r.name}${r.mine ? `, ${C.you}` : ''}. ${fill(C.wins, { n: r.w })}`}
                    right={r.mine ? <Pill kind="lime" label={C.you} /> : null}
                    last={i === list.length - 1}
                  />
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
    </AccountPage>
  );
}

/** A challenge to answer. Only a captain or admin of the team gets the buttons; others read why. */
function AnswerCard({ c, busy, onAnswer }: { c: TeamChallengeRow; busy: string | null; onAnswer: (yes: boolean) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const place = c.place || groundById(c.groundId).name;
  return (
    <Card pad style={st.answer}>
      <View style={st.top}>
        <View style={st.crest}>
          <AT size={14} w={800} color={ac.lime} maxFontSizeMultiplier={1.2}>
            {c.opponent.initials}
          </AT>
        </View>
        <View style={st.flex}>
          <AT size={16} w={800} lh={1.25}>
            {c.sport === 'fitness' && c.title ? c.title : fill(C.challengedYou, { name: c.opponent.name })}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {c.sport === 'fitness' ? place : sportAnd(c, formatOf(c))}
          </AT>
        </View>
      </View>
      <AT size={14} w={600} lh={1.4}>
        {c.sport === 'fitness' ? whenText(A, c) : `${whenText(A, c)} · ${place}`}
      </AT>
      {c.message ? (
        <AT size={14} color={ac.text2} lh={1.4}>
          {`“${c.message}”`}
        </AT>
      ) : null}
      {toAnswer(c) && canManageResult(c) ? (
        <View style={st.btns}>
          <Btn label={C.accept} a11y={`${C.accept}, ${c.opponent.name}`} onPress={() => onAnswer(true)} busy={busy === `${c.id}:true`} disabled={!!busy} style={st.flex} />
          <Btn label={C.decline} a11y={`${C.decline}, ${c.opponent.name}`} kind="outline" onPress={() => onAnswer(false)} busy={busy === `${c.id}:false`} disabled={!!busy} style={st.flex} />
        </View>
      ) : (
        <AT size={13} color={ac.text2}>
          {C.notAllowed}
        </AT>
      )}
    </Card>
  );
}

function EntryCard({ c, note, action }: { c: TeamChallengeRow; note: string; action: string }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const title = c.title ?? fill(A.awards.vs, { name: c.opponent.name });
  return (
    <Card pad>
      <View style={st.entryTop}>
        <View style={st.flex}>
          <AT size={16} w={800} lh={1.25}>
            {title}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {sportAnd(c, whenText(A, c))}
          </AT>
        </View>
        <Pill kind={STATUS_PILL[c.status] ?? 'muted'} label={C.status[c.status]} />
      </View>
      <View style={st.entryFoot}>
        <AT size={13} w={600} lh={1.3} style={st.flex}>
          {note}
        </AT>
        <Btn label={action} a11y={`${action.replace('›', '').trim()}, ${title}`} kind="tint" small onPress={() => openChallenge(c.id)} />
      </View>
    </Card>
  );
}

function History({ results, closed, today }: { results: PlayerMatch[]; closed: TeamChallengeRow[]; today: string }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const M = A.matches;
  const { shown, more } = useParts(results);
  return (
    <>
      {results.length ? (
        <Card>
          {shown.map((m, i) => {
            const word = m.outcome === 'won' ? M.won : m.outcome === 'drawn' ? M.drew : M.lost;
            const day = parseDay(m.date);
            return (
              <Row
                key={m.id}
                left={
                  <View style={st.date} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    <AT size={20} w={800} condensed color={ac.lime} lh={1.05} maxFontSizeMultiplier={1.2}>
                      {day.getDate()}
                    </AT>
                    <AT size={12} w={700} color={ac.white} lh={1.1} maxFontSizeMultiplier={1.1}>
                      {A.monthsShort[day.getMonth()]}
                    </AT>
                  </View>
                }
                title={fill(A.awards.vs, { name: m.opponent })}
                sub={[sportLabel(m.sport), m.score].filter(Boolean).join(' · ')}
                a11y={`${shortDate(A, m.date, today)}. ${word} ${fill(A.awards.vs, { name: m.opponent })}, ${m.score ?? ''}. ${sportLabel(m.sport)}`}
                right={<Pill kind={m.outcome === 'won' ? 'lime' : 'muted'} label={word} />}
                onPress={m.challengeId ? () => openChallenge(m.challengeId!) : undefined}
                last={i === shown.length - 1}
              />
            );
          })}
        </Card>
      ) : null}
      <ShowMore more={more} />
      {closed.length ? (
        <>
          <SectionHead title={C.closedTitle} />
          <Card>
            {closed.map((c, i) => (
              <Row
                key={c.id}
                title={c.title ?? fill(A.awards.vs, { name: c.opponent.name })}
                sub={sportAnd(c, shortDate(A, c.date, today))}
                a11y={`${c.title ?? fill(A.awards.vs, { name: c.opponent.name })}. ${C.status[c.status]}. ${shortDate(A, c.date, today)}`}
                right={<Pill kind="muted" label={C.status[c.status]} />}
                onPress={() => openChallenge(c.id)}
                last={i === closed.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  btns: { flexDirection: 'row', gap: 10 },
  answer: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  crest: { width: 46, height: 46, borderRadius: 23, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  entryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  entryFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: ac.border },
  rank: { minWidth: 30 },
  clip: { overflow: 'hidden' },
  date: { width: 46, height: 50, borderRadius: 13, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
