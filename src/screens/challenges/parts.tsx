import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { LevelBars, SKILL_LEVELS, skillLevel, type SkillLevel } from '@/components/ui/SkillLevel';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { catalogById } from '@/data/sportsCatalog';
import { dayLabel, km, time12 } from '@/screens/join/format';
import { ChoiceChips } from '@/screens/join/parts';
import { CatalogGlyph, T } from '@/screens/onboarding/kit';
import type { Challenge, RankedTeam, Side } from '@/services/challenges';
import { jt } from '@/theme';
import type { ChallengeQuery, DateRange, RematchState } from './logic';

export const sportName = (id: string) => catalogById(id)?.name ?? id;

/** Team / player badge: initials on the kit colour (logo images in phase 2). */
export function Badge({ s, size = 40 }: { s: Pick<Side, 'name' | 'initials' | 'color'>; size?: number }) {
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: s.color }]} accessible accessibilityRole="image" accessibilityLabel={`${s.name} logo`}>
      <T size={size * 0.34} w={900} color={jt.white} maxFontSizeMultiplier={1}>
        {s.initials}
      </T>
    </View>
  );
}

function LevelTag({ level }: { level: SkillLevel }) {
  const l = skillLevel(level);
  return (
    <View style={[styles.levelTag, { backgroundColor: l.bg }]}>
      <LevelBars filled={l.bars} color={l.bar} scale={0.6} />
      <T size={10.5} w={800} color={l.fg} upper numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {l.label}
      </T>
    </View>
  );
}

const STATUS: Record<Challenge['status'], { label: string; bg: string; fg: string }> = {
  open: { label: 'Open', bg: jt.lime, fg: jt.ink },
  upcoming: { label: 'Upcoming', bg: jt.paleLime, fg: jt.ink },
  pending: { label: 'Pending', bg: jt.cool, fg: jt.ink },
  completed: { label: 'Completed', bg: jt.line, fg: jt.mute },
};

/** List card for search results / open challenges. */
export const ChallengeCard = memo(function ChallengeCard({ c, onPress, style }: { c: Challenge; onPress: (c: Challenge) => void; style?: StyleProp<ViewStyle> }) {
  const sp = catalogById(c.sport);
  const st = STATUS[c.status];
  return (
    <Pressable
      onPress={() => onPress(c)}
      accessibilityRole="button"
      accessibilityLabel={`${c.title}. ${sportName(c.sport)}. ${st.label}. ${dayLabel(c.date)}, ${time12(c.time)}. ${c.venue.name}`}
      style={({ pressed }) => [styles.card, style, pressed && styles.pressed]}
    >
      <View style={styles.cardIcon}>{sp && <CatalogGlyph icon={sp.icon} size={26} color={jt.ink} />}</View>
      <View style={styles.flex}>
        <T size={15.5} w={900} color={jt.ink} numberOfLines={2} lh={19}>
          {c.title}
        </T>
        <T size={12.5} color={jt.mute} numberOfLines={1} style={styles.mt4}>
          {c.challenger.name}
          {c.opponent ? ` vs ${c.opponent.name}` : ' · looking for an opponent'}
        </T>
        <T size={12.5} color={jt.mute} numberOfLines={1}>
          {dayLabel(c.date)} · {time12(c.time)} · {c.venue.name}
        </T>
        <View style={styles.cardBottom}>
          <View style={[styles.status, { backgroundColor: st.bg }]}>
            <T size={11.5} w={900} color={st.fg}>
              {st.label}
            </T>
          </View>
          <LevelTag level={c.level} />
        </View>
      </View>
    </Pressable>
  );
});

const OUTCOME = { win: { label: 'Won', bg: jt.lime, fg: jt.ink }, loss: { label: 'Lost', bg: jt.dangerTint, fg: jt.danger }, draw: { label: 'Draw', bg: jt.cool, fg: jt.ink } } as const;

