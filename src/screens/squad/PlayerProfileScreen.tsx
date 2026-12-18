import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { TIER_STYLE, AVAILABILITY, AVAILABILITY_LABEL, positionsFor, ROLE_LABEL, SKILL_LABEL, SKILL_LEVELS, SQUAD_LIMITS, SQUAD_SPORTS, sportLabel, type Availability, type SquadSkill } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { PlayerChallengeSheet, type Target } from '@/screens/challenges/PlayerChallengeSheet';
import { isVerifiedPlayer } from '@/services/challengePlayers';
import { squadErrorText, squads } from '@/services/squads';
import type { MessagePermission, PlayerProfile, PlayerSportStats, ProfileVisibility } from '@/squad/types';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { UserBadge } from '@/components/ui/UserBadge';
import { sportTiers } from '@/squad/tiers';
import { friendLabel, usePlayerActions } from './actions';
import { SportBadge } from './SquadCard';
import { Btn, Label, Card, EmptyNote, ErrorNote, Loading, locationLine, OptionSheet, Pill, SectionLabel, sq, SquadHeader, Stat, timeAgo, Toggle, useSquadSession } from './kit';

const AVAIL_TONE = { available: 'green', open_to_invitations: 'lime', not_available: 'grey' } as const;

/** A player's profile: per-sport stats (never mixed), match history, achievements, squads, availability. Privacy respected by the API. */
export function PlayerProfileScreen({ id: rawId }: { id: string }) {
  const dockSpace = useTabBarSpace();
  const toast = useToast();
  const { me } = useSquadSession();
  const id = rawId === 'me' ? (me?.id ?? '') : rawId;
  const [p, setP] = useState<PlayerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sportSheet, setSportSheet] = useState<{ edit?: PlayerSportStats } | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [sheet, setSheet] = useState<'availability' | 'profile' | 'messages' | null>(null);

  const load = useCallback(async () => {
    if (!id) return setError('Sign in to see your profile.');
    setError(null);
    try {
      setP(await squads.getPlayer(id));
    } catch (e) {
      setError(squadErrorText(e));
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const actions = usePlayerActions(() => void load());

  const save = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.show(ok);
      await load();
    } catch (e) {
      toast.show(squadErrorText(e));
    }
  };

  if (!p)
    return (
      <View style={styles.root}>
        <SquadHeader title="Player" />
        <View style={styles.body}>{error ? <ErrorNote text={error} onRetry={id ? load : undefined} /> : <Loading />}</View>
      </View>
    );

  const self = p.isSelf;
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView style={styles.scroll} contentContainerStyle={{ paddingBottom: dockSpace }}>
        <SquadHeader kicker={self ? 'Your profile' : 'Player'} title={p.name}>
          <View style={styles.hero}>
            {self ? (
              <Pressable onPress={() => router.push('/squad/badge')} accessibilityRole="button" accessibilityLabel="Your badge: change how you show on squad cards">
                <UserBadge user={p} size={84} ring={{ width: 4, color: sq.lime }} />
              </Pressable>
            ) : (
              <UserBadge user={p} size={84} ring={{ width: 4, color: sq.lime }} />
            )}
            <View style={styles.flex}>
              <T size={13} w={600} color={sq.mutedOnNavy}>
                {locationLine(p.location)} · {timeAgo(p.lastActiveAt)}
              </T>
              <View style={styles.pills}>
                <Pill label={AVAILABILITY_LABEL[p.availability]} tone={AVAIL_TONE[p.availability]} />
              </View>
            </View>
          </View>
        </SquadHeader>
        <View style={styles.body}>
          {!self ? (
            <>
            <View style={styles.row}>
              <Btn
                small
                flex
                kind={p.friend === 'incoming' ? 'primary' : 'outline'}
                icon={p.friend === 'incoming' ? 'checkmark' : 'person-add-outline'}
                label={friendLabel(p.friend)}
                accessibilityLabel={p.friend === 'incoming' ? `Accept request from ${p.name}` : undefined}
                onPress={() => actions.friend(p)}
                disabled={p.friend === 'friends'}
                busy={actions.busy === `f:${p.id}`}
              />
              <Btn small flex kind="outline" icon="chatbubble-outline" label="Message" onPress={() => actions.message(p)} disabled={!p.canMessage} busy={actions.busy === `m:${p.id}`} />
              <Btn small flex kind="navy" icon="add-circle-outline" label="Invite" onPress={() => actions.invite(p)} disabled={!p.canInvite} />
            </View>
            {p.canInvite && <Btn icon="flash-outline" label={`Challenge ${p.name.split(/\s+/)[0]}`} onPress={() => setTarget({ id: p.id, name: p.name, initials: p.initials, verified: isVerifiedPlayer(p.id), sport: p.sports[0]?.sport, detail: locationLine(p.location) })} />}
            </>
          ) : (
            <Card style={styles.gap}>
              <SectionLabel>Availability & privacy</SectionLabel>
              <Row label="Availability" value={AVAILABILITY_LABEL[p.availability]} onPress={() => setSheet('availability')} hint="Only you can set this." />
              <Row label="Who sees my profile" value={PROFILE_LABEL[p.privacy!.profile]} onPress={() => setSheet('profile')} />
              <Row label="Who can message me" value={MSG_LABEL[p.privacy!.messages]} onPress={() => setSheet('messages')} />
              <Toggle label="Show my stats" value={p.privacy!.showStats} onChange={(showStats) => save(() => squads.updateMyProfile({ privacy: { showStats } }), 'Privacy updated')} />
            </Card>
          )}

          {!p.detailsVisible ? (
            <EmptyNote title="Details are private" body={`${p.name} shares stats, history and squads only with ${PROFILE_LABEL.members.toLowerCase()}.`} />
          ) : (
            <>
              <SectionLabel right={self && p.sports.length < SQUAD_LIMITS.maxSportsPerPlayer ? <Btn small icon="add" label="Add sport" onPress={() => setSportSheet({})} /> : <T size={12} w={700} color={sq.muted}>{`${p.sports.length}/${SQUAD_LIMITS.maxSportsPerPlayer} sports`}</T>}>
                Sports
              </SectionLabel>
              {p.sports.length === 0 ? <EmptyNote title="No sports yet" /> : null}
              {p.sports.map((s) => (
                <Card key={s.sport} style={styles.gap} onPress={self ? () => setSportSheet({ edit: s }) : undefined} accessibilityLabel={self ? `Edit ${sportLabel(s.sport)}` : undefined}>
                  <View style={styles.between}>
                    <View>
                      <T size={16} w={800} color={sq.text}>
                        {sportLabel(s.sport)}
                      </T>
                      <T size={12.5} color={sq.muted}>
                        {s.position} · {SKILL_LABEL[s.skill]}
                      </T>
                    </View>
                    <T size={20} w={900} color={sq.text} style={{ fontFamily: fontFamily.displayBlack }}>
                      {s.rank ? `#${s.rank}` : 'Unranked'}
                    </T>
                  </View>
                  <View style={styles.statRow}>
                    <Stat label="Matches" value={s.matches} />
                    <Stat label="Wins" value={s.wins} />
                    <Stat label="Points" value={s.points} />
                  </View>
                </Card>
              ))}
              <T size={11.5} color={sq.muted}>
                Player points come from verified results only and are separate from squad points. Ranks are per sport.
              </T>

              {p.sports.length ? <RecentSports sports={p.sports} /> : null}

              <SectionLabel>Squads</SectionLabel>
              {p.squads.length === 0 ? (
                <EmptyNote title="Not in a squad" />
              ) : (
                p.squads.map((s) => (
                  <Card key={s.id} style={styles.inline} onPress={() => router.push({ pathname: '/squad/[id]', params: { id: s.id } })} accessibilityLabel={`Open ${s.name}`}>
                    <T size={14.5} w={800} color={sq.text} style={styles.flex}>
                      {s.name}
                    </T>
                    <Pill label={sportLabel(s.sport)} />
                    <Pill label={ROLE_LABEL[s.role]} tone="navy" />
                  </Card>
                ))
              )}

              <SectionLabel>Achievements</SectionLabel>
              {p.achievements.length === 0 ? (
                <EmptyNote title="No achievements yet" />
              ) : (
                <View style={styles.pills}>
                  {p.achievements.map((a) => (
                    <Pill key={a.id} icon="trophy" tone="lime" label={`${a.title} · ${sportLabel(a.sport)}`} />
                  ))}
                </View>
              )}

              <SectionLabel>Match history</SectionLabel>
              {p.history.length === 0 ? (
                <EmptyNote title="No verified matches yet" />
              ) : (
                p.history.map((h) => (
                  <Card key={h.id} style={styles.inline}>
                    <View style={[styles.result, { backgroundColor: h.outcome === 'won' ? sq.greenTint : h.outcome === 'lost' ? sq.redTint : sq.grey }]}>
                      <T size={13} w={900} color={h.outcome === 'won' ? sq.green : h.outcome === 'lost' ? sq.red : sq.text}>
                        {h.outcome === 'won' ? 'W' : h.outcome === 'lost' ? 'L' : 'D'}
                      </T>
                    </View>
                    <View style={styles.flex}>
                      <T size={14} w={800} color={sq.text}>
                        vs {h.opponent} · {h.score}
                      </T>
                      <T size={12} color={sq.muted}>
                        {sportLabel(h.sport)}
                        {h.squadName ? ` · ${h.squadName}` : ''} · {new Date(h.playedAt).toLocaleDateString()}
                      </T>
                    </View>
                    <T size={13} w={800} color={sq.text}>
                      +{h.points}
                    </T>
                  </Card>
                ))
              )}
            </>
          )}
        </View>
      </ScrollView>
      <PlayerChallengeSheet
        target={target}
        onClose={() => setTarget(null)}
        onSent={(row) => {
          setTarget(null);
          router.push({ pathname: '/challenge/[id]', params: { id: row.id } });
        }}
      />

      {self && p.privacy ? (
        <>
          <OptionSheet<Availability> visible={sheet === 'availability'} title="Availability" value={p.availability} onClose={() => setSheet(null)} options={AVAILABILITY.map((a) => ({ label: AVAILABILITY_LABEL[a], v: a }))} onPick={(availability) => save(() => squads.updateMyProfile({ availability }), 'Availability updated')} />
          <OptionSheet<ProfileVisibility>
            visible={sheet === 'profile'}
            title="Who sees my profile"
            value={p.privacy.profile}
            onClose={() => setSheet(null)}
            options={(['public', 'members', 'private'] as const).map((v) => ({ label: PROFILE_LABEL[v], v, hint: PROFILE_HINT[v] }))}
            onPick={(profile) => save(() => squads.updateMyProfile({ privacy: { profile } }), 'Privacy updated')}
          />
          <OptionSheet<MessagePermission> visible={sheet === 'messages'} title="Who can message me" value={p.privacy.messages} onClose={() => setSheet(null)} options={(['everyone', 'friends', 'nobody'] as const).map((v) => ({ label: MSG_LABEL[v], v }))} onPick={(messages) => save(() => squads.updateMyProfile({ privacy: { messages } }), 'Privacy updated')} />
        </>
      ) : null}
      {self ? <SportSheet state={sportSheet} have={p.sports.map((s) => s.sport)} onClose={() => setSportSheet(null)} onDone={load} /> : null}
      {actions.sheet}
      <AppDock />
    </View>
  );
}

