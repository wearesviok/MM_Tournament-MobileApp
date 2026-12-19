import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { challengeResults, challengeSections } from '@/account/challenges';
import { clock, fill, pageSummary, shortDate, startsText, whenText } from '@/account/format';
import { initials } from '@/account/lists';
import { dayKey, type PlayerMatch } from '@/account/report';
import { useT } from '@/i18n';
import { loadChallenges } from '@/services/accountPages';
import { acceptTeamChallenge, canManageResult, declineTeamChallenge, groundById, type TeamChallengeRow } from '@/services/teamChallenges';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, Pill, SectionHead, usePageLoad } from './kit';
import { ActionCard, Crest, NextCard, Row, ShowMore, StepsCard, Toggle, useBusy, useParts } from './pageParts';
import { sportLabel } from './SportsScreen';

const PLAYED_SHOWN = 2;
const WAITING_SHOWN = 2;
const openChallenge = (id: string) => router.push({ pathname: '/challenge/[id]', params: { id } });
const newChallenge = () => router.push('/challenge/new');
const join = (...xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(' · ');
const isFitness = (c: TeamChallengeRow) => c.category === 'fitness' || c.sport === 'fitness';
/** Fitness challenges name their activity in the title already. */
const sportOf = (c: TeamChallengeRow) => (isFitness(c) ? null : sportLabel(c.sport));
const placeOf = (c: TeamChallengeRow) => c.place || groundById(c.groundId)?.name;

/** My Account › My Challenges: one page in the order the player needs it, like My Tournaments (board "AccountChalClear"). */
export function AccountChallengesScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const toast = useToast();
  const load = usePageLoad(`challenges:${user.id}`, () => loadChallenges(user));
  const { busy, run } = useBusy();
  const [showClosed, setShowClosed] = useState(false);
  const [allWaiting, setAllWaiting] = useState(false);
  const d = load.data;
  const today = dayKey(new Date());
  const titleOf = (c: TeamChallengeRow) => c.title ?? fill(A.awards.vs, { name: c.opponent.name });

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

  const s = d ? challengeSections(d.rows, canManageResult) : null;
  const results = d ? challengeResults(d.record) : [];
  // The big card is for the next match; a fitness challenge takes it only when no match is booked.
  const next = s ? (s.coming.find((c) => !isFitness(c)) ?? s.coming[0]) : undefined;
  const later = s ? s.coming.filter((c) => c !== next) : [];
  const teamOf = (c: TeamChallengeRow) => (c.category === 'team' ? d?.record.upcoming.find((m) => m.challengeId === c.id)?.us : null);
  const startsOf = (c: TeamChallengeRow) => c.progress ?? (c.status === 'live' ? A.starts.now : startsText(A, c.date, today));
  const open = s ? s.coming.length + s.answer.length + s.results.length + s.waiting.length : 0;
  const summary = s ? pageSummary(A, { coming: s.coming.length, action: s.answer.length + s.results.length, waiting: s.waiting.length, played: results.length }) : '';

  return (
    <AccountPage title={C.title} load={load} right={<Btn label={C.newShort} a11y={C.new} icon="add" iconColor={ac.lime} small onPress={newChallenge} />}>
      {d && s ? (
        <>
          {summary ? (
            <AT size={15} w={500} color={ac.text2} lh={1.3}>
              {summary}
            </AT>
          ) : null}
          {open === 0 ? <EmptyBlock icon="flash-outline" title={C.empty} sub={C.emptySub} action={C.new} onAction={newChallenge} /> : null}

          {next ? (
            <>
              <SectionHead title={isFitness(next) ? C.coming : C.next} />
              <NextCard
                date={next.date}
                title={titleOf(next)}
                lines={[join(sportOf(next), teamOf(next)), join(placeOf(next), !isFitness(next) && clock(next.time))]}
                state={next.status === 'live' ? C.going : C.matchOn}
                starts={startsOf(next)}
                action={isFitness(next) ? C.details : C.matchDetails}
                onPress={() => openChallenge(next.id)}
              />
            </>
          ) : null}
          {later.length ? (
            <Card>
              {later.map((c, i) => (
                <Row
                  key={c.id}
                  left={<Crest text={c.opponent.initials} />}
                  title={titleOf(c)}
                  sub={join(sportOf(c), isFitness(c) ? startsOf(c) : whenText(A, c))}
                  onPress={() => openChallenge(c.id)}
                  last={i === later.length - 1}
                />
              ))}
            </Card>
          ) : null}

          {s.answer.length + s.results.length ? <SectionHead title={C.action} /> : null}
          {s.answer.map((c) => (
            <ActionCard
              key={c.id}
              left={<Crest text={c.opponent.initials} />}
              title={isFitness(c) && c.title ? c.title : fill(C.challengedYou, { name: c.opponent.name })}
              sub={join(sportOf(c), whenText(A, c), placeOf(c))}
              todo={C.answerNow}
              more={c.message ? `“${c.message}”` : undefined}
            >
              <View style={st.btns}>
                <Btn label={C.accept} a11y={`${C.accept}, ${c.opponent.name}`} onPress={() => answer(c, true)} busy={busy === `${c.id}:true`} disabled={!!busy} style={st.flex} />
                <Btn label={C.decline} a11y={`${C.decline}, ${c.opponent.name}`} kind="outline" onPress={() => answer(c, false)} busy={busy === `${c.id}:false`} disabled={!!busy} style={st.flex} />
              </View>
            </ActionCard>
          ))}
          {s.results.map((c) => {
            const theirs = c.score && c.enteredBy === 'them' ? c.score : null;
            const label = theirs ? C.checkResult : C.enterResult;
            return (
              <ActionCard
                key={c.id}
                left={<Crest text={c.opponent.initials} />}
                title={titleOf(c)}
                sub={join(sportOf(c), shortDate(A, c.date, today))}
                todo={theirs ? fill(C.confirmResult, { us: theirs.us, them: theirs.them }) : C.enterTodo}
                more={theirs ? C.confirmNote : C.enterNote}
              >
                <Btn label={label} a11y={`${label}, ${titleOf(c)}`} onPress={() => openChallenge(c.id)} />
              </ActionCard>
            );
          })}

          {s.waiting.length ? <SectionHead title={s.waiting.every((c) => c.status === 'pending' && c.direction === 'sent') ? C.waiting : C.waitingOther} /> : null}
          {(allWaiting ? s.waiting : s.waiting.slice(0, WAITING_SHOWN)).map((c) => {
            const P = C.steps;
            const who = c.direction === 'sent' ? 'reply' : 'captain';
            const steps: [string, string, string] = c.status === 'pending' ? [P.sent, P[who], P.on] : [P.played, P.check, P.counted];
            return (
              <StepsCard
                key={c.id}
                left={<Crest text={c.opponent.initials} />}
                title={titleOf(c)}
                sub={join(sportOf(c), whenText(A, c))}
                steps={steps}
                a11y={fill(C.stepsA11y, { step: steps[1] })}
                note={c.status === 'pending' ? C.waitNote[who] : C.waitNote[c.status as 'result_pending' | 'awaiting_confirm' | 'disputed']}
                onPress={() => openChallenge(c.id)}
              />
            );
          })}

          {s.waiting.length > WAITING_SHOWN ? (
            <Toggle label={allWaiting ? C.showLess : fill(C.seeAllWaiting, { n: s.waiting.length })} open={allWaiting} onPress={() => setAllWaiting(!allWaiting)} quiet />
          ) : null}

          {results.length ? <Played results={results} today={today} /> : null}

          {d.ranking ? (
            <>
              <SectionHead title={C.rankingTitle} right={<Side text={fill(C.rankingArea, { sport: sportLabel(d.ranking.sport) })} />} />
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

          {s.closed.length ? (
            <>
              <Toggle label={s.closed.length === 1 ? C.closedOne : fill(C.closed, { n: s.closed.length })} open={showClosed} onPress={() => setShowClosed(!showClosed)} quiet />
              {showClosed ? (
                <Card>
                  {s.closed.map((c, i) => (
                    <Row
                      key={c.id}
                      title={titleOf(c)}
                      sub={join(sportOf(c), shortDate(A, c.date, today))}
                      a11y={`${titleOf(c)}. ${C.status[c.status]}. ${shortDate(A, c.date, today)}`}
                      right={<Pill kind="muted" label={C.status[c.status]} />}
                      onPress={() => openChallenge(c.id)}
                      last={i === s.closed.length - 1}
                    />
                  ))}
                </Card>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </AccountPage>
  );
}

/** Finished matches: the last two, or all of them. */
function Played({ results, today }: { results: PlayerMatch[]; today: string }) {
  const { dict } = useT();
  const A = dict.account;
  const C = A.challenges;
  const M = A.matches;
  const [all, setAll] = useState(false);
  const parts = useParts(results);
  const shown = all ? parts.shown : results.slice(0, PLAYED_SHOWN);
  const toggles = results.length > PLAYED_SHOWN;
  return (
    <>
      <SectionHead title={C.played} right={<Side text={fill(C.wonOf, { won: results.filter((m) => m.outcome === 'won').length, n: results.length })} />} />
      <Card>
        {shown.map((m, i) => {
          const word = m.outcome === 'won' ? M.won : m.outcome === 'drawn' ? M.drew : M.lost;
          const title = fill(A.awards.vs, { name: m.opponent });
          const sub = join(sportLabel(m.sport), shortDate(A, m.date, today), m.score);
          return (
            <Row
              key={m.id}
              left={<Crest text={initials(m.opponent)} />}
              title={title}
              sub={sub}
              a11y={`${word} ${title}. ${sub}`}
              right={<Pill kind={m.outcome === 'won' ? 'lime' : 'muted'} label={word} />}
              onPress={m.challengeId ? () => openChallenge(m.challengeId!) : undefined}
              last={i === shown.length - 1 && !toggles}
            />
          );
        })}
        {toggles ? <Toggle label={all ? C.showLess : fill(C.seeAll, { n: results.length })} open={all} onPress={() => setAll(!all)} /> : null}
      </Card>
      {all ? <ShowMore more={parts.more} /> : null}
    </>
  );
}

const Side = ({ text }: { text: string }) => (
  <AT size={13} w={500} color={ac.text2}>
    {text}
  </AT>
);

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  btns: { flexDirection: 'row', gap: 10 },
  rank: { minWidth: 30 },
  clip: { overflow: 'hidden' },
});
