import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SKILL_LEVELS, type SkillLevel } from '@/components/ui/SkillLevel';
import { dayLabel, time12, toDay } from '@/screens/join/format';
import { ChoiceChips } from '@/screens/join/parts';
import { PressScale, T } from '@/screens/onboarding/kit';
import { createChallenge, getChallenge, listGrounds, myTeams, teamDirectory, type Challenge, type Side } from '@/services/challenges';
import { actionErrorMessage } from '@/services/notConnected';
import type { MyTeam } from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useToast } from '@/state/toast';
import { fontFamily, jt } from '@/theme';
import { opponentOf } from './logic';
import { Badge, sportName } from './parts';

const FORMATS: Record<string, string[]> = {
  cricket: ['T10 · tennis ball', 'T20 · leather ball', '6-a-side · 5 overs'],
  football: ['5-a-side · 2×20 min', '7-a-side · 2×25 min'],
  badminton: ['Singles · best of 3', 'Doubles · best of 3'],
  volleyball: ['6-a-side · best of 3 sets', '6-a-side · best of 5 sets'],
  pickleball: ['Doubles · games to 11', 'Singles · games to 11'],
};
const TIMES = ['06:30', '07:00', '16:30', '18:00', '19:00'];
const nextDays = (n: number) => Array.from({ length: n }, (_, i) => toDay(new Date(Date.now() + (i + 1) * 86400000)));

/**
 * New challenge / rematch. Rematch (?rematchOf=id) pre-fills opponent, sport,
 * format, level, time and venue from that match; everything stays editable.
 * From Explore Teams (?teamId=id) the opponent and sport are set.
 */
