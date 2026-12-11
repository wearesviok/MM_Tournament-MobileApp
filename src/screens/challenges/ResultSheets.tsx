import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { scoreUnit } from '@/config/challengeSports';
import { T } from '@/screens/onboarding/kit';
import { marginText, outcomeOf, type Score } from '@/services/challengeLifecycle';
import { DISPUTE_REASON_MAX, groundById, myTeamById, type MyTeamInfo, type TeamChallengeRow } from '@/services/teamChallenges';
import { ch, fontFamily } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { shortDate, TeamCrest } from './TeamChallengeList';

export type ResultMode = 'enter' | 'confirm';
const UNIT_LABEL = { runs: 'RUNS', goals: 'GOALS', sets: 'SETS', time: 'TIME (MIN)' } as const;
const MAX_SCORE = 999;

/** "Strikers won by 7 runs" / "Strikers lost by 1 goal" / "Draw". */
const outcomeLine = (score: Score, sport: string, us: string) => {
  const m = marginText(score, sport);
  return m === 'Draw' ? 'Draw' : `${us} ${m}`;
};

/**
 * Enter result (our captain sends the score; their captain confirms or disputes within 24 h) and
 * Confirm result (the other captain entered it: confirm → Completed, or dispute → Under review).
 * Captain / admin only (the card hides the button otherwise; the service checks again).
 */
