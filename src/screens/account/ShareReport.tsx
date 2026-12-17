import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { useRef, useState, type ComponentRef, type Ref } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { ShareIdentity } from '@/account/details';
import { fill } from '@/account/format';
import { hasDraws, type Report } from '@/account/report';
import { Logo } from '@/components/brand/Logo';
import { useT } from '@/i18n';
import { savePicture, sharePicture } from '@/services/sharePicture';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Btn } from './kit';
import { useBusy } from './pageParts';
import { POP } from '@/account/pop';
import { PopOut } from './PopOut';
import { sportLabel } from './SportsScreen';

const HERO = require('../../../assets/images/account-player.webp');
/** A third of the final 1080 × 1350 picture, so it is sharp on every phone. The pop-up shows it scaled down. */
const W = 360;
const H = 450;
const RING = 248;

type CardProps = { who: ShareIdentity; /** The photo has no background: the player stands out of the ring. */ cut: boolean; whole?: boolean; report: Report; sports: string[]; upTo: string };

/** Only what may be public: name, sports, totals and the date. Never phone, email, date of birth, MM ID or place. */
function ShareCard({ who, cut, whole, report, sports, upTo, ref, onReady }: CardProps & { ref: Ref<ComponentRef<typeof View>>; onReady: () => void }) {
  const { dict } = useT();
  const S = dict.account.share;
  const [photoFailed, setPhotoFailed] = useState(false);
  const photo = who.photo && !photoFailed ? who.photo : null;
  const draws = !sports.length || sports.some(hasDraws) || report.drawn > 0;
  const line = [...sports.slice(0, 3).map(sportLabel), upTo].join(' · ');
  const nums = [
    { v: report.won, l: S.won, c: ac.lime },
    ...(draws ? [{ v: report.drawn, l: S.drew, c: ac.white }] : []),
    { v: report.lost, l: S.lost, c: ac.white },
    { v: `${report.winRate ?? 0}%`, l: S.rate, c: ac.white },
  ];
  return (
    <View ref={ref} collapsable={false} style={st.card}>
      <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="shareBg" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor="#16244E" />
            <Stop offset="0.6" stopColor={ac.navy} />
          </LinearGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#shareBg)" />
        <Path d="M0 423L123 322H286L360 382M180 322V450" stroke="rgba(255,255,255,0.13)" strokeWidth={2.5} fill="none" />
        {photo && !cut ? null : <Circle cx={229} cy={180} r={RING / 2} stroke={ac.lime} strokeWidth={4} fill="none" />}
      </Svg>
      {photo ? null : <Image source={HERO} style={st.hero} resizeMode="contain" onLoad={onReady} />}
      {photo && cut ? (
        <View style={st.standing}>
          <PopOut size={RING} whole={whole} disc={false}>
            <Image source={{ uri: photo }} style={st.fill} onLoad={onReady} onError={() => setPhotoFailed(true)} />
          </PopOut>
        </View>
      ) : null}
      <Svg width={W} height={246} style={st.fade}>
        <Defs>
          <LinearGradient id="shareFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ac.navy} stopOpacity={0} />
            <Stop offset="0.6" stopColor={ac.navy} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width={W} height={246} fill="url(#shareFade)" />
      </Svg>
      {photo && !cut ? <Image source={{ uri: photo }} style={st.photo} onLoad={onReady} onError={() => setPhotoFailed(true)} /> : null}
      <View style={st.logo}>
        <Logo width={84} />
      </View>
      <View style={st.foot}>
        <View style={st.total}>
          <AT size={88} w={800} condensed color={ac.lime} lh={1.2} allowFontScaling={false} style={st.totalNum}>
            {report.played}
          </AT>
          <AT size={19} w={800} condensed color={ac.white} em={0.6} lh={1.1} allowFontScaling={false} style={st.totalWord}>
            {report.played === 1 ? S.matchPlayed : S.matchesPlayed}
          </AT>
        </View>
        <AT size={who.name.length > 24 ? 18 : 23} w={800} color={ac.white} lh={1.2} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false} style={st.name}>
          {who.name}
        </AT>
        <AT size={line.length > 40 ? 14 : 16} w={500} color={ac.onNavyMuted} lh={1.3} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}>
          {line}
        </AT>
        <View style={st.nums}>
          {nums.map((n) => (
            <View key={n.l} style={st.num}>
              <AT size={29} w={800} condensed color={n.c} allowFontScaling={false}>
                {n.v}
              </AT>
              <AT size={16} w={500} color={ac.onNavyMuted} allowFontScaling={false}>
                {n.l}
              </AT>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** "Share my report": the exact picture, the phone's share menu, and Save to Photos. */
export function ShareReportDialog({ open, onClose, ...card }: CardProps & { open: boolean; onClose: () => void }) {
  const { dict } = useT();
  const A = dict.account;
  const S = A.share;
  const { who, report, sports, upTo } = card;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { busy, run } = useBusy();
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState<{ text: string; settings?: boolean } | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setReady(false);
      setSaved(false);
      setNote(null);
    }
  }
  const scale = Math.min(1, Math.min(width - 64, 300) / W, Math.max(230, height - insets.top - insets.bottom - 330) / H);
  const spoken = fill(S.a11y, { name: who.name, played: report.played, won: report.won, drawn: report.drawn, lost: report.lost, rate: `${report.winRate ?? 0}%`, sports: sports.map(sportLabel).join(', '), upTo });

  const act = (key: string, job: (v: ComponentRef<typeof View>) => Promise<void>) =>
    run(key, async () => {
      setNote(null);
      try {
        if (ref.current) await job(ref.current);
      } catch {
        setNote({ text: S.failed });
      }
    });
  const share = () =>
    act('share', async (v) => {
      if ((await sharePicture(v, S.title)) === 'unsupported') setNote({ text: S.phoneOnly });
    });
  const save = () =>
    act('save', async (v) => {
      const r = await savePicture(v);
      if (r === 'saved') setSaved(true);
      else setNote(r === 'unsupported' ? { text: S.phoneOnly } : { text: S.denied, settings: r === 'blocked' });
    });

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={[st.scrim, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10 }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
        <View style={st.box} accessibilityViewIsModal accessibilityLabel={S.title}>
          <View style={st.head}>
            <AT size={20} w={800} accessibilityRole="header" style={st.flex}>
              {S.title}
            </AT>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={A.close} style={st.close}>
              <Ionicons name="close" size={22} color={ac.navy} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={st.body} showsVerticalScrollIndicator={false}>
            <View style={[st.preview, { width: W * scale, height: H * scale }]} accessible accessibilityRole="image" accessibilityLabel={spoken}>
              <View style={[st.scaled, { transform: [{ scale }] }]}>
                <ShareCard ref={ref} {...card} onReady={() => setReady(true)} />
              </View>
            </View>
            <Btn label={S.share} icon="share" kind="lime" onPress={share} busy={busy === 'share'} disabled={!ready || !!busy} />
            <Btn label={saved ? S.saved : S.save} icon={saved ? 'checkmark' : 'download-outline'} onPress={save} busy={busy === 'save'} disabled={!ready || !!busy || saved} />
            <AT size={13} color={ac.text2} lh={1.35} style={st.note} accessibilityLiveRegion="polite">
              {note?.text ?? (saved ? S.saved : S.privacy)}
            </AT>
            {note?.settings ? <Btn label={S.settings} kind="tint" small onPress={() => Linking.openSettings().catch(() => {})} /> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  card: { width: W, height: H, backgroundColor: ac.navy, overflow: 'hidden' },
  hero: { position: 'absolute', left: 74, top: 30, width: 308, height: 327 },
  photo: { position: 'absolute', left: (W - 216) / 2, top: 58, width: 216, height: 216, borderRadius: 108, borderWidth: 5, borderColor: ac.lime },
  standing: { position: 'absolute', left: 229 - RING / 2, top: 180 + RING / 2 - RING * POP },
  fill: { width: '100%', height: '100%' },
  fade: { position: 'absolute', left: 0, bottom: 0 },
  logo: { position: 'absolute', left: 22, top: 20 },
  foot: { position: 'absolute', left: 22, right: 22, bottom: 16 },
  total: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  // Full line height, or iPhones cut the top of the digits; the margin takes the extra space back.
  totalNum: { marginBottom: -13 },
  totalWord: { marginBottom: 9 },
  name: { marginTop: 4 },
  nums: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 9, paddingTop: 7, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.18)' },
  num: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  scrim: { flex: 1, backgroundColor: ac.scrim, justifyContent: 'center', paddingHorizontal: 14 },
  box: { maxHeight: '100%', width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 26, backgroundColor: ac.white, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 10, paddingTop: 12 },
  preview: { alignSelf: 'center', borderRadius: 20, overflow: 'hidden', marginBottom: 6 },
  scaled: { width: W, height: H, transformOrigin: 'top left' },
  note: { textAlign: 'center', minHeight: 36 },
});
