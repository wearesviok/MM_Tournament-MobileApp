import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { T } from '@/screens/onboarding/kit';
import { select } from '@/screens/join/parts';
import { sq } from '@/screens/squad/kit';
import { fontFamily } from '@/theme';
import { withAccount } from '@/state/accountGate';

// ---------- Organise card tokens (boards TTournamentsNavy / TTournamentsNavyOpen) ----------
const LIME = '#D7FF00';
const NAVY_TEXT = sq.navy; // #071B49
const SURFACE = '#0B1633'; // Deep Navy: the card, its rows and buttons
const MUTED = sq.mutedOnNavy; // #A9B3D1
const CARD_SHADOW = '12px 12px 26px rgba(7,27,73,0.38), -8px -8px 20px rgba(255,255,255,0.95), inset 2px 2px 3px rgba(255,255,255,0.10), inset -3px -3px 8px rgba(0,0,0,0.35)';
const RAISED_SM = '5px 5px 12px #050A18, -4px -4px 10px #18295A';
const INSET = 'inset 4px 4px 9px #050A18, inset -4px -4px 9px #18295A';
const WAYS = [
  { title: 'You run it', body: 'Your organisation runs it. We verify, list it and give you the tools.' },
  { title: 'You run it, we help', body: 'Book officials, live scoring, media or equipment from us.' },
  { title: 'We run it for you', body: 'Planned and run by Mera Maidaan on a quotation.' },
] as const;

const openOrganise = () => {
  select();
  withAccount('createTournament', () => router.push('/organise'));
};

/**
 * Deep-navy neumorphic "Organise a tournament" card on the Tournaments page. Tapping the card (or the round toggle)
 * shows or hides the 3 ways to run a tournament; it never navigates. Only "Start organising" opens /organise (the
 * start screen). Leaving the page, to another tab or a page on top, closes it again.
 */
export function OrganiseCard() {
  const [open, setOpen] = useState(false);
  useFocusEffect(useCallback(() => () => setOpen(false), []));
  // The 3 ways share one height: the tallest row's (bodies wrap to 1 or 2 lines). Re-measured when the width changes.
  const [wayH, setWayH] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const measureWay = (w: number, h: number) => setWayH((x) => (x.w !== w ? { w, h } : h > x.h ? { w, h } : x));
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: 200 }) }] }));
  const toggle = () => {
    select();
    LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    setOpen((x) => !x);
  };
  return (
    <View style={styles.card}>
      <View style={styles.headRowCard}>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel="Organise a tournament, as an individual or an organisation. Every tournament is verified."
          accessibilityHint={open ? 'Hides the 3 ways to run it' : 'Shows the 3 ways to run it'}
          style={({ pressed }) => [styles.main, pressed && { boxShadow: INSET }]}
        >
          <View style={styles.icon}>
            <MaterialCommunityIcons name="trophy-outline" size={26} color={NAVY_TEXT} />
          </View>
          <View style={styles.flex}>
            <T size={19} w={800} color={sq.white} style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
              Organise a tournament
            </T>
            <T size={13} color={MUTED} lh={17} numberOfLines={2}>
              As an individual or an organisation · every tournament is verified.
            </T>
          </View>
        </Pressable>
        <Pressable
          onPress={toggle}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? 'Hide the 3 ways to run it' : 'Show the 3 ways to run it'}
          style={({ pressed }) => [styles.toggle, { boxShadow: open || pressed ? INSET : RAISED_SM }]}
        >
          <Animated.View style={chevron}>
            <Ionicons name="chevron-down" size={20} color={LIME} />
          </Animated.View>
        </Pressable>
      </View>

      {open ? (
        <View>
          <T size={11} w={800} color={LIME} em={1.4 / 11} style={styles.waysLabel}>
            3 WAYS TO RUN IT
          </T>
          {WAYS.map((w, i) => {
            const last = i === WAYS.length - 1;
            return (
              <View
                key={w.title}
                style={[styles.way, wayH.h ? { minHeight: wayH.h } : null]}
                onLayout={(e) => measureWay(Math.round(e.nativeEvent.layout.width), Math.ceil(e.nativeEvent.layout.height))}
              >
                <View style={[styles.wayNum, last && { backgroundColor: LIME }]}>
                  <T size={14} w={800} color={last ? NAVY_TEXT : sq.white} style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
                    {String(i + 1)}
                  </T>
                </View>
                <View style={styles.flex}>
                  <View style={styles.wayTitle}>
                    <T size={15} w={800} color={sq.white}>
                      {w.title}
                    </T>
                  </View>
                  <T size={12.5} color={MUTED} lh={17}>
                    {w.body}
                  </T>
                </View>
              </View>
            );
          })}
          <Pressable onPress={openOrganise} accessibilityRole="button" style={({ pressed }) => [styles.start, { boxShadow: pressed ? INSET : RAISED_SM }]}>
            <T size={15} w={800} color={NAVY_TEXT}>
              Start organising
            </T>
            <Ionicons name="arrow-forward" size={18} color={NAVY_TEXT} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { marginHorizontal: 20, marginTop: 8, borderRadius: 24, padding: 16, backgroundColor: SURFACE, boxShadow: CARD_SHADOW },
  headRowCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 18, margin: -6, padding: 6 },
  toggle: { width: 42, height: 42, borderRadius: 21, backgroundColor: SURFACE, alignItems: 'center', justifyContent: 'center' },
  waysLabel: { marginTop: 18 },
  way: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: SURFACE, borderRadius: 16, padding: 12, marginTop: 10, boxShadow: INSET },
  wayNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: SURFACE, alignItems: 'center', justifyContent: 'center', boxShadow: RAISED_SM },
  wayTitle: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  start: { height: 50, borderRadius: 25, backgroundColor: LIME, marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  icon: { width: 54, height: 54, borderRadius: 16, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center', boxShadow: RAISED_SM },
});
