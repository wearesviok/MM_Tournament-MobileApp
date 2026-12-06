import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { catalogById } from '@/data/sportsCatalog';
import { useT } from '@/i18n';
import { PressScale, T } from '@/screens/onboarding/kit';
import { getRegistration, getTournament, type JoinTournamentItem, type Registration } from '@/services/tournaments';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { jt } from '@/theme';
import { dateSpan, feeUnitLabel, inr, reportBy, startAt } from './format';
import { LoadError } from './LoadError';
import { regView } from './regView';

/** "You're registered": pop-in check, ticket card, calendar + share, View my tournaments. */
export function RegisteredScreen() {
  const { id, ticket } = useLocalSearchParams<{
    id: string;
    ticket?: string;
  }>();
  const isTicket = ticket === '1';
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const toast = useToast();
  const { user } = useSession();
  const [reg, setReg] = useState<Registration | null>(null);
  const [t, setT] = useState<JoinTournamentItem | null>(null);
  const [failed, setFailed] = useState<null | 'error' | 'gone'>(null);
  const [attempt, setAttempt] = useState(0);
  const { t: tr } = useT();
  const pop = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const r = await getRegistration(id);
        if (!alive) return;
        if (!r) return setFailed('gone');
        setReg(r);
        const tour = await getTournament(r.tournamentId);
        if (!alive) return;
        if (!tour) return setFailed('gone');
        setT(tour);
      } catch {
        if (alive) setFailed('error');
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, attempt]);
  useEffect(() => {
    if (!t) return;
    if (!isTicket && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    pop.value = reduced ? withTiming(1, { duration: 200 }) : withSpring(1, { duration: 500, dampingRatio: 0.55 });
    rise.value = withDelay(
      reduced ? 0 : 150,
      withTiming(1, {
        duration: reduced ? 200 : 600,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [t, pop, rise, reduced, isTicket]);

  const popStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.value * 2),
    transform: [{ scale: 0.4 + 0.6 * pop.value }],
  }));
  const riseStyle = useAnimatedStyle(() => ({
    opacity: rise.value,
    transform: [{ translateY: (1 - rise.value) * 60 }],
  }));

  if (failed === 'gone') return <LoadError dark text={tr('join.registrationGone')} />;
  if (failed === 'error')
    return (
      <LoadError
        dark
        text={tr('join.registrationError')}
        onRetry={() => {
          setFailed(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  if (!reg || !t)
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={jt.lime} />
      </View>
    );

  const sport = catalogById(t.sport);
  const team = reg.mode === 'team';
  const start = startAt(t);
  const report = new Date(start.getTime() - t.reportMinutesBefore * 60000);

  const addToCalendar = async () => {
    if (Platform.OS === 'web') {
      toast.show('Add to calendar works in the phone app');
      return;
    }
    try {
      await createEventInCalendarAsync({
        title: `${t.name} (report by ${reportBy(t)})`,
        startDate: report,
        endDate: new Date(start.getTime() + 4 * 3600000),
        location: `${t.venue.name}, ${t.venue.area}, Kochi`,
        notes: `Registration ID ${reg.registrationId}. Report ${t.reportMinutesBefore} min before the ${reportBy(t)} start.`,
      });
    } catch {
      toast.show("Couldn't open your calendar");
    }
  };
  const share = () =>
    Share.share({
      message: `${reg.status === 'waitlisted' ? "I'm on the waitlist for" : "I'm in!"} ${t.name}\n${dateSpan(t)} · report by ${reportBy(t)}\n${t.venue.name}, ${t.venue.area}\nRegistration ${reg.registrationId}\nJoin on Mera Maidaan: https://meramaidaan.app/t/${t.id}`,
    }).catch(() => {});

  // Tournaments → My Tournaments › Upcoming (stack reset so Back can't return to payment).
  const done = () => {
    router.dismissAll();
    router.replace('/(tabs)/tournaments');
    router.push({ pathname: '/my-tournaments', params: { sub: 'upcoming' } });
  };
  const n = Math.round((new Date(t.startDate + 'T00:00:00').getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
  const view = regView(reg, isTicket);
  const heading = reg.status === 'payment-pending' ? 'Almost there' : view.waitlisted && !isTicket ? "You're on the list" : isTicket ? (n <= 0 ? 'Today!' : n === 1 ? 'Tomorrow!' : `In ${n} days!`) : 'See you on the field!';
  const who = reg.teamName ?? (reg.playerName === 'You' || !reg.playerName ? (user?.name ?? 'You') : reg.playerName);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 20 }]} showsVerticalScrollIndicator={false}>
        {isTicket && (
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={[styles.back, { top: insets.top + 10 }]}>
            <Ionicons name="chevron-back" size={22} color={jt.white} />
          </Pressable>
        )}
        <Animated.View style={[styles.check, popStyle]}>
          <Ionicons name={isTicket ? 'ticket-outline' : 'checkmark'} size={isTicket ? 44 : 50} color={jt.ink} />
        </Animated.View>
        <T size={12} w={800} em={0.3} color={jt.lime} style={styles.mt22}>
          {view.kicker}
        </T>
        <T size={32} w={900} color={jt.white} align="center" style={styles.mt8} accessibilityRole="header">
          {heading}
        </T>
        <T size={15} color={jt.white75} align="center" style={styles.mt8}>
          {view.note ?? (isTicket ? 'Show this at the venue desk.' : team ? "Invite your squad and you're set." : 'Fixtures arrive 24 hrs before the start.')}
        </T>

        <Animated.View style={[styles.ticket, riseStyle]}>
          <View style={styles.ticketTop}>
            <T size={11} w={800} em={0.16} color={jt.mute} upper>
              {sport?.name ?? t.sport} · {t.format.split(' · ')[0]}
            </T>
            <T size={19} w={900} color={jt.deep} lh={23} style={styles.mt4}>
              {t.name}
            </T>
            <View style={styles.infoGrid}>
              {[
                ['DATE', dateSpan(t)],
                ['REPORT BY', reportBy(t)],
                ['VENUE', `${t.venue.name}, ${t.venue.area}`],
                isTicket ? [team ? 'TEAM' : 'PLAYER', who] : [team ? 'ENTRY/TEAM' : 'ENTRY/PLAYER', `${inr(t.fee)}/${feeUnitLabel(t.feeUnit)}`],
              ].map(([k, v]) => (
                <View key={k} style={styles.infoCell}>
                  <T size={10} w={800} em={0.14} color={jt.mute}>
                    {k}
                  </T>
                  <T size={14} w={800} color={jt.ink} numberOfLines={2}>
                    {v}
                  </T>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.tear}>
            <View style={[styles.notch, styles.notchL]} />
            <View style={styles.dash} />
            <View style={[styles.notch, styles.notchR]} />
          </View>
          <View style={styles.ticketFoot}>
            <View style={styles.flex}>
              <T size={10} w={800} em={0.14} color={jt.mute}>
                REGISTRATION ID
              </T>
              <T size={17} w={900} em={0.06} color={jt.ink} selectable>
                {reg.registrationId}
              </T>
            </View>
            {view.badge && (
              <View style={styles.paid}>
                <Ionicons name="checkmark" size={14} color={jt.ink} />
                <T size={12.5} w={900} color={jt.ink}>
                  {view.badge}
                </T>
              </View>
            )}
          </View>
        </Animated.View>

        <View style={styles.actions}>
          <Pressable onPress={addToCalendar} accessibilityRole="button" style={styles.action}>
            <MaterialCommunityIcons name="calendar-plus" size={18} color={jt.lime} />
            <T size={13.5} w={800} color={jt.white} numberOfLines={1}>
              Add to calendar
            </T>
          </Pressable>
          <Pressable onPress={share} accessibilityRole="button" style={styles.action}>
            <Ionicons name="share-social-outline" size={18} color={jt.lime} />
            <T size={13.5} w={800} color={jt.white} numberOfLines={1}>
              Share with team
            </T>
          </Pressable>
        </View>

        <View style={styles.flexGrow} />
        <PressScale scale={0.97} onPress={done} accessibilityRole="button" wrapStyle={styles.ctaWrap} style={styles.cta}>
          <T size={15} w={900} em={0.08} color={jt.ink}>
            VIEW MY TOURNAMENTS
          </T>
        </PressScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.blue },
  loading: {
    flex: 1,
    backgroundColor: jt.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 1, paddingHorizontal: 22, alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
  flexGrow: { flexGrow: 1, minHeight: 24 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  mt22: { marginTop: 22 },
  back: {
    position: 'absolute',
    left: 0,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: jt.white14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  check: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: jt.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticket: {
    alignSelf: 'stretch',
    backgroundColor: jt.white,
    borderRadius: 24,
    marginTop: 26,
  },
  ticketTop: { padding: 18 },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
    marginTop: 16,
  },
  infoCell: { width: '50%', paddingRight: 10, gap: 3 },
  tear: { height: 22, flexDirection: 'row', alignItems: 'center' },
  notch: { width: 22, height: 22, borderRadius: 11, backgroundColor: jt.blue },
  notchL: { marginLeft: -11 },
  notchR: { marginRight: -11 },
  dash: {
    flex: 1,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: jt.line,
    marginHorizontal: 8,
  },
  ticketFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 18,
    paddingTop: 12,
  },
  paid: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    borderRadius: 15,
    backgroundColor: jt.lime,
    paddingHorizontal: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    alignSelf: 'stretch',
    marginTop: 16,
  },
  action: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: jt.white12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
  },
  ctaWrap: { alignSelf: 'stretch' },
  cta: {
    height: 60,
    borderRadius: 30,
    backgroundColor: jt.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
