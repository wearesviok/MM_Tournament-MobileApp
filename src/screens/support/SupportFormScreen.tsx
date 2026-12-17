import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import type { FileRef, SupportAbout, SupportAboutType, SupportTopic } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { CtaFooter, fk, FlowHeader } from '@/screens/organise/flowKit';
import { useOrganiseSession } from '@/screens/organise/kit';
import { isOrganiseError, organise } from '@/services/organise';
import { loadSupportDraft, saveSupportDraft, sendSupport, supportDiagnostics } from '@/services/support';
import { useToast } from '@/state/toast';
import { SUPPORT_LIMITS, SUPPORT_TOPIC_IDS, SUPPORT_TOPICS, topicOf } from '@/support/config';
import { fontFamily } from '@/theme';
import { IconTile } from './parts';

const ABOUT_ICON: Record<SupportAboutType, keyof typeof Ionicons.glyphMap> = { tournament: 'trophy-outline', team: 'people-outline', match: 'football-outline' };
const ABOUT_KIND: Record<SupportAboutType, string> = { tournament: 'Tournament', team: 'Team', match: 'Match' };

/**
 * /support/new: one form for every topic (board THelpForm). `topic`, and for "Get help" on a tournament
 * `aboutType`/`aboutId`/`aboutLabel`, come as params; `text` starts the message (a payment's reference). What is typed is kept as a draft until it is sent.
 */
