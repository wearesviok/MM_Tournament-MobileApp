import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import { useShareText } from '@/components/live/useShareText';
import { PressableScale } from '@/components/ui/Pressable';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { REFERRAL_BONUS_POINTS } from '@/config/rewards';
import { useT } from '@/i18n';
import { AT } from '@/screens/account/AccountText';
import { inviteCode, inviteMessage, listReferrals, type Referral } from '@/services/referral';
import { useFontsReady } from '@/state/fontsReady';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac, fontFamily } from '@/theme';
import { InviteSheet, PLAYERS } from './InviteSheet';

const n = REFERRAL_BONUS_POINTS;
const HERO_W = 262;
/** The ticket lies over the bottom of the navy top by this much. */
const OVERLAP = 62;

const initials = (name: string) => name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** /refer: the player's invite code, ways to send it, friends who joined, and how the points work. */
export function ReferScreen() {
  const { t } = useT();
  const { user } = useSession();
  const toast = useToast();
  const share = useShareText();
  const dock = useTabBarSpace();
  const [sheet, setSheet] = useState(false);
  if (!user) return <View style={st.root} />; // the profile is still loading
  const code = inviteCode(user);
  const friends = listReferrals();
  const copy = async () => {
    await Clipboard.setStringAsync(code);
    toast.show(t('refer.copied'));
  };

  return (
    <View style={st.root}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingBottom: dock + 24 }} showsVerticalScrollIndicator={false}>
        <Hero />
        <View style={st.ticket}>
          <View style={st.codeRow}>
            <View style={st.flex} accessible accessibilityLabel={t('refer.codeA11y', { code: code.split('').join(' ') })}>
              <AT size={13} w={600} lh={1.4}>
                {t('refer.code')}
              </AT>
              <AT size={38} w={800} condensed em={1.5} lh={1.08} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
                {code}
              </AT>
            </View>
            <PressableScale onPress={copy} accessibilityRole="button" accessibilityLabel={`${t('refer.copy')}. ${t('refer.code')}`} style={st.copy}>
              <Ionicons name="copy-outline" size={17} color={ac.white} />
              <AT size={14} w={700} color={ac.white} maxFontSizeMultiplier={1.2}>
                {t('refer.copy')}
              </AT>
            </PressableScale>
          </View>
          <View style={st.tear}>
            <View style={[st.notch, st.notchLeft]} />
            <Svg height={2} style={st.flex}>
              <Line x1="0" y1="1" x2="100%" y2="1" stroke={ac.navy} strokeOpacity={0.45} strokeWidth={2} strokeDasharray="6 4" />
            </Svg>
            <View style={[st.notch, st.notchRight]} />
          </View>
          <AT size={14} w={500} lh={1.38} style={st.rule}>
            {t('refer.rule', { n })}
          </AT>
        </View>

        <View style={st.actions}>
          <PressableScale onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel={t('refer.whatsapp')} style={st.main}>
            <Ionicons name="logo-whatsapp" size={21} color={ac.lime} />
            <AT size={16} w={700} color={ac.white} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {t('refer.whatsapp')}
            </AT>
          </PressableScale>
          <PressableScale onPress={() => share(inviteMessage(code))} accessibilityRole="button" accessibilityLabel={t('refer.more')} style={st.more}>
            <Ionicons name="share-outline" size={22} color={ac.navy} />
          </PressableScale>
        </View>

        {friends?.length ? <Friends list={friends} /> : null}
        <Steps />
        {friends?.length ? null : (
          <View style={st.none}>
            <AT size={17} w={800} lh={1.35} accessibilityRole="header">
              {t(friends ? 'refer.noneTitle' : 'refer.soonTitle')}
            </AT>
            <AT size={14} color={ac.text2} lh={1.42}>
              {t(friends ? 'refer.noneBody' : 'refer.soonBody')}
            </AT>
          </View>
        )}
      </ScrollView>
      <AppDock />
      <InviteSheet open={sheet} onClose={() => setSheet(false)} code={code} name={user.name.trim().split(/\s+/)[0] ?? ''} />
    </View>
  );
}

function Hero() {
  const { t } = useT();
  const { top } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const fonts = useFontsReady();
  const big = [st.big, fonts && { fontFamily: fontFamily.displayHeavyItalic }];
  // The players keep clear of the words on narrow phones: they move out past the edge.
  const right = -46 - Math.max(0, 390 - width);
  return (
    <View style={[st.hero, { paddingTop: top + 6 }]}>
      <Image source={PLAYERS} style={[st.players, { right, top: top + 24 }]} contentFit="contain" accessible={false} />
      <View style={st.head}>
        <PressableScale onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} accessibilityRole="button" accessibilityLabel="Back" style={st.back}>
          <Ionicons name="chevron-back" size={24} color={ac.white} />
        </PressableScale>
        <AT size={22} w={700} condensed color={ac.white} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
          {t('refer.title')}
        </AT>
      </View>
      <View style={st.words} accessible accessibilityLabel={t('refer.heroA11y', { n })}>
        {[t('refer.hero1'), t('refer.hero2')].map((x) => (
          <Text key={x} style={big} maxFontSizeMultiplier={1}>
            {x}
          </Text>
        ))}
        {[t('refer.hero3', { n }), t('refer.hero4')].map((x) => (
          <Text key={x} style={[big, st.lime]} maxFontSizeMultiplier={1}>
            {x}
          </Text>
        ))}
      </View>
    </View>
  );
}

