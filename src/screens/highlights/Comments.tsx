import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState, type ComponentRef, type Ref } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isMinor } from '@/account/details';
import { initials } from '@/account/lists';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { cleanComment, COMMENT_MAX, type VideoComment } from '@/services/comments';
import { useSession } from '@/state/session';
import { ch, fontFamily, lv } from '@/theme';
import { timeAgo } from '@/utils/format';

/** Room the comment box takes at the bottom of the page, above the safe area. */
export const BAR_SPACE = 66;

/** Your own picture on your comments (never under 18); everyone else's initials. */
function Face({ x, me, size }: { x: VideoComment; me: string | null; size: number }) {
  const { user } = useSession();
  if (user && me && x.userId === me && !isMinor(user.dob ?? null, new Date())) return <MyAvatar user={user} size={size} ring={null} />;
  return (
    <View style={[styles.face, { width: size, height: size, borderRadius: size / 2 }]}>
      <T size={size * 0.36} w={800} color={lv.lime} maxFontSizeMultiplier={1}>
        {initials(x.name)}
      </T>
    </View>
  );
}

/** How long a new comment stays over the video. */
const SHOW_MS = 4000;
function NewComment({ x, me, onDone }: { x: VideoComment; me: string | null; onDone: (id: string) => void }) {
  useEffect(() => {
    const id = setTimeout(() => onDone(x.id), SHOW_MS);
    return () => clearTimeout(id);
  }, [x.id, onDone]);
  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOut.duration(500)} style={styles.line} accessibilityLiveRegion="polite">
      <Face x={x} me={me} size={34} />
      <View style={styles.flex}>
        <T size={13} w={700} color={ch.white} numberOfLines={1} maxFontSizeMultiplier={1.1}>
          {x.name}
        </T>
        <T size={13.5} w={500} color={ch.white} numberOfLines={2} maxFontSizeMultiplier={1.1}>
          {x.text}
        </T>
      </View>
    </Animated.View>
  );
}
/** Only comments added while the video is open: each shows for a moment over it, then fades. The comment button has them all. */
export function NewComments({ list, me }: { list: VideoComment[]; me: string | null }) {
  const [since] = useState(() => new Date().toISOString());
  const [done, setDone] = useState<string[]>([]);
  const finish = useCallback((id: string) => setDone((d) => [...d, id]), []);
  const shown = list.filter((x) => x.at >= since && !done.includes(x.id)).slice(-3);
  return (
    <View style={styles.latest} pointerEvents="none">
      {shown.map((x) => (
        <NewComment key={x.id} x={x} me={me} onDone={finish} />
      ))}
    </View>
  );
}

/** "Type your comment…" at the bottom, above the keyboard while typing. Guests are asked to sign in. */
export function CommentBar({ ref, onSend, onLocked }: { ref: Ref<ComponentRef<typeof TextInput>>; onSend: (text: string) => void; onLocked?: () => void }) {
  const { t } = useT();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const ready = !!cleanComment(text);
  const send = () => {
    if (onLocked) return onLocked();
    if (!ready) return;
    onSend(text);
    setText('');
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.layer} pointerEvents="box-none">
      {/* While typing, a press on the video only closes the keyboard. */}
      {typing && <Pressable style={styles.scrim} onPress={() => Keyboard.dismiss()} accessibilityRole="button" accessibilityLabel={t('common.close')} />}
      <View style={[styles.bar, { paddingBottom: typing && Platform.OS !== 'web' ? 10 : bottom + 10 }]} pointerEvents="box-none">
        <View style={styles.flex}>
          <TextInput
            ref={ref}
            value={text}
            onChangeText={setText}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            onSubmitEditing={send}
            editable={!onLocked}
            placeholder={t('highlights.typeComment')}
            placeholderTextColor={lv.text85}
            selectionColor={lv.lime}
            maxLength={COMMENT_MAX}
            returnKeyType="send"
            keyboardAppearance="dark"
            maxFontSizeMultiplier={1.2}
            accessibilityLabel={t('highlights.typeComment')}
            style={[styles.input, typing && styles.inputOn]}
          />
          {onLocked && <Pressable style={StyleSheet.absoluteFill} onPress={onLocked} accessibilityRole="button" accessibilityLabel={t('highlights.typeComment')} />}
        </View>
        <Pressable onPress={send} disabled={!onLocked && !ready} accessibilityRole="button" accessibilityLabel={t('highlights.sendComment')} style={({ pressed }) => [styles.send, !ready && styles.sendOff, pressed && styles.pressed]}>
          <Ionicons name="paper-plane-outline" size={21} color={ready ? ch.navy : ch.white} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Every comment of a video, newest first. Your own can be deleted, the others reported. */
export function CommentSheet({ visible, list, me, onClose, onWrite, onDelete, onReport }: { visible: boolean; list: VideoComment[]; me: string | null; onClose: () => void; onWrite: () => void; onDelete: (x: VideoComment) => void; onReport: (x: VideoComment) => void }) {
  const { t } = useT();
  const { height } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={`${t('highlights.comments')} (${list.length})`} swipeToClose>
      <FlatList
        data={[...list].reverse()}
        keyExtractor={(x) => x.id}
        style={{ maxHeight: height * 0.5 }}
        ListEmptyComponent={<EmptyState icon="chatbubble-ellipses-outline" title={t('highlights.noComments')} body={t('highlights.noCommentsBody')} />}
        renderItem={({ item: x }) => {
          const mine = !!me && x.userId === me;
          return (
            <View style={styles.row}>
              <Face x={x} me={me} size={38} />
              <View style={styles.flex}>
                <T size={12.5} w={700} color={ch.muted} numberOfLines={1}>
                  {x.name} · {timeAgo(x.at)}
                </T>
                <T size={14.5} lh={20} w={500} color={ch.text}>
                  {x.text}
                </T>
              </View>
              <Pressable onPress={() => (mine ? onDelete(x) : onReport(x))} accessibilityRole="button" accessibilityLabel={t(mine ? 'highlights.deleteComment' : 'highlights.reportComment', { name: x.name })} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
                <Ionicons name={mine ? 'trash-outline' : 'flag-outline'} size={18} color={ch.muted} />
              </Pressable>
            </View>
          );
        }}
      />
      <Pressable onPress={onWrite} accessibilityRole="button" style={({ pressed }) => [styles.write, pressed && styles.pressed]}>
        <T size={14.5} w={600} color={ch.muted}>
          {t('highlights.typeComment')}
        </T>
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  face: { backgroundColor: ch.navyRaised, alignItems: 'center', justifyContent: 'center' },
  latest: { gap: 10, marginBottom: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  layer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,14,32,0.45)' },
  bar: { width: '100%', maxWidth: 600, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { height: 50, borderRadius: 25, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 18, paddingVertical: 0, fontFamily: fontFamily.bodyMedium, fontSize: 16, color: ch.white },
  inputOn: { backgroundColor: ch.navyRaised },
  send: { width: 50, height: 50, borderRadius: 25, backgroundColor: ch.lime, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: 'rgba(255,255,255,0.16)' },
  row: { flexDirection: 'row', gap: 11, paddingVertical: 10 },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  write: { minHeight: 50, borderRadius: 25, backgroundColor: ch.page, borderWidth: 1, borderColor: ch.border, paddingHorizontal: 18, justifyContent: 'center', marginTop: 10 },
});
