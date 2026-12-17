import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Image as PlainImage, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { AVATAR_IDS, AVATAR_SVG, type AvatarId } from '@/account/avatars';
import { clampCrop, CROP_START, cropStart, type Crop } from '@/account/crop';
import { isMinor } from '@/account/details';
import { fill } from '@/account/format';
import { initials } from '@/account/lists';
import { photoProblem, type SavedPhoto } from '@/account/photos';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Skeleton } from '@/components/ui/Skeleton';
import { initialsColorOn, NAME_COLORS } from '@/config/squad';
import { useT } from '@/i18n';
import { avatarPhoto, canCutOut, cutOut, smallPhoto } from '@/services/cutout';
import { describePhoto, forgetPhoto, galleryBlocked, loadPhotos, pickPhoto } from '@/services/photos';
import type { MockUser } from '@/state/session';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { CropBox } from './CropBox';
import { Btn } from './kit';
import { useBusy } from './pageParts';
import { useMyPhoto } from './useMyPhoto';

const PLAYER = require('../../../assets/images/account-player.webp');
/** 'default', 'art:<id>', 'initials:<colour>' or 'photo:<uri>'. */
type Pick = string;
const currentPick = (u: MockUser): Pick => (u.avatar?.kind === 'art' ? `art:${u.avatar.id}` : u.avatar?.kind === 'initials' ? `initials:${u.avatar.color}` : u.photo ? `photo:${u.photo}` : 'default');
/** `w` and `h` belong to the picture on show: the original, or the cut-out trimmed to the player. */
type Size = { w: number; h: number };
type Draft = Size & { photo: SavedPhoto; full: Size; cut: (Size & { uri: string }) | null; showCut: boolean; note: string; crop: Crop };

const sizeOf = (uri: string) => new Promise<{ w: number; h: number }>((ok, no) => PlainImage.getSize(uri, (w, h) => (w && h ? ok({ w, h }) : no(new Error('size'))), no));

