import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FileRef, SupportMessage, SupportThread } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { fk, FlowHeader } from '@/screens/organise/flowKit';
import { useOrganiseSession } from '@/screens/organise/kit';
import { ErrorNote, Loading, SubHeader } from '@/screens/squad/kit';
import { useOnNotification } from '@/services/notifyCenter';
import { errorText, organise } from '@/services/organise';
import { refreshSupportUnread, sendSupport } from '@/services/support';
import { useToast } from '@/state/toast';
import { SUPPORT_LIMITS, topicOf } from '@/support/config';
import { fontFamily } from '@/theme';
import { SupportStatusPill } from './parts';

const when = (at: string) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** /support/[id] (mm://support/<id>): the conversation with Mera Maidaan support (board THelpThread). */
export function SupportThreadScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  useOrganiseSession();
  const toast = useToast();
  const [t, setT] = useState<SupportThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState<'send' | 'close' | null>(null);
  const [photo, setPhoto] = useState<FileRef | null>(null);
  const sending = useRef(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  /** Loads the request and marks its replies read (which clears the Profile pill). */
  const load = useCallback(async () => {
    try {
      const x = await organise.supportThread(id);
      setT(x);
      setError(null);
      await organise.markSupportRead(id);
      refreshSupportUnread();
    } catch (e) {
      setError(errorText(e));
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useOnNotification(
    useCallback(
      (fresh) => {
        if (fresh.some((n) => n.link === `/support/${id}`)) load();
      },
      [id, load],
    ),
  );

  const send = async () => {
    const text = reply.trim();
    if (!text || sending.current) return;
    sending.current = true;
    setBusy('send');
    try {
      setT(await sendSupport(() => organise.replySupportRequest(id, text, [])));
      setReply('');
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    } catch {
      toast.show('Couldn’t send. Try again.');
    } finally {
      sending.current = false;
      setBusy(null);
    }
  };
  const close = async () => {
    setBusy('close');
    try {
      setT(await organise.closeSupportRequest(id));
      toast.show('Request closed');
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (error && !t)
    return (
      <View style={styles.root}>
        <SubHeader title="Help & support" onBack={() => router.back()} />
        <View style={styles.pad}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      </View>
    );
  if (!t)
    return (
      <View style={styles.root}>
        <SubHeader title="Help & support" onBack={() => router.back()} />
        <Loading />
      </View>
    );

  const r = t.request;
  const last = t.messages[t.messages.length - 1];
  const askSolved = r.status === 'replied' && last?.sender === 'support';
  const canSend = !!reply.trim() && busy !== 'send';

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader
        title={topicOf(r.topic).title}
        sub={`Request ${r.number}${r.about ? ` · ${r.about.label}` : ''}`}
        onBack={() => router.back()}
        right={<SupportStatusPill s={r.status} />}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
        >
          {t.messages.map((m, i) => (
            <Bubble key={m.id} m={m} onPhoto={setPhoto} diagnostics={i === 0 ? r.diagnostics : null} />
          ))}

          {askSolved ? (
            <View style={styles.solved}>
              <T size={15} w={800} color={fk.navy}>
                Is this solved?
              </T>
              <View style={styles.solvedBtns}>
                <Pressable
                  onPress={close}
                  disabled={!!busy}
                  accessibilityRole="button"
                  accessibilityState={{ busy: busy === 'close' }}
                  style={({ pressed }) => [styles.btn, styles.btnNavy, pressed && { opacity: 0.85 }]}
                >
                  {busy === 'close' ? <ActivityIndicator color={fk.lime} /> : null}
                  <T size={14} w={800} color={fk.lime} numberOfLines={1}>
                    Yes, close it
                  </T>
                </Pressable>
                <Pressable onPress={() => input.current?.focus()} accessibilityRole="button" style={({ pressed }) => [styles.btn, styles.btnOutline, pressed && { opacity: 0.85 }]}>
                  <T size={14} w={800} color={fk.navy} numberOfLines={1}>
                    I still need help
                  </T>
                </Pressable>
              </View>
            </View>
          ) : null}
          {r.status === 'closed' ? (
            <T size={13} w={600} color={fk.meta} align="center" style={styles.closedNote}>
              {r.closedBy === 'support' ? 'Closed by Mera Maidaan support.' : 'You closed this request.'} Reply if you still need help.
            </T>
          ) : null}
        </ScrollView>

        <View style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
          <TextInput
            ref={input}
            value={reply}
            onChangeText={setReply}
            placeholder={r.status === 'closed' ? 'Reply to reopen' : 'Write a reply'}
            placeholderTextColor={fk.label}
            multiline
            maxLength={SUPPORT_LIMITS.messageMax}
            accessibilityLabel="Reply to support"
            style={styles.replyInput}
          />
          <Pressable
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send reply"
            accessibilityState={{ disabled: !canSend, busy: busy === 'send' }}
            style={({ pressed }) => [styles.send, !canSend && styles.sendOff, pressed && canSend && { opacity: 0.85 }]}
          >
            {busy === 'send' ? <ActivityIndicator color={fk.navy} /> : <Ionicons name="arrow-up" size={22} color={fk.navy} />}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <View style={styles.viewer}>
          {photo ? <Image source={{ uri: photo.uri }} style={styles.viewerImg} contentFit="contain" accessibilityLabel="Photo, full screen" /> : null}
          <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" accessibilityLabel="Close photo" style={[styles.viewerClose, { top: insets.top + 12 }]} hitSlop={8}>
            <Ionicons name="close" size={24} color={fk.white} />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

/** You: right, navy. Mera Maidaan support: left, white with a border and who/when above. */
function Bubble({ m, onPhoto, diagnostics }: { m: SupportMessage; onPhoto: (f: FileRef) => void; diagnostics: SupportThread['request']['diagnostics'] }) {
  const mine = m.sender === 'user';
  return (
    <View style={[styles.msg, mine ? styles.msgMine : styles.msgTheirs]}>
      {!mine ? (
        <T size={12} w={700} color={fk.meta}>
          Mera Maidaan support · {when(m.createdAt)}
        </T>
      ) : null}
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]} accessible accessibilityLabel={`${mine ? 'You' : 'Mera Maidaan support'}: ${m.body}`}>
        <T size={15} w={500} color={mine ? fk.white : fk.navy} lh={21}>
          {m.body}
        </T>
        {m.attachments.length ? (
          <View style={styles.photos}>
            {m.attachments.map((f, i) => (
              <Pressable key={`${f.uri}${i}`} onPress={() => onPhoto(f)} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${i + 1}, open full screen`}>
                <Image source={{ uri: f.uri }} style={styles.photo} contentFit="cover" />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
      {mine ? (
        <T size={11.5} w={500} color={fk.label}>
          {when(m.createdAt)}
          {diagnostics ? ` · sent with app ${diagnostics.appVersion}, ${diagnostics.os}, ${diagnostics.device}` : ''}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  flex: { flex: 1 },
  pad: { padding: 16 },
  body: { padding: 14, gap: 14, paddingBottom: 20 },
  msg: { gap: 4, maxWidth: '86%' },
  msgMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  msgTheirs: { alignSelf: 'flex-start' },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
  bubbleMine: { backgroundColor: fk.navy, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderBottomLeftRadius: 6 },
  photos: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  photo: { width: 76, height: 76, borderRadius: 10, backgroundColor: '#EEF1F8' },
  solved: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, padding: 14, gap: 12 },
  solvedBtns: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  btn: { flexGrow: 1, flexBasis: 140, minHeight: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  btnNavy: { backgroundColor: fk.navy },
  btnOutline: { borderWidth: 1.5, borderColor: '#DFE4EE', backgroundColor: fk.white },
  closedNote: { marginTop: 4 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingTop: 10, paddingHorizontal: 12, backgroundColor: fk.white, borderTopWidth: 1, borderTopColor: '#E3E8F2' },
  replyInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 140,
    borderWidth: 1.5,
    borderColor: '#E3E8F2',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: 15,
    color: fk.navy,
    fontFamily: fontFamily.bodyMedium,
  },
  send: { width: 48, height: 48, borderRadius: 24, backgroundColor: fk.lime, alignItems: 'center', justifyContent: 'center' },
  sendOff: { backgroundColor: '#E8ECF3' },
  viewer: { flex: 1, backgroundColor: 'rgba(3,10,30,0.95)', alignItems: 'center', justifyContent: 'center' },
  viewerImg: { width: '100%', height: '80%' },
  viewerClose: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
