import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { T } from '@/screens/onboarding/kit';
import { FITNESS_GOALS, GROUNDS, type ChallengeDraft, type CoupleMode, type FitnessFormat, type RecentOpponent, type SheetType } from '@/services/challenges';
import { ch, fontFamily } from '@/theme';
import { outcomeLabel, suggestSlots } from './logic';
import { sportName } from './parts';

/** What was tapped: the sheet opens prefilled from it. */
export type SheetInit = { type: SheetType; opponent?: RecentOpponent; pickOpponent?: boolean };

const TYPES: { id: SheetType; label: string }[] = [
  { id: 'team', label: 'Team' },
  { id: 'player', label: 'Player' },
  { id: 'open', label: 'Open' },
  { id: 'fitness', label: 'Fitness' },
];
const FORMATS: { id: FitnessFormat; label: string }[] = [
  { id: 'solo', label: 'Solo' },
  { id: 'couple', label: 'Couple' },
  { id: 'group', label: 'Group' },
];
const COUPLE: { id: CoupleMode; label: string }[] = [
  { id: 'combined', label: 'Combined total' },
  { id: 'both-daily', label: 'Both hit it daily' },
];

/** Barlow 800 italic (section / card titles). */
export function Heavy(p: React.ComponentProps<typeof T>) {
  return <T w={800} color={ch.text} {...p} style={[{ fontFamily: fontFamily.bodyHeavyItalic }, p.style]} />;
}