export function NewChallengeScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const j = useJoin();
  const { rematchOf, teamId } = useLocalSearchParams<{ rematchOf?: string; teamId?: string }>();
  const [base, setBase] = useState<Challenge | null>(null);
  const [opponent, setOpponent] = useState<Side | null>(null);
  const [sport, setSport] = useState('cricket');
  const [format, setFormat] = useState('');
  const [level, setLevel] = useState<SkillLevel>('intermediate');
  const [date, setDate] = useState(nextDays(7)[6]!);
  const [time, setTime] = useState('07:00');
  const [venue, setVenue] = useState<Challenge['venue'] | undefined>();
  const [grounds, setGrounds] = useState<Challenge['venue'][]>([]);
  useEffect(() => {
    listGrounds().then((all) => {
      setGrounds(all);
      setVenue((v) => v ?? all[0]);
    });
  }, []);
  const [missing, setMissing] = useState(false);
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const [asTeam, setAsTeam] = useState<string | undefined>();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (rematchOf) {
        const c = await getChallenge(rematchOf);
        if (!c) return setMissing(true);
        setBase(c);
        setOpponent(opponentOf(c) ?? null);
        setSport(c.sport);
        setFormat(c.format);
        setLevel(c.level);
        setTime(c.time);
        setVenue(c.venue);
        const mineSide = c.challenger.id === opponentOf(c)?.id ? c.opponent : c.challenger;
        if (mineSide && mineSide.kind === 'team') setAsTeam(mineSide.id);
      } else if (teamId) {
        const t = (await teamDirectory()).find((x) => x.id === teamId);
        if (!t) return setMissing(true);
        setOpponent({ id: t.id, name: t.name, initials: t.initials, color: t.color, kind: 'team' });
        setSport(t.sport);
        setFormat(FORMATS[t.sport]?.[0] ?? 'Friendly');
        setLevel(t.level);
      } else setMissing(true);
    })().catch(() => setMissing(true));
  }, [rematchOf, teamId]);
  useEffect(() => {
    myTeams(sport).then((m) => {
      setTeams(m);
      setAsTeam((cur) => cur ?? m[0]?.id);
    });
  }, [sport]);

  if (!opponent)
    return (
      <View style={styles.loading}>
        {missing ? (
          <>
            <T size={15} color={jt.mute}>
              This team or challenge could not be found.
            </T>
            <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/challenges'))} accessibilityRole="button" hitSlop={10}>
              <T size={15} w={800} color={jt.blue}>
                Go back
              </T>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator color={jt.blue} />
        )}
      </View>
    );

  const formats = [...new Set([format, ...(FORMATS[sport] ?? [])].filter(Boolean))];
  const send = async () => {
    if (!venue) return;
    setBusy(true);
    try {
      await createChallenge({ sport, format, level, date, time, venue, asTeamId: asTeam, opponent, note: note.trim() || undefined, rematchOf: base?.id });
      j.bump();
      toast.show(`Challenge sent to ${opponent.name}`);
      router.back();
    } catch (e) {
      toast.show(actionErrorMessage(e, 'Could not send. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 10, paddingBottom: 130 + insets.bottom }]} keyboardShouldPersistTaps="handled">
          <View style={styles.head}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
              <Ionicons name="chevron-back" size={22} color={jt.ink} />
            </Pressable>
            <T size={22} w={900} color={jt.deep} accessibilityRole="header">
              {base ? 'Rematch' : 'New challenge'}
            </T>
          </View>

          <View style={styles.opp}>
            <Badge s={opponent} size={48} />
            <View style={styles.flex}>
              <T size={11} w={800} em={0.14} color={jt.white70}>
                {base ? 'REMATCH AGAINST' : 'CHALLENGE'}
              </T>
              <T size={17} w={900} color={jt.white} numberOfLines={1}>
                {opponent.name}
              </T>
              <T size={12.5} color={jt.white70}>
                {sportName(sport)}
                {base?.result ? ` · last time: ${base.result.outcome === 'win' ? 'won' : base.result.outcome === 'loss' ? 'lost' : 'draw'}${base.result.score ? ` (${base.result.score})` : ''}` : ''}
              </T>
            </View>
          </View>

          {teams && teams.length > 0 && (
            <>
              <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
                PLAY AS
              </T>
              <ChoiceChips options={teams.map((t) => ({ label: t.name, v: t.id as string | undefined }))} value={asTeam} onPick={setAsTeam} />
            </>
          )}

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            FORMAT
          </T>
          <ChoiceChips options={formats.map((f) => ({ label: f, v: f }))} value={format} onPick={setFormat} />

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            LEVEL
          </T>
          <ChoiceChips options={SKILL_LEVELS.map((l) => ({ label: l.label, v: l.id }))} value={level} onPick={setLevel} />

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            DATE
          </T>
          <ChoiceChips options={nextDays(10).map((d) => ({ label: dayLabel(d, true), v: d }))} value={date} onPick={setDate} />

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            TIME
          </T>
          <ChoiceChips options={TIMES.map((t) => ({ label: time12(t), v: t }))} value={time} onPick={setTime} />

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            VENUE
          </T>
          {grounds.length > 0 ? (
            <ChoiceChips options={grounds.map((v) => ({ label: v.name, v: v.name }))} value={venue?.name ?? ''} onPick={(n) => setVenue(grounds.find((v) => v.name === n))} />
          ) : (
            <T size={13.5} color={jt.mute}>
              {venue?.name ?? 'No grounds yet. Grounds near you will appear here.'}
            </T>
          )}

          <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
            NOTE (OPTIONAL)
          </T>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Bring your own balls"
            placeholderTextColor={jt.mute}
            maxLength={140}
            accessibilityLabel="Note for the opponent"
            style={styles.note}
          />
        </ScrollView>

        <View style={[styles.sticky, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.flex}>
            <T size={12.5} color={jt.mute} numberOfLines={1}>
              {dayLabel(date)} · {time12(time)}
            </T>
            <T size={14} w={900} color={jt.ink} numberOfLines={1}>
              {venue?.name ?? 'No ground chosen'}
            </T>
          </View>
          <PressScale scale={0.97} onPress={send} disabled={busy || !format || !venue} accessibilityRole="button" accessibilityLabel={base ? 'Send rematch' : 'Send challenge'} style={styles.cta}>
            {busy && <ActivityIndicator color={jt.lime} size="small" />}
            <T size={15} w={900} color={jt.lime} em={0.06}>
              {busy ? 'SENDING…' : base ? 'SEND REMATCH' : 'SEND CHALLENGE'}
            </T>
          </PressScale>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.cool },
  loading: { flex: 1, gap: 14, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  scroll: { paddingHorizontal: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center' },
  opp: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.blue, borderRadius: 20, padding: 14, marginTop: 18 },
  label: { marginTop: 22 },
  note: { marginTop: 10, height: 48, borderRadius: 16, backgroundColor: jt.white, paddingHorizontal: 14, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: jt.ink, outlineWidth: 0 },
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 12, backgroundColor: jt.cool, borderTopWidth: 1, borderTopColor: jt.line },
  cta: { height: 56, borderRadius: 28, backgroundColor: jt.deep, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
});
