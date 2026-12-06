import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { catalogById } from '@/data/sportsCatalog';
import { useT } from '@/i18n';
import { CatalogGlyph, PressScale, T } from '@/screens/onboarding/kit';
import type { CompletedEntry, UpcomingEntry } from '@/services/tournaments';
import { jt } from '@/theme';
import { dayLabel, holdDeadline, inr, km, parseDay, time12, toDay } from './format';
import { regView } from './regView';

/** "Today" / "Tomorrow" / "In 3 days" until a yyyy-mm-dd date. */
export function relDays(d: string) {
  const n = Math.round((parseDay(d).getTime() - parseDay(toDay(new Date())).getTime()) / 86400000);
  return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
}

/** "₹30k" short form. */
const shortInr = (n: number) => (n >= 1000 ? `₹${Math.round(n / 1000)}k` : inr(n));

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
  const label = regView(e).pill;
  const [style, color] =
    e.status === 'partner-pending' || e.status === 'waitlisted' || e.status === 'payment-pending'
      ? [styles.stWait, jt.ink]
      : e.status === 'cancelled'
        ? [styles.stGrey, jt.mute]
        : [styles.stOk, jt.ink];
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
  onAccept,
  accepting,
  onPay,
  paying,
}: {
  e: UpcomingEntry;
  userName: string;
  onOpen: (e: UpcomingEntry) => void;
  onTicket: (e: UpcomingEntry) => void;
  onInvite: (e: UpcomingEntry) => void;
  /** Accept a doubles partner invite (rows with `partnerInvite`). */
  onAccept?: (e: UpcomingEntry) => void;
  accepting?: boolean;
  /** Pay for an unpaid hold or waitlist offer (rows with status `payment-pending`). */
  onPay?: (e: UpcomingEntry) => void;
  paying?: boolean;
}) {
  const t = e.tournament;
  const sport = catalogById(t.sport);
  const isTeam = e.mode === 'team';
  const who = isTeam ? e.teamName : e.playerName === 'You' || !e.playerName ? userName : e.playerName;
  const { t: tr } = useT();
  const unpaid = e.status === 'payment-pending';
  const deadline = unpaid ? holdDeadline(e.holdExpiresAt) : null;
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
      {e.partnerInvite && onAccept && (
        <View style={styles.inviteRow}>
          <T size={13} w={700} color={jt.ink} lh={18} style={styles.flex}>
            {e.playerName ?? 'A player'} invited you as doubles partner
          </T>
          <Pressable
            onPress={() => onAccept(e)}
            disabled={accepting}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!accepting, busy: !!accepting }}
            accessibilityLabel={`Accept doubles invite from ${e.playerName ?? 'a player'} for ${t.name}`}
            style={[styles.acceptBtn, accepting && styles.dim]}
          >
            <T size={12.5} w={900} em={0.06} color={jt.ink}>
              {accepting ? 'ACCEPTING…' : 'ACCEPT'}
            </T>
          </Pressable>
        </View>
      )}
      {unpaid && deadline && (
        <T size={12.5} w={700} color={jt.danger} lh={17}>
          {tr('join.payBy', { when: deadline })}
        </T>
      )}
      <View style={styles.bottom}>
        <View style={styles.shrink}>
          <StatusPill e={e} onInvite={() => onInvite(e)} />
        </View>
        {unpaid && onPay ? (
          <Pressable
            onPress={() => onPay(e)}
            disabled={paying}
            accessibilityRole="button"
            accessibilityState={{ disabled: !!paying, busy: !!paying }}
            accessibilityLabel={tr('join.payNowA11y', { name: t.name })}
            style={[styles.payBtn, paying && styles.dim]}
          >
            <T size={12.5} w={900} em={0.06} color={jt.ink}>
              {paying ? tr('join.paying') : tr('join.payNow')}
            </T>
          </Pressable>
        ) : (
          <Pressable onPress={() => onTicket(e)} accessibilityRole="button" accessibilityLabel={`View ticket for ${t.name}`} style={styles.ticketBtn}>
            <T size={12.5} w={900} em={0.06} color={jt.lime}>
              VIEW TICKET
            </T>
          </Pressable>
        )}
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
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: jt.cool },
  acceptBtn: { height: 36, borderRadius: 18, backgroundColor: jt.lime, paddingHorizontal: 16, justifyContent: 'center' },
  dim: { opacity: 0.5 },
  payBtn: { height: 36, borderRadius: 18, backgroundColor: jt.lime, paddingHorizontal: 14, justifyContent: 'center' },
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
