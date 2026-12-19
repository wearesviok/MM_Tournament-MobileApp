import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ORG_CAN_PREPARE } from '@/organise/config';
import { individualIssues } from '@/organise/rules';
import type { IndividualProfile, MyOrganisation } from '@/organise/types';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { OptionSheet } from '@/screens/squad/kit';
import { canSeeAdminConsole, organise } from '@/services/organise';
import { useLoginGate } from '@/state/loginGate';
import { fontFamily } from '@/theme';
import { CtaFooter, fk } from './flowKit';
import { useOrganiseSession } from './kit';

const HERO = require('../../../assets/images/organise-hero-white.webp');
// Warm the hero so the start screen opens with it.
Image.loadAsync(HERO).catch(() => {});

const NAVY = '#071B49';
const LIME = '#D7FF00';
const MUTED = '#5B6A94';
const RAISED_WHITE = '4px 4px 10px rgba(150,163,190,0.45), -4px -4px 10px #FFFFFF';
const RAISED_NAVY = '10px 10px 22px rgba(7,27,73,0.30), -8px -8px 18px #FFFFFF, inset 2px 2px 3px rgba(255,255,255,0.10), inset -3px -3px 8px rgba(0,0,0,0.35)';
const PRESSED_NAVY = '6px 6px 16px rgba(7,27,73,0.22), -6px -6px 14px #FFFFFF, inset 5px 5px 12px #071233, inset -4px -4px 10px #1C3576';
const TILE = '4px 4px 10px #071233, -3px -3px 8px #1C3576';
const RADIO_IN = 'inset 3px 3px 6px #071233, inset -2px -2px 5px #1C3576';
const HERO_MIN = 260;
const CHOICE_KEY = 'mm.organise.as.v1';

type Who = 'ind' | 'org';
const CARDS: { id: Who; title: string; icon: keyof typeof Ionicons.glyphMap; body: string }[] = [
  { id: 'ind', title: 'Individual', icon: 'person', body: 'A local tournament you run yourself. Mera Maidaan plans, approves and runs it on a quotation.' },
  { id: 'org', title: 'Organisation', icon: 'business', body: 'Club, academy, school, college or association. Run it yourself, with our help, or by us.' },
];

/** Where an organisation goes next: registration (new, or MM asked for changes), else straight to step 1. */
const orgNext = (o: MyOrganisation) =>
  ORG_CAN_PREPARE.includes(o.status) && o.status !== 'changes_required'
    ? router.push({ pathname: '/organise/new', params: { orgId: o.id } })
    : router.push({ pathname: '/organise/register', params: { id: o.id } });

/**
 * The Organise start screen (boards TStart, TStartOrg), at /organise for anyone without a tournament yet and at
 * /organise/who from "New tournament". White page: the floodlit trophy photo fills the top, and the headline and
 * "Organising as" sit at the bottom above the CTA: Individual organiser or Organisation. The choice is remembered. Continue skips the details / registration when
 * they are already complete and goes straight to step 1.
 */