/** Opponent badge: navy circle, lime initials (players get a lime ring instead of a fill). */
export function OppBadge({ o, size = 56 }: { o: Pick<RecentOpponent, 'name' | 'initials' | 'kind'>; size?: number }) {
  const player = o.kind === 'player';
  return (
    <View
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }, player && styles.badgePlayer]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${o.name}${player ? ' (player)' : ' (team)'}`}
    >
      <T size={size * 0.32} w={800} color={player ? ch.text : ch.lime} maxFontSizeMultiplier={1}>
        {o.initials}
      </T>
    </View>
  );
}

export function Chip({ label, on, onPress, sub }: { label: string; on: boolean; onPress: () => void; sub?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={[styles.chip, on && styles.chipOn]}
    >
      {sub && (
        <T size={10} w={800} color={on ? ch.lime : ch.muted} em={0.08} upper maxFontSizeMultiplier={1.1}>
          {sub}
        </T>
      )}
      <T size={14} w={700} color={on ? ch.white : ch.text} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function Label({ children }: { children: string }) {
  return (
    <T size={12} w={700} color={ch.muted} em={0.08} upper style={styles.label}>
      {children}
    </T>
  );
}

export function ChangeBtn({ onPress, label, open }: { onPress: () => void; label: string; open: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} hitSlop={8} style={styles.change}>
      <T size={14} w={800} color={ch.text} style={styles.underline}>
        {open ? 'Done' : 'Change'}
      </T>
    </Pressable>
  );
}

/**
 * The only other "screen" on Challenges: a bottom sheet, prefilled from what was
 * tapped (opponent, last match's ground and time, the best slot first). One
 * full-width "Send challenge" button. Undo comes from the toast, not a dialog.
 */
export function ChallengeSheet({
  init,
  opponents,
  lastGroundId,
  defaultSport,
  onClose,
  onSend,
}: {
  init: SheetInit | null;
  /** Recent opponents + nearby teams to pick from. */
  opponents: RecentOpponent[];
  /** The last ground the player used (default when there's no opponent). */
  lastGroundId: string;
  defaultSport: string;
  onClose: () => void;
  onSend: (d: ChallengeDraft, opponent?: RecentOpponent) => void;
}) {
  const { height } = useWindowDimensions();
  const [type, setType] = useState<SheetType>('team');
  const [openKind, setOpenKind] = useState<'team' | 'player'>('team');
  const [opp, setOpp] = useState<RecentOpponent | undefined>();
  const [pickOpp, setPickOpp] = useState(false);
  const [slot, setSlot] = useState(0);
  const [groundId, setGroundId] = useState(lastGroundId);
  const [pickGround, setPickGround] = useState(false);
  const [squad, setSquad] = useState(true);
  const [format, setFormat] = useState<FitnessFormat>('solo');
  const [couple, setCouple] = useState<CoupleMode>('combined');
  const [goalId, setGoalId] = useState(FITNESS_GOALS[0]!.id);

  // Prefill every time the sheet opens (derived during render, not in an effect).
  const [seen, setSeen] = useState<SheetInit | null>(null);
  if (init !== seen) {
    setSeen(init);
    if (init) {
      setType(init.type);
      setOpenKind(init.opponent?.kind ?? 'team');
      setOpp(init.opponent);
      setPickOpp(!!init.pickOpponent || ((init.type === 'team' || init.type === 'player') && !init.opponent));
      setSlot(0);
      setGroundId(init.opponent?.last?.groundId ?? lastGroundId);
      setPickGround(false);
      setSquad(!!init.opponent?.last);
      setFormat('solo');
    }
  }

  const ground = GROUNDS.find((g) => g.id === groundId) ?? GROUNDS[0]!;
  const direct = type === 'team' || type === 'player';
  // Rematch: same time as last time. Open / Fitness: default morning / evening slots.
  const slots = useMemo(() => suggestSlots(new Date(), direct ? opp?.last?.time : undefined), [opp, direct]);
  const choices = opponents.filter((o) => o.kind === type);
  const canSend = !direct || !!opp;

  // Switching type keeps the opponent only if it still fits (a team can't be a Player opponent).
  const pickType = (t: SheetType) => {
    setType(t);
    if ((t === 'team' || t === 'player') && opp && opp.kind !== t) {
      setOpp(undefined);
      setPickOpp(true);
    }
  };

  const send = () => {
    const s = slots[slot] ?? slots[0]!;
    onSend(
      {
        type,
        openKind: type === 'open' ? openKind : undefined,
        opponentId: direct ? opp?.id : undefined,
        sport: opp?.sport ?? defaultSport,
        date: s.date,
        time: s.time,
        groundId,
        inviteLastSquad: type === 'team' && squad,
        fitness:
          type === 'fitness'
            ? {
                format,
                goal: FITNESS_GOALS.find((g) => g.id === goalId)!,
                coupleMode: format === 'couple' ? couple : undefined,
                proof: format === 'couple' ? ['app', 'photo', 'partner'] : ['app', 'photo'],
              }
            : undefined,
        rematchOf: direct && opp?.last ? opp.id : undefined,
      },
      direct ? opp : undefined,
    );
  };

  const title = direct && opp?.last ? `Rematch ${opp.short}` : 'New challenge';

  return (
    <BottomSheet visible={!!init} onClose={onClose} title={title}>
      <ScrollView style={{ maxHeight: height * 0.72 }} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Type switch */}
        <View style={styles.seg} accessibilityRole="radiogroup" accessibilityLabel="Challenge type">
          {TYPES.map((t) => {
            const on = t.id === type;
            return (
              <Pressable key={t.id} onPress={() => pickType(t.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.segItem, on && styles.segOn]}>
                <T size={14} w={800} color={on ? ch.lime : ch.text} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                  {t.label}
                </T>
              </Pressable>
            );
          })}
        </View>

        {/* Who */}
        {direct && (
          <>
            <Label>{type === 'team' ? 'Opponent team' : 'Opponent player'}</Label>
            <View style={styles.row}>
              {opp ? (
                <>
                  <OppBadge o={opp} size={44} />
                  <View style={styles.flex}>
                    <T size={16} w={800} color={ch.text} numberOfLines={1}>
                      {opp.name}
                    </T>
                    <T size={13} w={500} color={ch.muted} numberOfLines={2}>
                      {[
                        sportName(opp.sport),
                        opp.rating ? `Rating ${opp.rating}` : undefined,
                        opp.record ? `${opp.record} record` : undefined,
                        opp.last ? `${outcomeLabel(opp.last.outcome)} last time` : undefined,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </T>
                  </View>
                </>
              ) : (
                <T size={15} w={600} color={ch.muted} style={styles.flex}>
                  Choose who to challenge
                </T>
              )}
              <ChangeBtn onPress={() => setPickOpp((x) => !x)} label="Change opponent" open={pickOpp} />
            </View>
            {pickOpp && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {choices.map((o) => (
                  <Chip
                    key={o.id}
                    label={o.short}
                    sub={o.rating ? `${sportName(o.sport)} · ${o.rating}` : sportName(o.sport)}
                    on={o.id === opp?.id}
                    onPress={() => {
                      setOpp(o);
                      setGroundId(o.last?.groundId ?? lastGroundId);
                      setSquad(!!o.last);
                      setPickOpp(false);
                    }}
                  />
                ))}
              </ScrollView>
            )}
          </>
        )}

        {type === 'open' && (
          <>
            <Label>Post as</Label>
            <View style={styles.wrapRow}>
              <Chip label="Team challenge" on={openKind === 'team'} onPress={() => setOpenKind('team')} />
              <Chip label="Player challenge" on={openKind === 'player'} onPress={() => setOpenKind('player')} />
            </View>
            <T size={13} w={500} color={ch.muted} style={styles.note}>
              Anyone nearby can take it. The first to accept gets it.
            </T>
          </>
        )}

        {type === 'fitness' && (
          <>
            <Label>Format</Label>
            <View style={styles.wrapRow}>
              {FORMATS.map((f) => (
                <Chip key={f.id} label={f.label} on={format === f.id} onPress={() => setFormat(f.id)} />
              ))}
            </View>
            {format === 'couple' && (
              <View style={[styles.wrapRow, styles.gapTop]}>
                {COUPLE.map((c) => (
                  <Chip key={c.id} label={c.label} on={couple === c.id} onPress={() => setCouple(c.id)} />
                ))}
              </View>
            )}
            <Label>Goal</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {FITNESS_GOALS.map((g) => (
                <Chip key={g.id} label={g.label} on={goalId === g.id} onPress={() => setGoalId(g.id)} />
              ))}
            </ScrollView>
            <T size={13} w={500} color={ch.muted} style={styles.note}>
              {format === 'couple' ? 'Proof: fitness app, a photo, or your partner confirms.' : 'Proof: fitness app or a photo. Progress shows on a leaderboard.'}
            </T>
          </>
        )}

        {/* When: best suggested slot first */}
        <Label>{type === 'fitness' ? 'Starts' : 'When'}</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {slots.map((s, i) => (
            <Chip key={s.date} label={s.label} sub={s.suggested ? 'Best' : undefined} on={slot === i} onPress={() => setSlot(i)} />
          ))}
        </ScrollView>

        {/* Where: last ground used */}
        {type !== 'fitness' && (
          <>
            <Label>Ground</Label>
            <View style={styles.row}>
              <View style={styles.pin}>
                <Ionicons name="location-outline" size={20} color={ch.text} />
              </View>
              <View style={styles.flex}>
                <T size={16} w={800} color={ch.text} numberOfLines={1}>
                  {ground.name}
                </T>
                <T size={13} w={500} color={ch.muted} numberOfLines={1}>
                  {ground.area}
                  {groundId === (opp?.last?.groundId ?? lastGroundId) ? ' · last used' : ''}
                </T>
              </View>
              <ChangeBtn onPress={() => setPickGround((x) => !x)} label="Change ground" open={pickGround} />
            </View>
            {pickGround && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {GROUNDS.map((g) => (
                  <Chip
                    key={g.id}
                    label={g.name}
                    sub={g.area}
                    on={g.id === groundId}
                    onPress={() => {
                      setGroundId(g.id);
                      setPickGround(false);
                    }}
                  />
                ))}
              </ScrollView>
            )}
          </>
        )}

        {type === 'team' && opp?.last && (
          <View style={[styles.row, styles.toggle]}>
            <View style={styles.flex}>
              <T size={15} w={700} color={ch.text}>
                Invite last match&apos;s squad
              </T>
              <T size={13} w={500} color={ch.muted}>
                From your {outcomeLabel(opp.last.outcome).toLowerCase()} vs {opp.short}
              </T>
            </View>
            <Switch
              value={squad}
              onValueChange={setSquad}
              accessibilityLabel="Invite last match's squad"
              trackColor={{ false: ch.border, true: ch.navy }}
              thumbColor={squad ? ch.lime : ch.white}
              {...({ activeThumbColor: ch.lime } as object)}
            />
          </View>
        )}
      </ScrollView>

      <Pressable onPress={send} disabled={!canSend} accessibilityRole="button" accessibilityState={{ disabled: !canSend }} style={[styles.send, !canSend && styles.sendOff]}>
        <T size={17} w={800} color={ch.navy}>
          Send challenge
        </T>
        <Ionicons name="paper-plane-outline" size={20} color={ch.navy} />
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 12 },
  flex: { flex: 1, minWidth: 0 },
  badge: { backgroundColor: ch.navy, alignItems: 'center', justifyContent: 'center' },
  badgePlayer: { backgroundColor: ch.lime, borderWidth: 2, borderColor: ch.navy },
  seg: { flexDirection: 'row', backgroundColor: ch.page, borderRadius: 24, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segOn: { backgroundColor: ch.navy },
  label: { marginTop: 18, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gapTop: { marginTop: 8 },
  chips: { gap: 8, paddingTop: 8, paddingRight: 8 },
  chip: { minHeight: 40, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: ch.border, backgroundColor: ch.white, justifyContent: 'center' },
  chipOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  change: { minHeight: 44, minWidth: 64, alignItems: 'flex-end', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  note: { marginTop: 8 },
  pin: { width: 44, height: 44, borderRadius: 22, backgroundColor: ch.page, alignItems: 'center', justifyContent: 'center' },
  toggle: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: ch.border },
  send: { marginTop: 10, height: 52, borderRadius: 26, backgroundColor: ch.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  sendOff: { opacity: 0.45 },
});