/** Recent challenge (horizontal card) with Rematch / "Rematch pending". */
export const RecentCard = memo(function RecentCard({
  c,
  opponent,
  rematch,
  onRematch,
  onOpen,
  full,
}: {
  c: Challenge;
  opponent?: Side;
  rematch: RematchState;
  onRematch: (c: Challenge) => void;
  onOpen: (c: Challenge) => void;
  /** Full-width (history list) instead of the 236 pt carousel card. */
  full?: boolean;
}) {
  const sp = catalogById(c.sport);
  const o = c.result ? OUTCOME[c.result.outcome] : undefined;
  return (
    <View style={[styles.recent, full && styles.recentFull]}>
      <Pressable
        onPress={() => onOpen(c)}
        accessibilityRole="button"
        accessibilityLabel={`${sportName(c.sport)} vs ${opponent?.name ?? 'unknown'}. ${dayLabel(c.date)}. ${o?.label ?? ''}${c.result?.score ? `, ${c.result.score}` : ''}`}
        style={({ pressed }) => [styles.recentBody, pressed && styles.pressed]}
      >
        <View style={styles.recentTop}>
          <View style={styles.sportDot}>{sp && <CatalogGlyph icon={sp.icon} size={16} color={jt.lime} />}</View>
          <T size={11} w={800} em={0.12} color={jt.mute} upper numberOfLines={1} style={styles.flex}>
            {sportName(c.sport)} · {dayLabel(c.date)}
          </T>
        </View>
        <View style={styles.vsRow}>
          {opponent && <Badge s={opponent} size={36} />}
          <View style={styles.flex}>
            <T size={11} color={jt.mute}>
              vs {opponent?.kind === 'player' ? 'player' : 'team'}
            </T>
            <T size={15} w={900} color={jt.ink} numberOfLines={1}>
              {opponent?.name ?? 'Unknown'}
            </T>
          </View>
        </View>
        <View style={styles.resultRow}>
          {o && (
            <View style={[styles.status, { backgroundColor: o.bg }]}>
              <T size={11.5} w={900} color={o.fg}>
                {o.label}
              </T>
            </View>
          )}
          {!!c.result?.score && (
            <T size={12.5} w={700} color={jt.ink} numberOfLines={1} style={styles.flex}>
              {c.result.score}
            </T>
          )}
        </View>
      </Pressable>
      {rematch === 'available' && (
        <Pressable onPress={() => onRematch(c)} accessibilityRole="button" accessibilityLabel={`Rematch ${opponent?.name ?? ''}`} style={styles.rematch}>
          <Ionicons name="refresh" size={15} color={jt.lime} />
          <T size={13} w={900} color={jt.lime}>
            Rematch
          </T>
        </Pressable>
      )}
      {rematch === 'pending' && (
        <View style={[styles.rematch, styles.rematchPending]} accessibilityLabel="Rematch pending">
          <Ionicons name="time-outline" size={15} color={jt.mute} />
          <T size={13} w={800} color={jt.mute}>
            Rematch pending
          </T>
        </View>
      )}
    </View>
  );
});