/** "Choose Profile Photo": drawn avatars, initials on a colour, the player's own photos, or a new one from the gallery. */
export function PhotoSheet({ user, open, onClose }: { user: MockUser; open: boolean; onClose: () => void }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.photo;
  const toast = useToast();
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { choose } = useMyPhoto();
  const { busy, run } = useBusy();
  const now = currentPick(user);
  const [pick, setPick] = useState<Pick>(now);
  const [list, setList] = useState<SavedPhoto[] | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<{ text: string; settings?: boolean } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPick(now);
      setSure(false);
      setError(null);
      setDraft(null);
    }
  }
  const shot = useRef<ComponentRef<typeof View>>(null);
  const art = useRef<ComponentRef<typeof View>>(null);
  const ownCut = user.avatar?.kind === 'cutout';
  const ownPhoto = user.avatar?.kind === 'art' ? undefined : user.photo;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    (async () => {
      const saved = await loadPhotos(user.id);
      const all = ownPhoto && !saved.some((p) => p.uri === ownPhoto) ? [{ ...(await describePhoto(ownPhoto)), cut: ownCut }, ...saved] : saved;
      if (alive) setList(all);
    })();
    return () => {
      alive = false;
    };
  }, [open, user.id, ownPhoto, ownCut]);

  const act = (key: string, failed: string, job: () => Promise<unknown>) =>
    run(key, async () => {
      setSure(false);
      setError(null);
      try {
        await job();
      } catch {
        setError({ text: failed });
      }
    });
  const done = () => {
    toast.show(A.saved);
    onClose();
  };
  const select = (p: Pick) => {
    setPick(p);
    setSure(false);
    setError(null);
  };

  const save = () =>
    act('save', P.saveFailed, async () => {
      const [kind, value = ''] = [pick.split(':')[0], pick.slice(pick.indexOf(':') + 1)];
      if (kind === 'photo') {
        const photo = list?.find((p) => p.uri === value);
        if (!photo) throw new Error('gone');
        await choose(user, { kind: 'photo', photo });
      } else if (kind === 'art') {
        const id = value as AvatarId;
        if (!art.current) throw new Error('not drawn');
        await choose(user, { kind: 'art', id, photo: await avatarPhoto(art.current, AVATAR_SVG[id]) });
      } else await choose(user, kind === 'initials' ? { kind: 'initials', color: value } : { kind: 'default' });
      done();
    });

  const upload = () =>
    act('upload', P.galleryFailed, async () => {
      const photo = await pickPhoto(false).catch(async (e) => {
        if (!(await galleryBlocked())) throw e;
        setError({ text: P.blocked, settings: true });
        return null;
      });
      if (!photo) return;
      if (photoProblem(photo) === 'type') return setError({ text: P.problem.type });
      const size = await sizeOf(photo.uri).catch(() => null);
      if (!size) return setError({ text: P.problem.unreadable });
      const d: Draft = { photo, ...size, full: size, cut: null, showCut: false, note: P.cropHint, crop: CROP_START };
      setDraft(canCutOut() ? { ...d, note: P.removing } : d);
      if (canCutOut()) await clean(d);
    });
  const clean = async (d: Draft) => {
    const r = await cutOut(d.photo.uri);
    const size = r.ok ? await sizeOf(r.uri).catch(() => null) : null;
    setDraft((x) => x && (r.ok && size ? withCut(x, { uri: r.uri, ...size }) : { ...x, note: !r.ok && r.why === 'old-phone' ? P.oldPhone : P.cutFailed }));
  };
  const withCut = (d: Draft, cut: NonNullable<Draft['cut']>): Draft => ({ ...d, w: cut.w, h: cut.h, cut, showCut: true, note: `${P.removed} ${P.cropHint}`, crop: cropStart(cut.w, cut.h, box, true) });
  const swap = () => {
    if (!draft) return;
    if (draft.showCut) return setDraft({ ...draft, ...draft.full, showCut: false, note: P.cropHint, crop: CROP_START });
    if (draft.cut) return setDraft(withCut(draft, draft.cut));
    setDraft({ ...draft, note: P.removing });
    act('clean', P.cutFailed, () => clean(draft));
  };
  const shownUri = draft ? (draft.showCut && draft.cut ? draft.cut.uri : draft.photo.uri) : '';
  const box = Math.min(260, width - 80, Math.max(180, height - insets.top - insets.bottom - 400));
  const saveDraft = () =>
    act('save', P.saveFailed, async () => {
      if (!draft || !shot.current) return;
      const photo = await smallPhoto(shot.current, { uri: shownUri, w: draft.w, h: draft.h, box, crop: draft.crop }, draft.showCut);
      const bad = photoProblem(photo);
      if (bad) return setError({ text: P.problem[bad] });
      await choose(user, { kind: 'photo', photo });
      done();
    });

  const photos = (list ?? []).filter((p) => !gone.includes(p.uri));
  const picked = photos.find((p) => pick === `photo:${p.uri}`);
  const remove = () => {
    if (!picked) return;
    if (!sure) return setSure(true);
    act('remove', A.couldNotSave, async () => {
      if (picked.uri === ownPhoto) await choose(user, { kind: 'default' });
      setList(await forgetPhoto(user.id, picked.uri));
      setPick(picked.uri === ownPhoto ? 'default' : now);
      toast.show(A.saved);
    });
  };
  const artId = pick.startsWith('art:') ? (pick.slice(4) as AvatarId) : null;

  return (
    <BottomSheet visible={open} onClose={busy ? () => {} : onClose} hideClose accessibilityLabel={P.title} swipeToClose={!busy}>
      <View style={st.head}>
        <AT size={21} w={800} accessibilityRole="header" style={st.flex}>
          {draft ? P.crop : P.title}
        </AT>
        <Pressable onPress={onClose} disabled={!!busy} accessibilityRole="button" accessibilityLabel={A.close} style={st.close}>
          <Ionicons name="close" size={22} color={ac.navy} />
        </Pressable>
      </View>

      {draft ? (
        <View style={st.crop}>
          <View>
            <CropBox cut={draft.showCut} uri={shownUri} w={draft.w} h={draft.h} box={box} crop={draft.crop} onCrop={(crop) => setDraft((d) => d && { ...d, crop })} shot={shot} off={!!busy} />
            {busy ? <ActivityIndicator size="large" style={StyleSheet.absoluteFill} color={ac.navy} /> : null}
          </View>
          <AT size={14} color={ac.text2} lh={1.35} style={st.center} accessibilityLiveRegion="polite">
            {draft.note}
          </AT>
          {canCutOut() ? <Btn label={draft.showCut ? P.keepBg : P.removeBg} kind="tint" small onPress={swap} disabled={!!busy} /> : null}
        </View>
      ) : (
        <ScrollView style={{ maxHeight: Math.max(200, height - insets.top - insets.bottom - 250) }} contentContainerStyle={st.body} showsVerticalScrollIndicator={false}>
          <Pressable onPress={upload} disabled={!!busy} accessibilityRole="button" accessibilityLabel={`${P.upload}. ${P.uploadSub}`} style={({ pressed }) => [st.upload, pressed && st.pressed]}>
            <View style={st.uploadIcon}>{busy === 'upload' ? <ActivityIndicator color={ac.navy} /> : <Ionicons name="image" size={22} color={ac.navy} />}</View>
            <View style={st.flex}>
              <AT size={16} w={800} color={ac.white}>
                {P.upload}
              </AT>
              <AT size={13} color={ac.onNavyMuted}>
                {P.uploadSub}
              </AT>
            </View>
            <Ionicons name="chevron-forward" size={20} color={ac.lime} />
          </Pressable>

          <Group title={P.avatars}>
            <Tile three label={P.ids.default} on={pick === 'default'} onPress={() => select('default')} off={!!busy}>
              <View style={[st.face, st.navyFace]}>
                <Image source={PLAYER} style={st.player} contentFit="contain" accessible={false} />
              </View>
            </Tile>
            {AVATAR_IDS.map((id) => (
              <Tile key={id} three label={P.ids[id]} on={pick === `art:${id}`} onPress={() => select(`art:${id}`)} off={!!busy}>
                <View style={st.face}>
                  <SvgXml xml={AVATAR_SVG[id]} width="100%" height="100%" />
                </View>
              </Tile>
            ))}
          </Group>

          <Group title={P.initials}>
            {NAME_COLORS.map((c) => (
              <Tile key={c.id} label={c.name} a11y={fill(P.initialsOn, { color: c.name })} on={pick === `initials:${c.hex}`} onPress={() => select(`initials:${c.hex}`)} off={!!busy}>
                <View style={[st.face, { backgroundColor: c.hex }]}>
                  <AT size={22} w={800} color={initialsColorOn(c.hex)} maxFontSizeMultiplier={1.2}>
                    {initials(user.name)}
                  </AT>
                </View>
              </Tile>
            ))}
          </Group>

          <Group title={P.mine}>
            {list === null ? (
              <Skeleton width={64} height={64} r={32} />
            ) : photos.length ? (
              photos.map((p, i) => (
                <Tile key={p.uri} a11y={fill(P.photoN, { n: i + 1 })} on={pick === `photo:${p.uri}`} onPress={() => select(`photo:${p.uri}`)} off={!!busy}>
                  <Image source={{ uri: p.uri }} style={[st.face, st.lime]} contentFit="cover" accessible={false} onError={() => setGone((g) => [...g, p.uri])} />
                </Tile>
              ))
            ) : (
              <AT size={14} color={ac.text2} lh={1.35}>
                {P.none}
              </AT>
            )}
          </Group>
          {picked ? <Btn label={sure ? P.removeSure : P.remove} kind={sure ? 'red' : 'outline'} small icon="trash-outline" onPress={remove} busy={busy === 'remove'} disabled={!!busy} /> : null}
          {isMinor(user.dob ?? null, new Date()) ? (
            <AT size={13} color={ac.text2} lh={1.35}>
              {P.noteMinor}
            </AT>
          ) : null}
        </ScrollView>
      )}

      {error ? (
        <View style={st.error} accessibilityRole="alert">
          <AT size={14} color={ac.red} lh={1.35} style={st.flex}>
            {error.text}
          </AT>
          {error.settings ? <Btn label={P.settings} kind="tint" small onPress={() => Linking.openSettings().catch(() => {})} /> : null}
        </View>
      ) : null}
      <View style={st.foot}>
        {draft ? (
          <>
            <RoundBtn icon="remove" label={P.zoomOut} onPress={() => setDraft({ ...draft, crop: zoomed(draft, 1 / 1.25, box) })} off={!!busy} />
            <RoundBtn icon="add" label={P.zoomIn} onPress={() => setDraft({ ...draft, crop: zoomed(draft, 1.25, box) })} off={!!busy} />
          </>
        ) : null}
        <Btn label={A.cancel} kind="outline" onPress={draft ? () => setDraft(null) : onClose} disabled={!!busy} style={st.flex} />
        <Btn label={P.save} kind="lime" onPress={draft ? saveDraft : save} busy={busy === 'save'} disabled={!!busy || (!draft && pick === now)} style={st.flex} />
      </View>

      {/* The chosen avatar drawn large, out of sight, ready to become a picture. */}
      {artId ? (
        <View ref={art} collapsable={false} style={st.art} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <SvgXml xml={AVATAR_SVG[artId]} width={320} height={320} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const zoomed = (d: Draft, k: number, box: number) => clampCrop({ ...d.crop, zoom: d.crop.zoom * k }, d.w, d.h, box, d.showCut);

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <View>
    <AT size={15} w={800} accessibilityRole="header" style={st.groupTitle}>
      {title}
    </AT>
    <View style={st.grid} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {children}
    </View>
  </View>
);

function RoundBtn({ icon, label, onPress, off }: { icon: 'add' | 'remove'; label: string; onPress: () => void; off: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.close, pressed && st.pressed]}>
      <Ionicons name={icon} size={22} color={ac.navy} />
    </Pressable>
  );
}

