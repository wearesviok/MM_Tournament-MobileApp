import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { catalogById } from '@/data/sportsCatalog';
import { CatalogGlyph, PressScale, T } from '@/screens/onboarding/kit';
import type { CompletedEntry, UpcomingEntry } from '@/services/tournaments';
import { jt } from '@/theme';
import { dayLabel, inr, km, parseDay, time12, toDay } from './format';

/** "Today" / "Tomorrow" / "In 3 days" until a yyyy-mm-dd date. */
export function relDays(d: string) {
  const n = Math.round((parseDay(d).getTime() - parseDay(toDay(new Date())).getTime()) / 86400000);
  return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
}

/** "₹30k" short form. */
const shortInr = (n: number) => (n >= 1000 ? `₹${Math.round(n / 1000)}k` : inr(n));

/**
 * Join | My tournaments as two tiles (same look as the old Range / Date tiles):
 * icon square, small label, bold value. Selected = lime border + lime tick.
 */
export function SegTabs({ tab, count, onChange }: { tab: 'join' | 'my'; count: number; onChange: (t: 'join' | 'my') => void }) {
  const narrow = useWindowDimensions().width < 400;
  const tiles = [
    { id: 'join' as const, label: 'Find & enter', value: 'Join', icon: 'trophy-outline' as const, square: styles.sqDeep, iconColor: jt.lime },
    { id: 'my' as const, label: 'Registered', value: count ? `${count} upcoming` : 'My tickets', icon: 'ticket-confirmation-outline' as const, square: styles.sqLime, iconColor: jt.ink },
  ];
  return (
    <View style={styles.seg} accessibilityRole="tablist">
      {tiles.map((t) => {
        const on = tab === t.id;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.id === 'join' ? 'Join' : `My tournaments${count ? `, ${count} upcoming` : ''}`}
            style={({ pressed }) => [styles.segTile, narrow && styles.segTileNarrow, on && styles.segOn, pressed && styles.segPressed]}
          >
            <View style={[styles.segSq, narrow && styles.sqNarrow, t.square]}>
              <MaterialCommunityIcons name={t.icon} size={narrow ? 19 : 21} color={t.iconColor} />
            </View>
            <View style={styles.flex}>
              <T size={12.5} w={600} color={jt.white65} numberOfLines={1}>
                {t.label}
              </T>
              <T size={narrow ? 15 : 17} w={900} color={jt.white} numberOfLines={1}>
                {t.value}
              </T>
            </View>
            {on ? (
              // Narrow phones: the lime border alone marks the selected tile (room for "2 upcoming").
              !narrow && (
                <View style={styles.segTick}>
                  <Ionicons name="checkmark" size={13} color={jt.ink} />
                </View>
              )
            ) : (
              <Ionicons name="chevron-forward" size={narrow ? 18 : 20} color={jt.lime} />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pale-lime "You're in n upcoming" strip on the Join tab. */
export function UpNext({ list, onPress }: { list: UpcomingEntry[]; onPress: () => void }) {
  const next = list[0]!;
  return (
    <PressScale
      scale={0.98}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`You're in ${list.length} upcoming tournaments. Next: ${next.tournament.name}, ${relDays(next.tournament.startDate)}`}
      wrapStyle={styles.upWrap}
      style={styles.up}
    >
      <View style={styles.upIcon}>
        <MaterialCommunityIcons name="ticket-confirmation-outline" size={21} color={jt.lime} />
      </View>
      <View style={styles.flex}>
        <T size={14} w={900} color={jt.ink} numberOfLines={1}>
          You&apos;re in {list.length} upcoming tournament{list.length > 1 ? 's' : ''}
        </T>
        <T size={12.5} color={jt.ink75} numberOfLines={1}>
          Next: {next.tournament.name} · {relDays(next.tournament.startDate)}
        </T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={jt.ink} />
    </PressScale>
  );
}

export function SubTabs({
  sub,
  upcoming,
  completed,
  onChange,
}: {
  sub: 'upcoming' | 'completed';
  upcoming: number;
  completed: number;
  onChange: (s: 'upcoming' | 'completed') => void;
}) {
  return (
    <View style={styles.subRow} accessibilityRole="tablist">
      {(
        [
          ['upcoming', 'Upcoming', upcoming],
          ['completed', 'Completed', completed],
        ] as const
      ).map(([id, label, n]) => {
        const on = sub === id;
        return (
          <Pressable
            key={id}
            onPress={() => onChange(id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label}, ${n}`}
            style={[styles.subBtn, on && styles.subOn]}
          >
            <T size={13.5} w={800} color={on ? jt.white : jt.mute}>
              {label}{' '}
              <T size={13.5} w={800} color={on ? jt.white : jt.mute} style={styles.dim60}>
                {n}
              </T>
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function StatusPill({ e, onInvite }: { e: UpcomingEntry; onInvite: () => void }) {
  if (e.status === 'squad-short')
    return (
      <Pressable
        onPress={onInvite}
        accessibilityRole="button"
        accessibilityLabel={`Squad ${e.playersCount} of ${e.squadMin}. Invite players`}
        style={[styles.status, styles.stShort]}
      >
        <T size={12} w={800} color={jt.danger} numberOfLines={1}>
          Squad {e.playersCount}/{e.squadMin} · invite players
        </T>
      </Pressable>
    );
  const [label, style, color] =
    e.status === 'partner-pending'
      ? ['Partner invite pending', styles.stWait, jt.ink]
      : e.status === 'waitlisted'
        ? ['Waitlisted', styles.stWait, jt.ink]
        : e.status === 'cancelled'
          ? [`Cancelled — refund ${inr(e.refund ?? e.amount)}`, styles.stGrey, jt.mute]
          : ['✓ Confirmed', styles.stOk, jt.ink];
  return (
    <View style={[styles.status, style]}>
      <T size={12} w={800} color={color} numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

/** Upcoming registration card. */
export const UpcomingCard = memo(function UpcomingCard({
  e,
  userName,
  onOpen,
  onTicket,
  onInvite,
}: {
  e: UpcomingEntry;
  userName: string;
  onOpen: (e: UpcomingEntry) => void;
  onTicket: (e: UpcomingEntry) => void;
  onInvite: (e: UpcomingEntry) => void;
}) {
  const t = e.tournament;
  const sport = catalogById(t.sport);
  const isTeam = e.mode === 'team';
  const who = isTeam ? e.teamName : e.playerName === 'You' || !e.playerName ? userName : e.playerName;
  return (
    // Card = a tappable summary (→ detail) + a separate action row (no nested buttons).
    <View style={[styles.cardWrap, styles.card]}>
      <Pressable
        onPress={() => onOpen(e)}
        accessibilityRole="button"
        accessibilityLabel={`${t.name}. ${relDays(t.startDate)}. ${dayLabel(t.startDate)}, ${time12(t.startTime)}. ${who}. ${e.registrationId}`}
        style={({ pressed }) => [styles.cardBody, pressed && styles.pressed]}
      >
        <View style={styles.top}>
          <View style={styles.sq}>{sport && <CatalogGlyph icon={sport.icon} size={26} color={jt.lime} />}</View>
          <View style={styles.flex}>
            <T size={16} w={900} color={jt.ink} numberOfLines={2} lh={20}>
              {t.name}
            </T>
            <T size={12.5} color={jt.mute} numberOfLines={1} style={styles.mt4}>
              {dayLabel(t.startDate)} · {time12(t.startTime)}
            </T>
            <T size={12.5} color={jt.mute} numberOfLines={1}>
              {t.venue.name} · {km(t.distanceKm)}
            </T>
          </View>
          <View style={styles.when}>
            <T size={12} w={900} color={jt.ink} numberOfLines={1}>
              {relDays(t.startDate)}
            </T>
          </View>
        </View>
        <View style={styles.band}>
          <View style={styles.flex}>
            <T size={10} w={800} em={0.14} color={jt.mute}>
              {isTeam ? 'TEAM' : 'PLAYER'}
            </T>
            <T size={13.5} w={800} color={jt.ink} numberOfLines={1}>
              {who}
              {e.partnerName ? ` + ${e.partnerName.split(' ')[0]}` : ''}
            </T>
          </View>
          <View style={styles.flex}>
            <T size={10} w={800} em={0.14} color={jt.mute}>
              REGISTRATION ID
            </T>
            <T size={13.5} w={800} color={jt.ink} numberOfLines={1}>
              {e.registrationId}
            </T>
          </View>
        </View>
      </Pressable>
      <View style={styles.bottom}>
        <View style={styles.shrink}>
          <StatusPill e={e} onInvite={() => onInvite(e)} />
        </View>
        <Pressable onPress={() => onTicket(e)} accessibilityRole="button" accessibilityLabel={`View ticket for ${t.name}`} style={styles.ticketBtn}>
          <T size={12.5} w={900} em={0.06} color={jt.lime}>
            VIEW TICKET
          </T>
        </Pressable>
      </View>
    </View>
  );
});

/** Blue stats bar: PLAYED · TITLES · PODIUMS · WON. */
export function StatsBar({ stats }: { stats: { played: number; titles: number; podiums: number; won: number } }) {
  const cols: [string, string][] = [
    ['PLAYED', String(stats.played)],
    ['TITLES', String(stats.titles)],
    ['PODIUMS', String(stats.podiums)],
    ['WON', shortInr(stats.won)],
  ];
  return (
    <View style={styles.stats}>
      {cols.map(([l, v], i) => (
        <View key={l} style={[styles.stat, i > 0 && styles.statDiv]} accessibilityLabel={`${l.toLowerCase()} ${v}`}>
          <T size={22} w={900} color={jt.lime} numberOfLines={1}>
            {v}
          </T>
          <T size={10.5} w={800} em={0.1} color={jt.white70}>
            {l}
          </T>
        </View>
      ))}
    </View>
  );
}

function Medal({ r }: { r: CompletedEntry['result'] }) {
  if (r.place === 1)
    return (
      <View style={[styles.medal, { backgroundColor: jt.lime }]}>
        <MaterialCommunityIcons name="trophy" size={24} color={jt.ink} />
      </View>
    );
  const [bg, fg] = r.place === 2 ? [jt.deep, jt.lime] : r.place === 3 ? [jt.paleLime, jt.ink] : [jt.cool, jt.mute];
  return (
    <View style={[styles.medal, { backgroundColor: bg }]}>
      <T size={r.place ? 20 : 13} w={900} color={fg} maxFontSizeMultiplier={1}>
        {r.short}
      </T>
    </View>
  );
}

const fmtLong = (d: string) => {
  const x = parseDay(d);
  return `${x.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getMonth()]} ${x.getFullYear()}`;
};

/** Completed result card with medal. */
export const ResultCard = memo(function ResultCard({ c, userName, onPress }: { c: CompletedEntry; userName: string; onPress: (c: CompletedEntry) => void }) {
  const who = c.teamName ?? (c.playerName === 'You' || !c.playerName ? userName : c.playerName);
  return (
    <PressScale
      scale={0.98}
      onPress={() => onPress(c)}
      accessibilityRole="button"
      accessibilityLabel={`${c.result.label.toLowerCase()}: ${c.tournament.name}. ${c.result.summary}`}
      wrapStyle={styles.cardWrap}
      style={styles.result}
    >
      <Medal r={c.result} />
      <View style={styles.flex}>
        <T size={11} w={900} em={0.14} color={jt.blue}>
          {c.result.label}
        </T>
        <T size={15} w={900} color={jt.ink} numberOfLines={2} lh={19}>
          {c.tournament.name}
        </T>
        <T size={12} color={jt.mute} numberOfLines={1} style={styles.mt2}>
          {fmtLong(c.tournament.endDate)} · {who}
        </T>
        <T size={12} color={jt.mute} numberOfLines={1}>
          {c.result.summary}
        </T>
        {c.result.prizeWon > 0 && (
          <View style={styles.won}>
            <T size={12} w={900} color={jt.ink}>
              Won {inr(c.result.prizeWon)}
            </T>
          </View>
        )}
      </View>
      <Ionicons name="chevron-forward" size={18} color={jt.mute} />
    </PressScale>
  );
});

export function EmptyMy({ text, cta, onCta }: { text: string; cta?: string; onCta?: () => void }) {
  return (
    <View style={styles.empty}>
      <T size={15} w={800} color={jt.ink} lh={21}>
        {text}
      </T>
      {cta && (
        <Pressable onPress={onCta} accessibilityRole="button" style={styles.emptyBtn}>
          <T size={14} w={900} color={jt.ink}>
            {cta}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  mt2: { marginTop: 2 },
  mt4: { marginTop: 4 },
  dim60: { opacity: 0.6 },
  seg: { flexDirection: 'row', gap: 10, marginTop: 18 },
  segTile: {
    flex: 1,
    height: 72,
    borderRadius: 20,
    backgroundColor: jt.white10,
    borderWidth: 1,
    borderColor: jt.white16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: 12,
  },
  segTileNarrow: { gap: 7, paddingLeft: 8, paddingRight: 8 },
  segOn: { backgroundColor: jt.white18, borderWidth: 2, borderColor: jt.lime },
  segPressed: { backgroundColor: jt.white18 },
  segSq: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sqNarrow: { width: 36, height: 36 },
  sqDeep: { backgroundColor: jt.deep, borderWidth: 1.5, borderColor: jt.lime35 },
  sqLime: { backgroundColor: jt.lime },
  segTick: { width: 20, height: 20, borderRadius: 10, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  upWrap: { marginHorizontal: 20, marginTop: 22 },
  up: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.paleLime, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 14 },
  upIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: jt.deep, alignItems: 'center', justifyContent: 'center' },
  subRow: { flexDirection: 'row', gap: 8, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 14 },
  subBtn: { height: 40, borderRadius: 20, backgroundColor: jt.white, borderWidth: 1.5, borderColor: jt.line, paddingHorizontal: 16, justifyContent: 'center' },
  subOn: { backgroundColor: jt.ink, borderColor: jt.ink },
  cardWrap: { marginHorizontal: 20, marginBottom: 12 },
  card: { backgroundColor: jt.white, borderRadius: 24, padding: 16, gap: 14, boxShadow: `0px 6px 18px ${jt.shadow6}` },
  cardBody: { gap: 14 },
  pressed: { opacity: 0.85 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  sq: { width: 50, height: 50, borderRadius: 16, backgroundColor: jt.blue, alignItems: 'center', justifyContent: 'center' },
  when: { height: 28, borderRadius: 14, backgroundColor: jt.lime, paddingHorizontal: 10, justifyContent: 'center' },
  band: { flexDirection: 'row', gap: 12, backgroundColor: jt.cool, borderRadius: 14, padding: 12 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  status: { height: 32, borderRadius: 16, paddingHorizontal: 12, justifyContent: 'center' },
  stOk: { backgroundColor: jt.paleLime },
  stShort: { backgroundColor: jt.dangerTint },
  stWait: { backgroundColor: jt.cool },
  stGrey: { backgroundColor: jt.line },
  ticketBtn: { height: 36, borderRadius: 18, backgroundColor: jt.deep, paddingHorizontal: 14, justifyContent: 'center' },
  stats: { flexDirection: 'row', backgroundColor: jt.blue, borderRadius: 24, paddingVertical: 16, marginHorizontal: 20, marginBottom: 14 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statDiv: { borderLeftWidth: 1, borderLeftColor: jt.white14 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.white, borderRadius: 22, padding: 14, boxShadow: `0px 6px 18px ${jt.shadow6}` },
  medal: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  won: { alignSelf: 'flex-start', height: 26, borderRadius: 13, backgroundColor: jt.lime, paddingHorizontal: 10, justifyContent: 'center', marginTop: 6 },
  empty: { marginHorizontal: 20, borderRadius: 24, backgroundColor: jt.white, padding: 18, gap: 14, alignItems: 'flex-start' },
  emptyBtn: { height: 44, borderRadius: 22, backgroundColor: jt.lime, paddingHorizontal: 18, justifyContent: 'center' },
});