/** Recommended team card with Challenge + View Team. */
export const TeamCard = memo(function TeamCard({ t, onChallenge, onView }: { t: RankedTeam; onChallenge: (t: RankedTeam) => void; onView: (t: RankedTeam) => void }) {
  return (
    <View style={styles.team}>
      <View style={styles.teamTop}>
        <Badge s={t} size={48} />
        <View style={styles.flex}>
          <T size={15} w={900} color={jt.ink} numberOfLines={2} lh={18}>
            {t.name}
          </T>
          <T size={12} color={jt.mute} numberOfLines={1} style={styles.mt2}>
            {sportName(t.sport)} · {t.members} members
          </T>
        </View>
      </View>
      <View style={styles.teamMeta}>
        <LevelTag level={t.level} />
        <View style={styles.loc}>
          <Ionicons name="location-outline" size={13} color={jt.mute} />
          <T size={12} color={jt.mute} numberOfLines={1} style={styles.shrink}>
            {t.area}
            {t.distanceKm !== undefined ? ` · ${km(t.distanceKm)}` : ''}
          </T>
        </View>
      </View>
      <View style={styles.teamActions}>
        <Pressable onPress={() => onChallenge(t)} accessibilityRole="button" accessibilityLabel={`Challenge ${t.name}`} style={[styles.actBtn, styles.actPrimary]}>
          <T size={13} w={900} color={jt.lime}>
            Challenge
          </T>
        </Pressable>
        <Pressable onPress={() => onView(t)} accessibilityRole="button" accessibilityLabel={`View ${t.name}`} style={[styles.actBtn, styles.actGhost]}>
          <T size={13} w={800} color={jt.blue}>
            View Team
          </T>
        </Pressable>
      </View>
    </View>
  );
});

export function RowSkeleton({ horizontal, w = 260, h = 150 }: { horizontal?: boolean; w?: number; h?: number }) {
  return (
    <SkeletonGroup style={horizontal ? styles.skelRow : styles.skelCol}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} width={horizontal ? w : '100%'} height={h} r={22} />
      ))}
    </SkeletonGroup>
  );
}