function Tile({ label, a11y, on, three, off, onPress, children }: { label?: string; a11y?: string; on: boolean; three?: boolean; off: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="radio" aria-checked={on} accessibilityLabel={a11y ?? label} style={({ pressed }) => [st.tile, three && st.third, pressed && st.pressed]}>
      <View style={[st.ring, three && st.ringBig, on && st.ringOn]}>
        {children}
        {on ? (
          <View style={st.tick}>
            <Ionicons name="checkmark" size={14} color={ac.lime} />
          </View>
        ) : null}
      </View>
      {label ? (
        <AT size={13} w={on ? 700 : 500} color={on ? ac.navy : ac.text2} numberOfLines={1}>
          {label}
        </AT>
      ) : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.75 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  close: { width: 46, height: 46, borderRadius: 23, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 18, paddingBottom: 8 },
  upload: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 20, backgroundColor: ac.navy, paddingHorizontal: 14, paddingVertical: 12 },
  uploadIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: ac.lime, alignItems: 'center', justifyContent: 'center' },
  groupTitle: { marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  tile: { width: '25%', alignItems: 'center', gap: 4 },
  third: { width: '33.333%' },
  ring: { width: 72, height: 72, borderRadius: 36, borderWidth: 2.5, borderColor: 'transparent', padding: 3 },
  ringBig: { width: 94, height: 94, borderRadius: 47 },
  ringOn: { borderColor: ac.navy },
  face: { width: '100%', height: '100%', borderRadius: 50, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ac.border },
  navyFace: { backgroundColor: ac.navy },
  lime: { backgroundColor: ac.lime },
  player: { width: '112%', height: '112%' },
  tick: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: ac.navy, borderWidth: 2, borderColor: ac.white, alignItems: 'center', justifyContent: 'center' },
  crop: { gap: 12, alignItems: 'center', paddingTop: 4 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: 12, borderRadius: 14, backgroundColor: ac.redTint },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  art: { position: 'absolute', left: -2000, top: 0, width: 320, height: 320 },
});
