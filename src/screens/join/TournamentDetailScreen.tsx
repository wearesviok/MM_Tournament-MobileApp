import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { TileMap } from '@/components/map/TileMap';
import { catalogById } from '@/data/sportsCatalog';
import { useT } from '@/i18n';
import { PressScale, T } from '@/screens/onboarding/kit';
import { getTournament, isClosed, spotsLeft, type JoinTournamentItem } from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { useLoginGate } from '@/state/loginGate';
import { useToast } from '@/state/toast';
import { jt } from '@/theme';
import { dateSpan, feeUnitLabel, holdDeadline, inr, km, time12 } from './format';
import { LoadError } from './LoadError';
import { select } from './parts';
import { useResumePayment } from './useResumePayment';

type MCI = ComponentProps<typeof MaterialCommunityIcons>['name'];

function useNow(everyMs = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

const entryLabel = (t: JoinTournamentItem) => (t.entryMode === 'team' ? 'Team entry' : t.entryMode === 'solo' ? 'Solo entry' : 'Solo or team');

function InfoTile({ icon, label, value, lime }: { icon: MCI; label: string; value: string; lime?: boolean }) {
  return (
    <View style={[styles.info, lime && styles.infoLime]}>
      <View style={[styles.infoIcon, lime && styles.infoIconLime]}>
        <MaterialCommunityIcons name={icon} size={18} color={lime ? jt.lime : jt.blue} />
      </View>
      <T size={10.5} w={800} em={0.14} color={lime ? jt.deep : jt.mute} style={styles.mt10}>
        {label}
      </T>
      <T size={14.5} w={800} color={jt.ink} numberOfLines={2} style={styles.mt2}>
        {value}
      </T>
    </View>
  );
}

/** Tournament detail: blue hero with countdown, info grid, spots, prizes, venue, rules, sticky Register bar. */
export function TournamentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const j = useJoin();
  const { user } = useSession();
  const mine = j.upcoming?.find((u) => u.tournamentId === id);
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const now = useNow();
  const [t, setT] = useState<JoinTournamentItem | null | undefined>(undefined);
  const [saved, setSaved] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { t: tr } = useT();
  const payment = useResumePayment();
  const unpaid = mine?.status === 'payment-pending' && !mine.partnerInvite ? mine : undefined;

  useEffect(() => {
    let alive = true;
    getTournament(id, j.centre)
      .then((r) => {
        if (!alive) return;
        setT(r);
        setLoadFailed(false);
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [id, j.centre, j.version, attempt]);

  if (t === undefined && loadFailed)
    return (
      <LoadError
        text={tr('join.tournamentError')}
        onRetry={() => {
          setLoadFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  if (t === undefined)
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={jt.blue} />
      </View>
    );
  if (t === null)
    return (
      <View style={[styles.center, { paddingTop: insets.top, gap: 14 }]}>
        <T size={17} w={900} color={jt.ink}>
          This tournament isn&apos;t available.
        </T>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.ghostBtn}>
          <T size={14} w={900} color={jt.lime}>
            Go back
          </T>
        </Pressable>
      </View>
    );

  const sport = catalogById(t.sport);
  const left = spotsLeft(t);
  const closed = isClosed(t, now);
  const full = left === 0;
  const ms = Math.max(0, new Date(t.registrationClosesAt).getTime() - now);
  const dd = Math.floor(ms / 86400000);
  const hh = Math.floor((ms % 86400000) / 3600000);
  const mm = Math.floor((ms % 3600000) / 60000);
  const unitPlural = t.feeUnit === 'team' ? 'teams' : 'players';
  const more = Math.max(0, t.slotsFilled - t.registeredPreview.length);

  const directions = () => {
    const { lat, lng } = t.venue;
    const url = Platform.OS === 'ios' ? `maps://?daddr=${lat},${lng}&q=${encodeURIComponent(t.venue.name)}` : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
    Linking.openURL(url).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`));
  };
  const register = () => {
    select();
    requireAuth('joinTournament', () =>
      router.push({
        pathname: '/tournament/[id]/register',
        params: { id: t.id },
      }),
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} showsVerticalScrollIndicator={false}>
        {/* hero */}
        <View style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <View style={styles.heroRing} pointerEvents="none" />
          <View style={styles.heroTop}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.heroBtn}>
              <Ionicons name="chevron-back" size={22} color={jt.white} />
            </Pressable>
            <Pressable
              onPress={() =>
                requireAuth('save', () => {
                  select();
                  setSaved((s) => {
                    toast.show(s ? 'Removed from your list' : 'Saved to your list');
                    return !s;
                  });
                })
              }
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove from saved' : 'Save tournament'}
              accessibilityState={{ selected: saved }}
              style={styles.heroBtn}
            >
              <Ionicons name={saved ? 'heart' : 'heart-outline'} size={21} color={saved ? jt.lime : jt.white} />
            </Pressable>
          </View>
          <T size={30} w={900} color={jt.white} lh={31} style={styles.mt18} accessibilityRole="header">
            {t.name}
          </T>
          <T size={13} color={jt.white70} style={styles.mt8} numberOfLines={2}>
            by{' '}
            <T size={13} w={800} color={jt.white}>
              {t.organiser.name}
            </T>
            {t.organiser.verified ? ' · Verified organiser' : ''}
          </T>
          <View style={styles.tags}>
            <View style={[styles.tag, { backgroundColor: jt.lime }]}>
              <T size={11} w={800} color={jt.ink} upper>
                {sport?.name ?? t.sport}
              </T>
            </View>
            <View style={[styles.tag, { backgroundColor: jt.white14 }]}>
              <T size={11} w={800} color={jt.white} upper>
                {t.level}
              </T>
            </View>
            <View style={[styles.tag, { backgroundColor: jt.white14 }]}>
              <T size={11} w={800} color={jt.white} upper>
                {entryLabel(t)}
              </T>
            </View>
            {mine && !unpaid && (
              <View style={[styles.tag, { backgroundColor: jt.lime }]}>
                <T size={11} w={900} color={jt.ink} upper>
                  ✓ Registered
                </T>
              </View>
            )}
          </View>
          <View style={styles.countdown} accessibilityLabel={closed ? 'Registration closed' : `Registration closes in ${dd} days ${hh} hours ${mm} minutes`}>
            {closed ? (
              <T size={15} w={900} color={jt.lime}>
                Registration closed
              </T>
            ) : (
              <>
                <T size={11} w={800} em={0.14} color={jt.white65} lh={15} style={styles.flex}>
                  {'REGISTRATION\nCLOSES IN'}
                </T>
                {[
                  [dd, 'DD'],
                  [hh, 'HRS'],
                  [mm, 'MIN'],
                ].map(([v, l]) => (
                  <View key={l} style={styles.cBox}>
                    <T size={17} w={900} color={jt.lime} maxFontSizeMultiplier={1}>
                      {String(v).padStart(2, '0')}
                    </T>
                    <T size={9} w={700} color={jt.white60} maxFontSizeMultiplier={1}>
                      {l}
                    </T>
                  </View>
                ))}
              </>
            )}
          </View>
        </View>

        {/* info grid */}
        <View style={styles.grid}>
          <InfoTile icon="calendar-blank-outline" label="DATE" value={`${dateSpan(t)} · ${time12(t.startTime)}`} />
          <InfoTile icon="tournament" label="FORMAT" value={t.format} />
          <InfoTile
            icon="account-group-outline"
            label="SQUAD SIZE"
            value={t.squadMin === t.squadMax ? `${t.squadMin} player${t.squadMin > 1 ? 's' : ''}` : `${t.squadMin}–${t.squadMax} players`}
          />
          <InfoTile icon="trophy-outline" label="PRIZE POOL" value={inr(t.prizePool)} lime />
        </View>

        {/* spots */}
        <View style={styles.section}>
          <T size={16} w={900} color={jt.deep} accessibilityRole="header">
            Spots
          </T>
          <View style={styles.spots}>
            <View style={styles.between}>
              <T size={22} w={900} color={left <= 2 ? jt.danger : jt.ink}>
                {full ? 'Full' : `${left} left`}
              </T>
              <T size={12.5} color={jt.mute}>
                {t.slotsFilled} of {t.slotsTotal} {unitPlural} registered
              </T>
            </View>
            <View style={styles.bar}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${(t.slotsFilled / t.slotsTotal) * 100}%`,
                    backgroundColor: left <= 2 ? jt.dangerBar : jt.blue,
                  },
                ]}
              />
            </View>
            <View style={styles.avRow}>
              {t.registeredPreview.map((p, i) => (
                <View key={`${p.initials}-${i}`} style={[styles.av, { backgroundColor: p.color, marginLeft: i ? -10 : 0 }]}>
                  <T size={10} w={900} color={jt.white} maxFontSizeMultiplier={1}>
                    {p.initials}
                  </T>
                </View>
              ))}
              {more > 0 && (
                <T size={12.5} w={700} color={jt.mute} style={styles.ml8}>
                  +{more} more {unitPlural}
                </T>
              )}
            </View>
          </View>
        </View>

        {/* prizes */}
        <View style={styles.section}>
          <T size={16} w={900} color={jt.deep} accessibilityRole="header">
            Prizes
          </T>
          <View style={styles.prizes}>
            {(['Winner', 'Runner-up', '3rd'] as const).map((label, i) => (
              <View key={label} style={[styles.prize, i === 0 && styles.prizeWin]}>
                <T size={11} w={800} em={0.1} color={i === 0 ? jt.white70 : jt.mute} upper>
                  {label}
                </T>
                <T size={i === 0 ? 18 : 16} w={900} color={i === 0 ? jt.lime : jt.ink} numberOfLines={1}>
                  {inr(t.prizeSplit[i]!)}
                </T>
              </View>
            ))}
          </View>
        </View>

        {/* venue */}
        <View style={styles.section}>
          <T size={16} w={900} color={jt.deep} accessibilityRole="header">
            Venue
          </T>
          <View style={styles.venue}>
            <View style={styles.thumb} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <TileMap center={t.venue} zoom={14} width={64} height={64} attribution={false} />
              <View style={styles.thumbPin} />
            </View>
            <View style={styles.flex}>
              <T size={15} w={900} color={jt.ink} numberOfLines={1}>
                {t.venue.name}
              </T>
              <T size={12.5} color={jt.mute} numberOfLines={1}>
                {t.venue.area}, Kochi · {km(t.distanceKm)}
              </T>
            </View>
            <Pressable onPress={directions} accessibilityRole="button" accessibilityLabel={`Directions to ${t.venue.name}`} style={styles.dirBtn}>
              <MaterialCommunityIcons name="directions" size={16} color={jt.blue} />
              <T size={13} w={800} color={jt.blue}>
                Directions
              </T>
            </Pressable>
          </View>
        </View>

        {/* rules */}
        <View style={styles.section}>
          <T size={16} w={900} color={jt.deep} accessibilityRole="header">
            Key rules
          </T>
          <View style={styles.rules}>
            {t.rules.map((r) => (
              <View key={r} style={styles.rule}>
                <View style={styles.bullet} />
                <T size={14} color={jt.ink} lh={20} style={styles.flex}>
                  {r}
                </T>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* sticky register bar */}
      <View style={[styles.sticky, { paddingBottom: insets.bottom + 16 }]}>
        <Svg style={styles.fade} width="100%" height={40} pointerEvents="none">
          <Defs>
            <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={jt.white} stopOpacity={0} />
              <Stop offset="1" stopColor={jt.white} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={40} fill="url(#fade)" />
        </Svg>
        {unpaid ? (
          <>
            <View style={styles.shrink}>
              <T size={10.5} w={800} em={0.14} color={jt.danger} numberOfLines={1}>
                {tr('join.paymentPending').toUpperCase()}
              </T>
              <T size={13} w={700} color={jt.ink} numberOfLines={2}>
                {holdDeadline(unpaid.holdExpiresAt) ? tr('join.payBy', { when: holdDeadline(unpaid.holdExpiresAt)! }) : (unpaid.teamName ?? user?.name ?? 'You')}
              </T>
            </View>
            <PressScale
              scale={0.97}
              onPress={async () => {
                const reg = await payment.resume({ ...unpaid, tournament: t });
                if (reg) router.push({ pathname: '/registered/[id]', params: { id: reg.registrationId } });
              }}
              disabled={payment.busyId === unpaid.registrationId}
              accessibilityRole="button"
              accessibilityLabel={tr('join.payNowA11y', { name: t.name })}
              accessibilityState={{ busy: payment.busyId === unpaid.registrationId }}
              wrapStyle={styles.flex}
              style={[styles.cta, styles.ctaDeep]}
            >
              <T size={16} w={900} color={jt.lime} em={0.06}>
                {payment.busyId === unpaid.registrationId ? tr('join.paying') : tr('join.payNow')}
              </T>
            </PressScale>
          </>
        ) : mine ? (
          <>
            <View style={styles.shrink}>
              <T size={10.5} w={800} em={0.14} color={jt.mute}>
                {"YOU'RE IN"}
              </T>
              <T size={18} w={900} color={jt.ink} numberOfLines={1}>
                {mine.teamName ?? user?.name ?? 'You'}
              </T>
            </View>
            <PressScale
              scale={0.97}
              onPress={() =>
                router.push({
                  pathname: '/registered/[id]',
                  params: { id: mine.registrationId, ticket: '1' },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="View ticket"
              wrapStyle={styles.flex}
              style={[styles.cta, styles.ctaDeep]}
            >
              <T size={16} w={900} color={jt.lime} em={0.06}>
                VIEW TICKET
              </T>
            </PressScale>
          </>
        ) : (
          <>
            <View>
              <T size={10.5} w={800} em={0.14} color={jt.mute}>
                ENTRY FEE
              </T>
              <T size={24} w={900} color={jt.ink} numberOfLines={1}>
                {inr(t.fee)}
                <T size={13} w={700} color={jt.mute}>
                  /{feeUnitLabel(t.feeUnit)}
                </T>
              </T>
            </View>
            <PressScale
              scale={0.97}
              onPress={register}
              disabled={full || closed}
              accessibilityRole="button"
              accessibilityLabel={full ? 'Full' : closed ? 'Registration closed' : 'Register'}
              wrapStyle={styles.flex}
              style={styles.cta}
            >
              <T size={16} w={900} color={jt.ink} em={0.06}>
                {full ? 'FULL' : closed ? 'CLOSED' : 'REGISTER →'}
              </T>
            </PressScale>
          </>
        )}
      </View>
      {payment.sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.white },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: jt.white,
  },
  ghostBtn: {
    height: 44,
    borderRadius: 22,
    backgroundColor: jt.deep,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  flex: { flex: 1, minWidth: 0 },
  mt2: { marginTop: 2 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
  mt18: { marginTop: 18 },
  ml8: { marginLeft: 8 },
  between: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  hero: {
    backgroundColor: jt.blue,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    paddingHorizontal: 20,
    paddingBottom: 26,
    overflow: 'hidden',
  },
  heroRing: {
    position: 'absolute',
    right: -90,
    top: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 30,
    borderColor: jt.lime10,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  heroBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: jt.white14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 },
  tag: {
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  countdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  cBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: jt.white12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  info: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: jt.cool,
    borderRadius: 18,
    padding: 14,
  },
  infoLime: { backgroundColor: jt.lime },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: jt.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoIconLime: { backgroundColor: jt.deep },
  section: { paddingHorizontal: 20, paddingTop: 22, gap: 10 },
  spots: {
    borderWidth: 1.5,
    borderColor: jt.line,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  bar: {
    height: 8,
    borderRadius: 4,
    backgroundColor: jt.line,
    overflow: 'hidden',
  },
  barFill: { height: 8, borderRadius: 4 },
  avRow: { flexDirection: 'row', alignItems: 'center' },
  av: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: jt.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prizes: { flexDirection: 'row', gap: 8 },
  prize: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: jt.cool,
    padding: 12,
    gap: 4,
  },
  prizeWin: { backgroundColor: jt.deep },
  venue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: jt.cool,
    borderRadius: 18,
    padding: 12,
  },
  thumb: { width: 64, height: 64, borderRadius: 14, overflow: 'hidden' },
  thumbPin: {
    position: 'absolute',
    left: 26,
    top: 26,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: jt.ink,
    borderWidth: 2.5,
    borderColor: jt.white,
  },
  dirBtn: {
    height: 40,
    borderRadius: 20,
    backgroundColor: jt.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  rules: { gap: 10 },
  rule: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  bullet: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: jt.blue,
    marginTop: 7,
  },
  sticky: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: jt.white,
  },
  fade: { position: 'absolute', left: 0, right: 0, top: -40 },
  cta: {
    height: 60,
    borderRadius: 30,
    backgroundColor: jt.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaDeep: { backgroundColor: jt.deep },
  shrink: { flexShrink: 1, maxWidth: '45%' },
});