export function ResultSheet({
  mode,
  row,
  team: fallbackTeam,
  busy,
  onClose,
  onSend,
  onConfirm,
  onDispute,
}: {
  mode: ResultMode;
  row: TeamChallengeRow | null;
  team?: MyTeamInfo;
  busy: boolean;
  onClose: () => void;
  onSend: (score: Score) => void;
  onConfirm: () => void;
  onDispute: (reason: string) => void;
}) {
  const { height, width } = useWindowDimensions();
  const narrow = width < 360;
  const [score, setScore] = useState<Score>({ us: 0, them: 0 });
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState('');
  // Fresh state each time a sheet opens for a challenge (derived during render, not in an effect).
  const [seen, setSeen] = useState<string | null>(null);
  const key = row ? `${mode}:${row.id}` : null;
  if (key !== seen) {
    setSeen(key);
    if (row) {
      setScore(row.score ?? { us: 0, them: 0 });
      setDisputing(false);
      setReason('');
    }
  }

  const us = row ? (myTeamById(row.fromTeamId) ?? fallbackTeam) : undefined;
  const usShort = us?.short ?? 'Your team';
  const usName = us?.name ?? 'Your team';

  return (
    <BottomSheet
      visible={!!row}
      onClose={onClose}
      hideClose
      swipeToClose
      scrimColor={ch.overlay}
      sheetStyle={[styles.sheet, { maxHeight: height * 0.9 }]}
      handleStyle={styles.handle}
      accessibilityLabel={mode === 'enter' ? 'Enter result' : 'Confirm result'}
    >
      {row && (
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyIn} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.head}>
            <TeamCrest id={row.opponent.id} name={row.opponent.name} initials={row.opponent.initials} size={48} />
            <View style={styles.flex}>
              <Heavy size={24} accessibilityRole="header" style={styles.title}>
                {mode === 'enter' ? 'Enter result' : 'Confirm result'}
              </Heavy>
              <T size={13} w={500} color={ch.muted} numberOfLines={2}>
                vs {row.opponent.name} · Played {shortDate(row.date)}
                {mode === 'enter' ? ` · ${groundById(row.groundId).name}` : ''}
              </T>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} style={styles.close}>
              <T size={20} w={700} color={ch.text}>
                ✕
              </T>
            </Pressable>
          </View>

          {mode === 'enter' ? (
            <>
              <T size={12} w={800} color={ch.muted} style={styles.label}>
                FINAL SCORE · {UNIT_LABEL[scoreUnit(row.sport)]}
              </T>
              <View style={styles.rows}>
                {/* Small phones (~320 pt): short names so "· you" stays visible. */}
                <ScoreRow name={narrow ? usShort : usName} you value={score.us} onChange={(v) => setScore((s) => ({ ...s, us: v }))} />
                <ScoreRow name={narrow ? row.opponent.short : row.opponent.name} value={score.them} onChange={(v) => setScore((s) => ({ ...s, them: v }))} />
              </View>
              <T size={18} w={800} color={outcomeOf(score, row.sport) === 'won' ? ch.win : ch.text} accessibilityLiveRegion="polite" aria-live="polite">
                {outcomeLine(score, row.sport, usShort)}
              </T>
              <T size={13} w={500} color={ch.muted}>
                Their captain confirms or disputes within 24 h. No reply = confirmed automatically.
              </T>
              <Pressable onPress={() => onSend(score)} disabled={busy} accessibilityRole="button" accessibilityState={{ busy }} style={[styles.primary, busy && styles.busy]}>
                <T size={17} w={800} color={ch.navy} numberOfLines={1}>
                  Send result to {row.opponent.short}
                </T>
              </Pressable>
            </>
          ) : (
            <>
              <T size={15} w={600} color={ch.text}>
                {row.opponent.name} entered this result. Is it correct?
              </T>
              <View style={styles.panel} accessible accessibilityLabel={`${usShort} ${score.us}, ${row.opponent.short} ${score.them}`}>
                <View style={styles.side}>
                  <T size={13} w={700} color={ch.muted} numberOfLines={1}>
                    {usShort}
                  </T>
                  <T size={36} w={800} color={ch.text}>
                    {score.us}
                  </T>
                </View>
                <T size={36} w={800} color={ch.muted}>
                  –
                </T>
                <View style={styles.side}>
                  <T size={13} w={700} color={ch.muted} numberOfLines={1}>
                    {row.opponent.short}
                  </T>
                  <T size={36} w={800} color={ch.text}>
                    {score.them}
                  </T>
                </View>
              </View>
              <T size={18} w={800} color={outcomeOf(score, row.sport) === 'won' ? ch.win : ch.text}>
                {outcomeLine(score, row.sport, usShort)}
              </T>
              <T size={13} w={500} color={ch.muted}>
                Confirmed results count for challenge points and your Sports Passport.
              </T>
              {disputing && (
                <View style={styles.reasonBox}>
                  <T size={13} w={700} color={ch.text}>
                    What&apos;s wrong? (optional)
                  </T>
                  <TextInput
                    value={reason}
                    onChangeText={(v) => setReason(v.slice(0, DISPUTE_REASON_MAX))}
                    maxLength={DISPUTE_REASON_MAX}
                    multiline
                    placeholder="e.g. We scored 131, not 120"
                    placeholderTextColor={ch.muted}
                    accessibilityLabel="Reason for dispute, optional"
                    style={styles.reason}
                  />
                  <T size={12} w={500} color={ch.muted} align="right">
                    {reason.length}/{DISPUTE_REASON_MAX}
                  </T>
                </View>
              )}
              <View style={styles.btns}>
                <Pressable
                  onPress={() => (disputing ? onDispute(reason) : setDisputing(true))}
                  disabled={busy}
                  accessibilityRole="button"
                  style={[styles.dispute, busy && styles.busy]}
                >
                  <T size={16} w={800} color={ch.danger} numberOfLines={1}>
                    {disputing ? 'Send dispute' : 'Dispute'}
                  </T>
                </Pressable>
                <Pressable
                  onPress={() => (disputing ? setDisputing(false) : onConfirm())}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityState={{ busy }}
                  style={[styles.primary, styles.confirm, disputing && styles.back, busy && styles.busy]}
                >
                  <T size={16} w={800} color={ch.navy} numberOfLines={1}>
                    {disputing ? 'Back' : 'Confirm result'}
                  </T>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

/** Team name · − · score (typeable) · +. */
function ScoreRow({ name, you, value, onChange }: { name: string; you?: boolean; value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(0, Math.min(MAX_SCORE, v)));
  return (
    <View style={styles.scoreRow}>
      <T size={15} w={700} color={ch.text} numberOfLines={1} style={styles.flex}>
        {name}
        {you ? (
          <T size={15} w={500} color={ch.muted}>
            {' '}
            · you
          </T>
        ) : null}
      </T>
      <Pressable
        onPress={() => set(value - 1)}
        disabled={value <= 0}
        accessibilityRole="button"
        accessibilityLabel={`${name}: minus one`}
        style={[styles.step, value <= 0 && styles.busy]}
      >
        <T size={22} w={800} color={ch.text}>
          −
        </T>
      </Pressable>
      <TextInput
        value={String(value)}
        onChangeText={(v) => set(Number(v.replace(/\D/g, '')) || 0)}
        keyboardType="number-pad"
        selectTextOnFocus
        maxLength={3}
        accessibilityLabel={`${name} score`}
        style={styles.score}
      />
      <Pressable onPress={() => set(value + 1)} accessibilityRole="button" accessibilityLabel={`${name}: plus one`} style={styles.step}>
        <T size={22} w={800} color={ch.text}>
          +
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingTop: 10, paddingHorizontal: 18, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 44, height: 5, backgroundColor: ch.dash, marginBottom: 10 },
  body: { flexShrink: 1 },
  bodyIn: { gap: 14, paddingBottom: 4 },
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { lineHeight: 28 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  label: { letterSpacing: 0.6, marginTop: 4 },
  rows: { gap: 10 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  score: { width: 64, height: 44, textAlign: 'center', fontFamily: fontFamily.bodyHeavy, fontSize: 26, color: ch.text, borderRadius: 12, borderWidth: 1.5, borderColor: ch.border },
  primary: { height: 56, borderRadius: 28, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  confirm: { flex: 1.6 },
  back: { backgroundColor: ch.grey },
  busy: { opacity: 0.5 },
  panel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: ch.page, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 12 },
  side: { alignItems: 'center', minWidth: 0, flexShrink: 1 },
  btns: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dispute: { flex: 1, height: 56, borderRadius: 28, backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.red, alignItems: 'center', justifyContent: 'center' },
  reasonBox: { gap: 6 },
  reason: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ch.border,
    padding: 12,
    fontFamily: fontFamily.bodyMedium,
    fontSize: 15,
    color: ch.text,
    textAlignVertical: 'top',
  },
});
