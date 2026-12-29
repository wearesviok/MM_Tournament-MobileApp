import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Linking, Platform, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { PressableScale } from '@/components/ui/Pressable';
import { useT } from '@/i18n';
import { AT } from '@/screens/account/AccountText';
import { inviteMessage } from '@/services/referral';
import { sharePicture } from '@/services/sharePicture';
import { useFontsReady } from '@/state/fontsReady';
import { ac, fontFamily } from '@/theme';

/** The owner's running duo, also on the Challenge card on Home. */
export const PLAYERS = require('../../../assets/images/cards/players.png');
/** The picture that is shared: three times the size it is drawn at, so it is sharp on every phone. */
const W = 350;
const H = 168;
const SHARED = { name: 'mera-maidaan-invite', width: W * 3, height: H * 3 };

/** Height of the open keyboard on iPhone, where it covers the sheet. Android moves the window itself. */
function useKeyboard() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const subs = [Keyboard.addListener('keyboardWillShow', (e) => setHeight(e.endCoordinates.height)), Keyboard.addListener('keyboardWillHide', () => setHeight(0))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return height;
}

/** "Your invite message": the picture, words the player can change, WhatsApp for the words and the phone's share menu for the picture. */
export function InviteSheet({ open, onClose, code, name }: { open: boolean; onClose: () => void; code: string; name: string }) {
  const { t } = useT();
  const { width } = useWindowDimensions();
  const fonts = useFontsReady();
  const keyboard = useKeyboard();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [text, setText] = useState(() => inviteMessage(code));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const scale = Math.min(1, (Math.min(width, 640) - 40) / W);

  const whatsapp = async () => {
    const q = encodeURIComponent(text.trim());
    setNote('');
    try {
      if (Platform.OS === 'web') throw new Error('no app');
      await Linking.openURL(`whatsapp://send?text=${q}`);
    } catch {
      await Linking.openURL(`https://wa.me/?text=${q}`).catch(() => setNote(t('refer.whatsappFailed')));
    }
  };
  const picture = async () => {
    if (!card.current || busy) return;
    setBusy(true);
    setNote('');
    try {
      if ((await sharePicture(card.current, t('refer.title'), SHARED)) === 'unsupported') setNote(t('refer.phoneOnly'));
    } catch {
      setNote(t('refer.pictureFailed'));
    } finally {
      setBusy(false);
    }
  };
  const big = [st.big, fonts && { fontFamily: fontFamily.displayHeavyItalic }];

  return (
    <BottomSheet visible={open} onClose={onClose} hideClose swipeToClose accessibilityLabel={t('refer.message')}>
      <View style={[st.body, { paddingBottom: keyboard }]}>
        <View>
          <AT size={23} w={800} lh={1.26} accessibilityRole="header">
            {t('refer.message')}
          </AT>
          <AT size={14} color={ac.text2} lh={1.42}>
            {t('refer.messageSub')}
          </AT>
        </View>
        <View style={st.box}>
          {/* Out of the way while typing, so the words stay in view on small phones. */}
          <View style={[st.preview, { height: keyboard ? 0 : H * scale }]}>
            <View style={[st.scaled, { transform: [{ scale }] }]}>
              <View ref={card} collapsable={false} style={st.card} accessible accessibilityLabel={`${t('refer.card1', { name })} ${t('refer.card2')} ${t('refer.card3')}. ${t('refer.cardCode', { code })}`}>
                <Image source={PLAYERS} style={st.players} contentFit="contain" />
                <Text style={big} allowFontScaling={false} numberOfLines={1}>
                  {t('refer.card1', { name })}
                </Text>
                <Text style={big} allowFontScaling={false}>
                  {t('refer.card2')}
                </Text>
                <Text style={[big, st.lime]} allowFontScaling={false}>
                  {t('refer.card3')}
                </Text>
                <AT size={14} w={600} color={ac.white} allowFontScaling={false} style={st.code}>
                  {t('refer.cardCode', { code })}
                </AT>
              </View>
            </View>
          </View>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            maxLength={400}
            accessibilityLabel={t('refer.messageA11y')}
            style={[st.input, fonts && { fontFamily: fontFamily.body }]}
          />
        </View>
        <View style={st.actions}>
          <PressableScale onPress={whatsapp} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel={t('refer.send')} style={[st.btn, st.navy, !text.trim() && st.off]}>
            <Ionicons name="logo-whatsapp" size={21} color={ac.lime} />
            <AT size={16} w={700} color={ac.white} maxFontSizeMultiplier={1.2}>
              {t('refer.send')}
            </AT>
          </PressableScale>
          <PressableScale onPress={picture} disabled={busy} accessibilityRole="button" accessibilityLabel={t('refer.picture')} style={[st.btn, st.outline, busy && st.off]}>
            <AT size={15} w={700} maxFontSizeMultiplier={1.2}>
              {t('refer.picture')}
            </AT>
          </PressableScale>
          {note ? (
            <AT size={13} w={600} color={ac.red} style={st.note} accessibilityLiveRegion="polite">
              {note}
            </AT>
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  body: { gap: 16, paddingTop: 6 },
  box: { borderWidth: 1, borderColor: ac.border, borderRadius: 18, overflow: 'hidden', backgroundColor: ac.white },
  preview: { overflow: 'hidden', backgroundColor: ac.navy, alignItems: 'center' },
  scaled: { width: W, height: H, transformOrigin: 'top' },
  card: { width: W, height: H, backgroundColor: ac.navy, overflow: 'hidden', paddingTop: 20, paddingLeft: 18 },
  players: { position: 'absolute', right: -12, top: 12, width: 168, height: (168 * 518) / 480 },
  big: { fontSize: 31, lineHeight: 31, color: ac.white, textTransform: 'uppercase', maxWidth: 176 },
  lime: { color: ac.lime },
  code: { position: 'absolute', left: 18, bottom: 14 },
  input: { minHeight: 104, maxHeight: 160, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, fontSize: 15, lineHeight: 22, color: ac.navy, textAlignVertical: 'top' },
  actions: { gap: 10 },
  btn: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  navy: { backgroundColor: ac.navy },
  outline: { height: 50, borderWidth: 1.5, borderColor: ac.navy },
  off: { opacity: 0.5 },
  note: { textAlign: 'center' },
});