export function SupportFormScreen() {
  const p = useLocalSearchParams<{ topic?: string; aboutType?: string; aboutId?: string; aboutLabel?: string; text?: string }>();
  useOrganiseSession();
  const toast = useToast();
  const preset: SupportAbout | null =
    p.aboutId && (p.aboutType === 'tournament' || p.aboutType === 'team' || p.aboutType === 'match') ? { type: p.aboutType, id: p.aboutId, label: p.aboutLabel ?? '' } : null;
  const [topic, setTopic] = useState<SupportTopic>(SUPPORT_TOPIC_IDS.includes(p.topic as SupportTopic) ? (p.topic as SupportTopic) : 'general');
  const [about, setAbout] = useState<SupportAbout | null>(preset);
  const [body, setBody] = useState(p.text ?? '');
  const [photos, setPhotos] = useState<FileRef[]>([]);
  const [options, setOptions] = useState<SupportAbout[] | null>(null);
  const [sheet, setSheet] = useState<'topic' | 'about' | null>(null);
  const [empty, setEmpty] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const sent = useRef(false);
  const loaded = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // Phones grow a multiline field with its text; the web needs its height set.
  const [webH, setWebH] = useState(136);
  const t = topicOf(topic);
  const problem = topic === 'problem';

  // The draft for this topic, and what it can be about.
  useEffect(() => {
    let live = true;
    loadSupportDraft(topic).then((d) => {
      if (!live) return;
      if (d) {
        // Opened about a payment: its reference comes first, then whatever an older draft said.
        setBody(p.text && !d.body.startsWith(p.text) ? `${p.text}${d.body}`.slice(0, SUPPORT_LIMITS.messageMax) : d.body);
        setPhotos(d.photos);
        if (!preset) setAbout(d.about);
      }
      loaded.current = true;
    });
    organise
      .supportAboutOptions()
      .then((o) => live && setOptions(o))
      .catch(() => live && setOptions([]));
    return () => {
      live = false;
    };
    // Once, on open: later topic changes keep what is typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep what is typed as a draft (also covers leaving the screen).
  useEffect(() => {
    if (!loaded.current || sent.current) return;
    const h = setTimeout(() => saveSupportDraft(topic, { body, about, photos }), 300);
    return () => clearTimeout(h);
  }, [topic, body, about, photos]);

  const changeTopic = (next: SupportTopic) => {
    setSheet(null);
    if (next === topic) return;
    saveSupportDraft(topic, null);
    setTopic(next);
  };

  const addPhoto = async () => {
    setPhotoNote(null);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: SUPPORT_LIMITS.photosMax - photos.length,
    });
    if (res.canceled) return;
    const room = SUPPORT_LIMITS.photosMax - photos.length;
    const picked = res.assets.slice(0, room);
    const tooBig = picked.filter((a) => (a.fileSize ?? 0) > SUPPORT_LIMITS.photoBytes);
    const ok = picked
      .filter((a) => (a.fileSize ?? 0) <= SUPPORT_LIMITS.photoBytes)
      .map((a): FileRef => {
        const mimeType = a.mimeType ?? 'image/jpeg';
        return { uri: a.uri, name: a.fileName ?? `photo.${mimeType.split('/')[1] ?? 'jpg'}`, mimeType, sizeBytes: a.fileSize ?? 400_000 };
      });
    setPhotos((x) => [...x, ...ok].slice(0, SUPPORT_LIMITS.photosMax));
    if (tooBig.length) setPhotoNote(tooBig.length === 1 ? 'That photo is over 5 MB. Pick a smaller one.' : 'Some photos are over 5 MB and weren’t added.');
    else if (res.assets.length > room) setPhotoNote(`You can add up to ${SUPPORT_LIMITS.photosMax} photos.`);
  };

  const send = async () => {
    if (sending.current) return;
    if (!body.trim()) {
      setEmpty(true);
      return;
    }
    sending.current = true;
    setBusy(true);
    setFailed(null);
    try {
      await sendSupport(() => organise.createSupportRequest({ topic, about, body, attachments: photos, diagnostics: problem ? supportDiagnostics() : null }));
      sent.current = true;
      await saveSupportDraft(topic, null);
      toast.show('Sent · we’ll notify you when we reply');
      router.dismissTo('/support');
    } catch (e) {
      setFailed(isOrganiseError(e, 'RATE_LIMITED') || isOrganiseError(e, 'VALIDATION') ? e.message : 'Couldn’t send. Try again.');
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  const showAbout = !!preset || !!options?.length;
  const aboutChoices = [...(preset && !options?.some((o) => o.type === preset.type && o.id === preset.id) ? [preset] : []), ...(options ?? [])];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader title={t.title} sub="Help & support" onBack={() => router.back()} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.gap8}>
            <Label>Topic</Label>
            <Pressable
              onPress={() => setSheet('topic')}
              accessibilityRole="button"
              accessibilityLabel={`Topic: ${t.title}. Change`}
              style={({ pressed }) => [styles.field, pressed && { opacity: 0.8 }]}
            >
              <IconTile icon={t.icon} size={36} />
              <T size={15} w={800} color={fk.navy} style={styles.flex} numberOfLines={1}>
                {t.title}
              </T>
              <T size={14} w={800} color={fk.blue}>
                Change
              </T>
            </Pressable>
          </View>

          {showAbout ? (
            <View style={styles.gap8}>
              <Label>About · optional</Label>
              <Pressable
                onPress={() => setSheet('about')}
                accessibilityRole="button"
                accessibilityLabel={`About: ${about ? about.label : 'Nothing specific'}. Change`}
                style={({ pressed }) => [styles.field, pressed && { opacity: 0.8 }]}
              >
                <IconTile icon={about ? ABOUT_ICON[about.type] : 'remove-outline'} size={36} />
                <View style={styles.flex}>
                  <T size={15} w={800} color={about ? fk.navy : fk.meta} numberOfLines={1}>
                    {about ? about.label : 'Nothing specific'}
                  </T>
                  {about ? (
                    <T size={12.5} w={500} color={fk.meta}>
                      {ABOUT_KIND[about.type]}
                    </T>
                  ) : null}
                </View>
                <Ionicons name="chevron-down" size={18} color={fk.meta} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.gap8}>
            <View style={styles.labelRow}>
              <Label>{problem ? 'What went wrong?' : 'Your message'}</Label>
              <T size={12} w={600} color={body.length > SUPPORT_LIMITS.messageMax - 50 ? fk.red : fk.label}>
                {body.length} / {SUPPORT_LIMITS.messageMax}
              </T>
            </View>
            <TextInput
              value={body}
              onChangeText={(v) => {
                setBody(v);
                if (v.trim()) setEmpty(false);
                setFailed(null);
              }}
              placeholder={problem ? 'What were you doing, and what happened?' : 'Type your question here'}
              placeholderTextColor={fk.label}
              multiline
              maxLength={SUPPORT_LIMITS.messageMax}
              textAlignVertical="top"
              accessibilityLabel={problem ? 'What went wrong?' : 'Your message'}
              accessibilityHint={empty ? 'Required. Write a short message' : 'Required'}
              onContentSizeChange={Platform.OS === 'web' ? (e) => setWebH(Math.min(320, Math.max(136, Math.ceil(e.nativeEvent.contentSize.height)))) : undefined}
              style={[styles.input, Platform.OS === 'web' && { height: webH }, empty && styles.inputErr]}
            />
            {empty ? (
              <T size={13} w={600} color={fk.red} accessibilityLiveRegion="polite">
                Write a short message
              </T>
            ) : null}
          </View>

          <View style={styles.gap8}>
            <Label>Photos · optional</Label>
            {photos.length ? (
              <View style={styles.thumbs}>
                {photos.map((f, i) => (
                  <View key={`${f.uri}${i}`} style={styles.thumb}>
                    <Image source={{ uri: f.uri }} style={styles.thumbImg} contentFit="cover" accessibilityLabel={`Photo ${i + 1}`} />
                    <Pressable
                      onPress={() => setPhotos((x) => x.filter((_, j) => j !== i))}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove photo ${i + 1}`}
                      hitSlop={8}
                      style={styles.remove}
                    >
                      <Ionicons name="close" size={14} color={fk.white} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
            {photos.length < SUPPORT_LIMITS.photosMax ? (
              <Pressable onPress={addPhoto} accessibilityRole="button" style={({ pressed }) => [styles.addPhoto, pressed && { opacity: 0.8 }]}>
                <Ionicons name="image-outline" size={18} color={fk.navy} />
                <T size={14} w={800} color={fk.navy}>
                  Add photo or screenshot
                </T>
              </Pressable>
            ) : null}
            <T size={12.5} w={500} color={photoNote ? fk.red : fk.meta}>
              {photoNote ?? `Up to ${SUPPORT_LIMITS.photosMax} images, 5 MB each`}
            </T>
          </View>

          <View style={styles.note}>
            <Ionicons name="notifications-outline" size={16} color={fk.meta} />
            <T size={13} w={500} color={fk.body} lh={18} style={styles.flex}>
              We’ll reply here and notify you.{problem ? ' Your app version and phone model are sent with this report.' : ''}
            </T>
          </View>

          {failed ? (
            <View style={styles.failed} accessibilityLiveRegion="assertive">
              <Ionicons name="alert-circle-outline" size={16} color={fk.red} />
              <T size={13.5} w={700} color={fk.red} style={styles.flex}>
                {failed}
              </T>
            </View>
          ) : null}
        </ScrollView>
        <CtaFooter label={busy ? 'Sending…' : 'Send to support'} a11yLabel="Send to support" onPress={send} busy={busy} />
      </KeyboardAvoidingView>

      <BottomSheet visible={sheet === 'topic'} onClose={() => setSheet(null)} title="Topic">
        {SUPPORT_TOPICS.map((x, i) => (
          <SheetRow key={x.id} icon={x.icon} title={x.title} line={x.line} on={x.id === topic} divider={i > 0} onPress={() => changeTopic(x.id)} />
        ))}
      </BottomSheet>
      <BottomSheet visible={sheet === 'about'} onClose={() => setSheet(null)} title="About">
        <ScrollView style={styles.sheetList}>
          <SheetRow
            icon="remove-outline"
            title="Nothing specific"
            on={!about}
            onPress={() => {
              setAbout(null);
              setSheet(null);
            }}
          />
          {aboutChoices.map((o) => (
            <SheetRow
              key={`${o.type}:${o.id}`}
              icon={ABOUT_ICON[o.type]}
              title={o.label}
              line={ABOUT_KIND[o.type]}
              on={about?.type === o.type && about.id === o.id}
              divider
              onPress={() => {
                setAbout(o);
                setSheet(null);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <T size={12} w={800} color={fk.label} em={0.1} upper>
      {children}
    </T>
  );
}

function SheetRow({
  icon,
  title,
  line,
  on,
  divider,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  line?: string;
  on: boolean;
  divider?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [styles.sheetRow, divider && styles.divider, pressed && { opacity: 0.7 }]}
    >
      <IconTile icon={icon} size={36} />
      <View style={styles.flex}>
        <T size={15} w={800} color={fk.navy} numberOfLines={2}>
          {title}
        </T>
        {line ? (
          <T size={12.5} w={500} color={fk.meta} numberOfLines={1}>
            {line}
          </T>
        ) : null}
      </View>
      {on ? <Ionicons name="checkmark-circle" size={22} color={fk.green} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.white },
  flex: { flex: 1, minWidth: 0 },
  body: { padding: 18, gap: 18, paddingBottom: 32 },
  gap8: { gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  field: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1.5,
    borderColor: '#E3E8F2',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  input: {
    minHeight: 136,
    maxHeight: 320,
    borderWidth: 1.5,
    borderColor: '#E3E8F2',
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    lineHeight: 21,
    color: fk.navy,
    fontFamily: fontFamily.bodyMedium,
  },
  inputErr: { borderColor: fk.red },
  thumbs: { flexDirection: 'row', gap: 10 },
  thumb: { width: 84, height: 84, borderRadius: 12, overflow: 'hidden', backgroundColor: '#EEF1F8' },
  thumbImg: { width: '100%', height: '100%' },
  remove: { position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(7,27,73,0.8)', alignItems: 'center', justifyContent: 'center' },
  addPhoto: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#C3CADB',
    borderRadius: 14,
  },
  note: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, backgroundColor: fk.note, alignItems: 'flex-start' },
  failed: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, backgroundColor: fk.redTint, alignItems: 'center' },
  sheetList: { maxHeight: 420 },
  sheetRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF1F6' },
});