/** Inline error with retry / empty state with an action. */
export function Notice({ text, action, onAction, tone = 'empty' }: { text: string; action?: string; onAction?: () => void; tone?: 'empty' | 'error' }) {
  return (
    <View style={styles.notice} accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined}>
      <T size={14.5} w={800} color={jt.ink} lh={20}>
        {text}
      </T>
      {action && (
        <Pressable onPress={onAction} accessibilityRole="button" style={[styles.noticeBtn, tone === 'error' ? styles.noticeBtnErr : null]}>
          <T size={13.5} w={900} color={tone === 'error' ? jt.lime : jt.ink}>
            {action}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const DATES: { label: string; v?: DateRange }[] = [
  { label: 'Any date', v: undefined },
  { label: 'Next 7 days', v: 'next7' },
  { label: 'This month', v: 'month' },
  { label: 'Past 30 days', v: 'past30' },
];

/**
 * Filters beside the search bar. Sport is multi-select and starts with the
 * player's interest sports ticked (`selectedSports`); Reset restores them.
 */
export function ChallengeFilters({
  visible,
  value,
  sports,
  selectedSports,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: ChallengeQuery;
  sports: string[];
  selectedSports: string[];
  onChange: (q: ChallengeQuery) => void;
  onClose: () => void;
}) {
  const toggle = (id: string) => onChange({ ...value, sports: selectedSports.includes(id) ? selectedSports.filter((x) => x !== id) : [...selectedSports, id] });
  return (
    <BottomSheet visible={visible} onClose={onClose} hideClose accessibilityLabel="Filters">
      <T size={13} w={800} em={0.24} color={jt.kicker} style={styles.kicker}>
        FILTERS
      </T>
      <T size={13} w={800} color={jt.ink}>
        Sport
      </T>
      <View style={styles.sportWrap}>
        {sports.map((id) => {
          const on = selectedSports.includes(id);
          const sp = catalogById(id);
          return (
            <Pressable key={id} onPress={() => toggle(id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={sp?.name ?? id} style={[styles.sportChip, on && styles.sportOn]}>
              {on ? <Ionicons name="checkmark" size={15} color={jt.ink} /> : sp && <CatalogGlyph icon={sp.icon} size={15} color={jt.ink} />}
              <T size={13.5} w={on ? 900 : 700} color={jt.ink}>
                {sp?.name ?? id}
              </T>
            </Pressable>
          );
        })}
      </View>
      <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
        Skill level
      </T>
      <ChoiceChips options={[{ label: 'Any', v: undefined as SkillLevel | undefined }, ...SKILL_LEVELS.map((l) => ({ label: l.label, v: l.id as SkillLevel | undefined }))]} value={value.level} onPick={(v) => onChange({ ...value, level: v })} />
      <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
        Date
      </T>
      <ChoiceChips options={DATES.map((d) => ({ label: d.label, v: d.v }))} value={value.date === 'any' ? undefined : value.date} onPick={(v) => onChange({ ...value, date: v })} />
      <T size={13} w={800} color={jt.ink} style={styles.fLabel}>
        Status
      </T>
      <ChoiceChips
        options={[
          { label: 'Any', v: undefined as ChallengeQuery['status'] },
          { label: 'Open', v: 'open' as ChallengeQuery['status'] },
          { label: 'Upcoming', v: 'upcoming' as ChallengeQuery['status'] },
          { label: 'Completed', v: 'completed' as ChallengeQuery['status'] },
        ]}
        value={value.status}
        onPick={(v) => onChange({ ...value, status: v })}
      />
      <View style={styles.foot}>
        <Pressable onPress={() => onChange({ q: value.q })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Reset filters to my sports" style={styles.reset}>
          <T size={14} w={800} color={jt.blue}>
            Reset
          </T>
        </Pressable>
        <Pressable onPress={onClose} accessibilityRole="button" style={styles.show}>
          <T size={15} w={900} color={jt.lime}>
            Show results
          </T>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  pressed: { opacity: 0.85 },
  badge: { alignItems: 'center', justifyContent: 'center' },
  levelTag: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 22, borderRadius: 11, paddingHorizontal: 8, alignSelf: 'flex-start' },
  card: { flexDirection: 'row', gap: 14, backgroundColor: jt.white, borderRadius: 22, padding: 14, boxShadow: `0px 6px 18px ${jt.shadow6}` },
  cardIcon: { width: 50, height: 50, borderRadius: 16, backgroundColor: jt.paleLime, alignItems: 'center', justifyContent: 'center' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  status: { height: 24, borderRadius: 12, paddingHorizontal: 10, justifyContent: 'center', alignSelf: 'flex-start' },
  recent: { width: 236, backgroundColor: jt.white, borderRadius: 22, padding: 14, gap: 12, boxShadow: `0px 6px 18px ${jt.shadow6}` },
  recentFull: { width: 'auto' },
  recentBody: { gap: 10 },
  recentTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sportDot: { width: 26, height: 26, borderRadius: 13, backgroundColor: jt.blue, alignItems: 'center', justifyContent: 'center' },
  vsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  rematch: { height: 40, borderRadius: 20, backgroundColor: jt.deep, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 'auto' },
  rematchPending: { backgroundColor: jt.cool },
  team: { width: 250, backgroundColor: jt.white, borderRadius: 22, padding: 14, gap: 12, boxShadow: `0px 6px 18px ${jt.shadow6}` },
  teamTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  teamMeta: { gap: 8 },
  loc: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  teamActions: { flexDirection: 'row', gap: 8, marginTop: 'auto' },
  actBtn: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actPrimary: { backgroundColor: jt.deep },
  actGhost: { backgroundColor: jt.cool },
  skelRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  skelCol: { gap: 12, paddingHorizontal: 20 },
  notice: { marginHorizontal: 20, backgroundColor: jt.white, borderRadius: 22, padding: 16, gap: 12, alignItems: 'flex-start' },
  noticeBtn: { height: 42, borderRadius: 21, backgroundColor: jt.lime, paddingHorizontal: 16, justifyContent: 'center' },
  noticeBtnErr: { backgroundColor: jt.deep },
  kicker: { marginTop: 4, marginBottom: 12 },
  sportWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  sportChip: { minHeight: 40, borderRadius: 20, backgroundColor: jt.cool, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
  sportOn: { backgroundColor: jt.lime },
  fLabel: { marginTop: 14 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 22 },
  reset: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  show: { flex: 1, height: 52, borderRadius: 26, backgroundColor: jt.deep, alignItems: 'center', justifyContent: 'center' },
});