/** SPORTS · LAST 90 DAYS: one row per sport, tier order, bar = matches ÷ the gold sport's matches. */
function RecentSports({ sports }: { sports: PlayerSportStats[] }) {
  const tiers = sportTiers(sports);
  const top = Math.max(1, ...tiers.map((t) => t.recentMatches90d));
  return (
    <>
      <Label style={styles.label90}>Sports · last 90 days</Label>
      <View style={styles.card90}>
        {tiers.map((t, i) => {
          const st = TIER_STYLE[t.tier];
          return (
            <View
              key={t.sport}
              style={[styles.row90, i > 0 && styles.line90]}
              accessible
              accessibilityLabel={`${sportLabel(t.sport)}: ${t.tier === 'grey' ? 'new, no matches' : `${st.label}, ${t.recentMatches90d} match${t.recentMatches90d === 1 ? '' : 'es'}`} in the last 90 days`}
            >
              <SportBadge sport={t.sport} tier={t.tier} size={42} />
              <View style={styles.flex}>
                <T size={15} w={700} color={sq.text}>
                  {sportLabel(t.sport)}
                </T>
                <View style={styles.track90}>
                  <View style={[styles.fill90, { width: `${Math.round((100 * t.recentMatches90d) / top)}%`, backgroundColor: st.ring }]} />
                </View>
              </View>
              <View style={styles.right90}>
                <T size={13} w={800} color={t.tier === 'grey' ? '#5B6A94' : st.text}>
                  {st.label}
                </T>
                <T size={12} w={500} color="#5B6A94">
                  {t.recentMatches90d} matches
                </T>
              </View>
            </View>
          );
        })}
      </View>
      <T size={12} w={500} color="#5B6A94">
        Gold is the sport played most, silver sometimes, bronze now and then. It updates on its own as matches are played.
      </T>
    </>
  );
}