const Section = ({ title, right, children }: { title: string; right?: string; children: ReactNode }) => (
  <View style={st.section}>
    <View style={st.sectionHead}>
      <AT size={19} w={800} lh={1.26} accessibilityRole="header" style={st.shrink}>
        {title}
      </AT>
      {right ? (
        <AT size={14} w={700}>
          {right}
        </AT>
      ) : null}
    </View>
    {children}
  </View>
);

function Friends({ list }: { list: Referral[] }) {
  const { t } = useT();
  return (
    <Section title={t('refer.friends')} right={t('refer.earned', { n: list.filter((f) => f.playedOn).length * n })}>
      <View>
        {list.map((f, i) => (
          <View key={f.id} style={[st.friend, i < list.length - 1 && st.line]} accessible>
            <View style={st.face}>
              <AT size={14} w={700} color={ac.white} maxFontSizeMultiplier={1}>
                {initials(f.name)}
              </AT>
            </View>
            <View style={st.flex}>
              <AT size={15} w={700} lh={1.34} numberOfLines={1}>
                {f.name}
              </AT>
              <AT size={13} color={ac.text2} lh={1.4}>
                {f.playedOn ? t('refer.played', { date: day(f.playedOn) }) : t('refer.notPlayed')}
              </AT>
            </View>
            <View style={[st.tag, !f.playedOn && st.tagWait]}>
              {f.playedOn ? null : <Ionicons name="time-outline" size={15} color={ac.navy} />}
              <AT size={f.playedOn ? 14 : 13} w={f.playedOn ? 700 : 600} maxFontSizeMultiplier={1.3}>
                {f.playedOn ? t('refer.plus', { n }) : t('refer.waiting')}
              </AT>
            </View>
          </View>
        ))}
      </View>
    </Section>
  );
}

function Steps() {
  const { t } = useT();
  const steps = [
    [t('refer.step1'), t('refer.step1Body')],
    [t('refer.step2'), t('refer.step2Body')],
    [t('refer.step3'), t('refer.step3Body', { n })],
  ] as const;
  return (
    <Section title={t('refer.how')}>
      <View style={st.steps}>
        {steps.map(([title, body], i) => {
          const last = i === steps.length - 1;
          return (
            <View key={title} style={st.step} accessible>
              <View style={st.rail}>
                <View style={[st.num, last && st.numLast]}>
                  <AT size={19} w={800} condensed color={last ? ac.navy : ac.lime} maxFontSizeMultiplier={1}>
                    {i + 1}
                  </AT>
                </View>
                {last ? null : <View style={st.rope} />}
              </View>
              <View style={[st.stepText, !last && st.stepGap]}>
                <AT size={16} w={700} lh={1.38}>
                  {title}
                </AT>
                <AT size={14} color={ac.text2} lh={1.38}>
                  {body}
                </AT>
              </View>
            </View>
          );
        })}
      </View>
    </Section>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.white },
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  hero: { backgroundColor: ac.navy, overflow: 'hidden', paddingBottom: OVERLAP + 20 },
  players: { position: 'absolute', width: HERO_W, height: (HERO_W * 518) / 480 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  words: { paddingTop: 22, paddingLeft: 20, alignSelf: 'flex-start' },
  big: { fontSize: 42, lineHeight: 42, color: ac.white, textTransform: 'uppercase' },
  lime: { color: ac.lime },
  ticket: { marginTop: -OVERLAP, marginHorizontal: 16, backgroundColor: ac.lime, borderRadius: 20, boxShadow: '0px 10px 24px rgba(11,22,51,0.22)' },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 16, paddingLeft: 20, paddingRight: 16, paddingBottom: 6 },
  copy: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: ac.navy, flexDirection: 'row', alignItems: 'center', gap: 7 },
  tear: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  notch: { width: 18, height: 18, borderRadius: 9, backgroundColor: ac.white },
  notchLeft: { marginLeft: -9 },
  notchRight: { marginRight: -9 },
  rule: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 15 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 18, paddingHorizontal: 16 },
  main: { flex: 1, height: 54, borderRadius: 27, paddingHorizontal: 16, backgroundColor: ac.navy, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  more: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  section: { paddingTop: 30, paddingHorizontal: 20 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: ac.border },
  face: { width: 42, height: 42, borderRadius: 21, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  tag: { minHeight: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: ac.lime, flexDirection: 'row', alignItems: 'center', gap: 5 },
  tagWait: { backgroundColor: ac.tint, paddingHorizontal: 11 },
  steps: { marginTop: 16 },
  step: { flexDirection: 'row', gap: 14 },
  rail: { width: 34, alignItems: 'center' },
  num: { width: 34, height: 34, borderRadius: 17, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  numLast: { backgroundColor: ac.lime },
  rope: { flex: 1, width: 2, backgroundColor: ac.border },
  stepText: { flex: 1, paddingTop: 5 },
  stepGap: { paddingBottom: 16 },
  none: { marginTop: 30, marginHorizontal: 16, padding: 20, borderRadius: 20, backgroundColor: ac.pageBottom, gap: 4 },
});