export function OrganiseStart({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { requireAuth } = useLoginGate();
  const { me } = useOrganiseSession();
  const [who, setWho] = useState<Who>('ind');
  const [data, setData] = useState<{ orgs: MyOrganisation[]; profile: IndividualProfile | null } | null>(null);
  const [pick, setPick] = useState(false);
  const meId = me?.id ?? null;

  useEffect(() => {
    AsyncStorage.getItem(CHOICE_KEY)
      .then((v) => (v === 'ind' || v === 'org' ? setWho(v) : undefined))
      .catch(() => {});
  }, []);
  useFocusEffect(
    useCallback(() => {
      if (!meId) return;
      Promise.all([organise.myOrganisations(), organise.myIndividualProfile()])
        .then(([orgs, profile]) => setData({ orgs, profile }))
        .catch(() => setData({ orgs: [], profile: null }));
    }, [meId]),
  );

  const choose = (w: Who) => {
    select();
    setWho(w);
    AsyncStorage.setItem(CHOICE_KEY, w).catch(() => {});
  };
  const next = () => {
    if (!me) {
      requireAuth('createTournament');
      return;
    }
    if (who === 'ind') {
      const ready = !!data?.profile && !Object.keys(individualIssues(data.profile)).length;
      router.push(ready ? { pathname: '/organise/new', params: { as: 'ind' } } : '/organise/individual');
      return;
    }
    const orgs = (data?.orgs ?? []).filter((o) => o.permissions.includes('create_tournament') || o.status === 'not_submitted');
    if (!orgs.length) router.push('/organise/register');
    else if (orgs.length === 1) orgNext(orgs[0]!);
    else setPick(true);
  };

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <ScrollView style={s.flex} contentContainerStyle={s.scroll} bounces={false} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <Image source={HERO} style={s.heroImg} contentFit="contain" contentPosition="bottom" accessibilityLabel="A team lifting a glowing trophy under floodlights" />
          <View style={[s.topRow, { top: Math.max(20, insets.top + 8) }]}>
            <Pressable onPress={onBack} style={s.circle} accessibilityRole="button" accessibilityLabel="Back" hitSlop={4}>
              <Ionicons name="chevron-back" size={22} color={NAVY} />
            </Pressable>
            <View style={s.topRight}>
              {canSeeAdminConsole() ? (
                <Pressable onPress={() => router.push('/mm-admin')} style={[s.circle, s.circleSmall]} accessibilityRole="button" accessibilityLabel="Open MM Admin console (development)" hitSlop={6}>
                  <Ionicons name="shield-half" size={16} color={NAVY} />
                </Pressable>
              ) : null}
              <View style={s.pill}>
                <Ionicons name="shield-checkmark" size={14} color={LIME} />
                <T size={13} w={700} color={fk.white}>
                  Organise
                </T>
              </View>
            </View>
          </View>
        </View>

        <View style={s.content}>
          <View style={s.headline} accessibilityRole="header" accessible accessibilityLabel="Your ground. Your tournament.">
            <T size={36} w={800} lh={36} upper color={NAVY} style={s.italic}>
              Your ground.
            </T>
            <View style={s.band}>
              <T size={36} w={800} lh={36} upper color={NAVY} style={s.italic}>
                Your tournament.
              </T>
            </View>
          </View>

          <T size={12} w={800} color={MUTED} em={1.4 / 12} upper>
            Organising as
          </T>
          <View style={s.cards} accessibilityRole="radiogroup" accessibilityLabel="Organising as">
            {CARDS.map((c) => (
              <WhoCard key={c.id} c={c} on={who === c.id} onPress={() => choose(c.id)} />
            ))}
          </View>
          {/* What the picked one means. Room for two lines, so the page doesn't move when the choice changes. */}
          <View style={s.note} accessibilityLiveRegion="polite">
            <T size={13} color={MUTED} lh={18}>
              {CARDS.find((c) => c.id === who)!.body}
            </T>
          </View>
        </View>
      </ScrollView>
      <CtaFooter bar={false} label={who === 'ind' ? 'Continue as individual' : 'Continue as organisation'} onPress={next} />
      {data ? (
        <OptionSheet
          visible={pick}
          title="Which organisation?"
          options={data.orgs.map((o) => ({ label: o.name, v: o.id, hint: o.status === 'verified' ? 'MM Verified' : 'Verification in progress' }))}
          value=""
          onPick={(id) => {
            const o = data.orgs.find((x) => x.id === id);
            if (o) orgNext(o);
          }}
          onClose={() => setPick(false)}
        />
      ) : null}
    </View>
  );
}

/** Deep-navy neumorphic radio card: raised with a gradient when not picked; pressed-in, lime border and dot when picked. */
function WhoCard({ c, on, onPress }: { c: (typeof CARDS)[number]; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.card, on ? s.cardOn : s.cardOff]}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${c.title}. ${c.body}`}
    >
      <View style={[s.tile, { backgroundColor: on ? LIME : '#0F1F4F' }]}>
        <Ionicons name={c.icon} size={22} color={on ? NAVY : fk.white} />
      </View>
      <T size={17} w={800} color={fk.white} style={s.flex}>
        {c.title}
      </T>
      <View style={[s.radio, { borderColor: on ? LIME : 'rgba(255,255,255,0.30)' }]}>{on ? <View style={s.dot} /> : null}</View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.white },
  flex: { flex: 1, minWidth: 0 },
  scroll: { flexGrow: 1 },
  // The photo takes the space left above the content; shown whole (its own bottom fades to white), never cropped.
  hero: { flex: 1, minHeight: HERO_MIN, backgroundColor: fk.white },
  heroImg: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  topRow: { position: 'absolute', left: 18, right: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  circle: { width: 46, height: 46, borderRadius: 23, backgroundColor: fk.white, alignItems: 'center', justifyContent: 'center', boxShadow: RAISED_WHITE },
  circleSmall: { width: 34, height: 34, borderRadius: 17 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: NAVY, flexDirection: 'row', alignItems: 'center', gap: 6 },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 8 },
  headline: { marginBottom: 18 },
  italic: { fontFamily: fontFamily.bodyHeavyItalic },
  band: { alignSelf: 'flex-start', backgroundColor: LIME, borderRadius: 6, paddingHorizontal: 8, marginLeft: -8, marginTop: 2 },
  cards: { gap: 14, marginTop: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, padding: 14 },
  // The gradient is the card's own background, so it always fills the card. (An SVG kept its first, smaller size on iPhone.)
  cardOff: { backgroundColor: '#0F1F4F', backgroundImage: 'linear-gradient(155deg, #13265C 0%, #0F1F4F 55%, #0B1840 100%)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.06)', boxShadow: RAISED_NAVY },
  cardOn: { backgroundColor: '#0D1B45', borderWidth: 2, borderColor: LIME, boxShadow: PRESSED_NAVY },
  tile: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', boxShadow: TILE },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', boxShadow: RADIO_IN },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: LIME },
  note: { marginTop: 16, minHeight: 36 },
});