const PROFILE_LABEL: Record<ProfileVisibility, string> = { public: 'Everyone', members: 'Squadmates and friends', private: 'Only me' };
const PROFILE_HINT: Record<ProfileVisibility, string> = { public: 'Shown in Find Players with stats', members: 'Others see your name and availability only', private: 'Hidden from Find Players' };
const MSG_LABEL: Record<MessagePermission, string> = { everyone: 'Everyone', friends: 'Friends only', nobody: 'Nobody' };

function Row({ label, value, hint, onPress }: { label: string; value: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.prow} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
      <View style={styles.flex}>
        <T size={14.5} w={700} color={sq.text}>
          {label}
        </T>
        {hint ? (
          <T size={12} color={sq.muted}>
            {hint}
          </T>
        ) : null}
      </View>
      <T size={13.5} w={800} color={sq.navy}>
        {value}
      </T>
    </Pressable>
  );
}

/** Add (max 3) or edit one of my sports: each has its own position and skill. */
function SportSheet({ state, have, onClose, onDone }: { state: { edit?: PlayerSportStats } | null; have: string[]; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const edit = state?.edit;
  const [sport, setSport] = useState<string | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [skill, setSkill] = useState<SquadSkill>('intermediate');
  const [busy, setBusy] = useState(false);
  const [openedFor, setOpenedFor] = useState<object | null>(null);
  if (state && openedFor !== state) {
    setOpenedFor(state);
    setSport(edit?.sport ?? null);
    setPosition(edit?.position ?? null);
    setSkill(edit?.skill ?? 'intermediate');
  }
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.show(ok);
      onClose();
      onDone();
    } catch (e) {
      toast.show(squadErrorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <BottomSheet visible={!!state} onClose={onClose} title={edit ? sportLabel(edit.sport) : 'Add a sport'}>
      <View style={styles.sheet}>
        {!edit ? (
          <View style={styles.pills}>
            {SQUAD_SPORTS.filter((s) => !have.includes(s.id)).map((s) => (
              <Pressable key={s.id} onPress={() => (setSport(s.id), setPosition(null))} style={[styles.choice, sport === s.id && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: sport === s.id }}>
                <T size={13.5} w={800} color={sq.text}>
                  {s.name}
                </T>
              </Pressable>
            ))}
          </View>
        ) : null}
        {sport ? (
          <>
            <T size={12.5} w={800} color={sq.text} upper em={0.06}>
              Position
            </T>
            <View style={styles.pills}>
              {positionsFor(sport).map((x) => (
                <Pressable key={x} onPress={() => setPosition(x)} style={[styles.choice, position === x && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: position === x }}>
                  <T size={13} w={700} color={sq.text}>
                    {x}
                  </T>
                </Pressable>
              ))}
            </View>
            <T size={12.5} w={800} color={sq.text} upper em={0.06}>
              Skill
            </T>
            <View style={styles.pills}>
              {SKILL_LEVELS.map((x) => (
                <Pressable key={x} onPress={() => setSkill(x)} style={[styles.choice, skill === x && styles.choiceOn]} accessibilityRole="radio" accessibilityState={{ checked: skill === x }}>
                  <T size={13} w={700} color={sq.text}>
                    {SKILL_LABEL[x]}
                  </T>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        <T size={12} color={sq.muted} lh={17}>
          Up to {SQUAD_LIMITS.maxSportsPerPlayer} sports. Each keeps its own position, skill, matches, wins, points and ranking.
        </T>
        <Btn
          label={edit ? 'Save' : 'Add sport'}
          disabled={!sport || !position}
          busy={busy}
          onPress={() => (edit ? run(() => squads.updateSport(edit.sport, { position: position!, skill }), 'Sport updated') : run(() => squads.addSport({ sport: sport!, position: position!, skill }), `${sportLabel(sport!)} added`))}
        />
        {edit ? <Btn kind="danger" label="Remove this sport" onPress={() => run(() => squads.removeSport(edit.sport), `${sportLabel(edit.sport)} removed`)} /> : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  scroll: { backgroundColor: sq.page },
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  body: { backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, padding: 18, gap: 10 },
  row: { flexDirection: 'row', gap: 6 },
  gap: { gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statRow: { flexDirection: 'row', backgroundColor: sq.page, borderRadius: 8, paddingVertical: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  result: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  prow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: sq.border },
  sheet: { gap: 10, paddingBottom: 8 },
  label90: { marginTop: 12 },
  card90: { backgroundColor: sq.white, borderRadius: 10, borderWidth: 1, borderColor: '#E1E6F0', paddingHorizontal: 14, paddingVertical: 4, boxShadow: '0px 2px 8px rgba(10,20,51,0.05)' },
  row90: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  line90: { borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  track90: { height: 6, borderRadius: 3, backgroundColor: '#EEF1F8', marginTop: 6, overflow: 'hidden' },
  fill90: { height: 6, borderRadius: 3 },
  right90: { alignItems: 'flex-end' },
  choice: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6, borderRadius: sq.radius, backgroundColor: sq.white, borderWidth: 1.5, borderColor: sq.border, justifyContent: 'center' },
  choiceOn: { backgroundColor: sq.lime, borderColor: sq.lime },
});
