import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { ActivityIndicator, Image as PlainImage, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fill } from '@/account/format';
import { BACKDROP_HEX, BACKDROPS, clampPlace, headCut, SHAPES, startEdit, turnPlace, withBackdrop, withBody, zoomPlace, type Backdrop, type PhotoEdit, type Place, type Size } from '@/account/photoEdit';
import { photoProblem, type SavedPhoto } from '@/account/photos';
import { useT } from '@/i18n';
import { canCutOut, cutOut, squarePhoto } from '@/services/cutout';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Btn } from './kit';
import { CropFrame, PhotoShape, usePhotoTouch, type Shot } from './PhotoStage';

type Icon = ComponentProps<typeof Ionicons>['name'];
type Tool = 'remove' | 'position' | 'crop' | 'background';
type CutPic = Size & { uri: string; sample: boolean };
export type EditorPhoto = { uri: string; mimeType: string; /** How it was edited last time. */ edit?: PhotoEdit };

const sizeOf = (uri: string) => new Promise<Size>((ok, no) => PlainImage.getSize(uri, (w, h) => (w > 1 && h > 1 ? ok({ w, h }) : no(new Error('size'))), no));

/**
 * Full-screen photo editor: removes the background on the phone, then lets the player place, zoom, turn and crop the
 * photo and choose what is behind them. `onSave` gets the finished square with the untouched upload and the edit.
 */
export function PhotoEditor({ photo, onCancel, onSave }: { photo: EditorPhoto; onCancel: () => void; onSave: (p: SavedPhoto) => Promise<void> }) {
  const { dict } = useT();
  const P = dict.account.photo;
  const E = P.editor;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [full, setFull] = useState<Size | null>(null);
  const [cut, setCut] = useState<CutPic | null>(null);
  const [edit, setEdit] = useState<PhotoEdit | null>(null);
  const [tool, setTool] = useState<Tool>('position');
  const [cutting, setCutting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [frame, setFrame] = useState(1);
  const square = useRef<ComponentRef<typeof View>>(null);
  /** Only the newest try counts; cancelling moves this on. */
  const turn = useRef(0);

  const remove = useCallback(
    async (size: Size, before?: PhotoEdit) => {
      const mine = ++turn.current;
      setCutting(true);
      setNote(null);
      const r = await cutOut(photo.uri);
      const s = r.ok ? await sizeOf(r.uri).catch(() => null) : null;
      if (mine !== turn.current) return;
      setCutting(false);
      if (r.ok && s) {
        const pic = { ...s, uri: r.uri, sample: !!r.sample };
        setCut(pic);
        setEdit(before ?? startEdit(pic, size));
        setNote({ text: r.sample ? E.sample : E.removed });
        return;
      }
      setCut(null);
      // Without a cut-out only the original background is possible.
      setEdit((e) => ({ ...(before ?? e ?? startEdit(null, size)), back: 'original' }));
      setTool('remove');
      setNote({ bad: true, text: !r.ok && r.why === 'old-phone' ? E.oldPhone : !r.ok && r.why === 'no-tool' ? E.noTool : Platform.OS === 'android' ? E.failedAndroid : E.failed });
    },
    [photo.uri, E],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const size = await sizeOf(photo.uri).catch(() => null);
      if (!alive) return;
      if (!size) return setNote({ bad: true, text: P.problem.unreadable });
      setFull(size);
      setEdit(photo.edit ? { ...photo.edit, back: 'original' } : startEdit(null, size));
      // A photo last saved with its own background doesn't need the wait.
      if (photo.edit?.back === 'original') return;
      await remove(size, photo.edit);
    })();
    return () => {
      alive = false;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a view
      turn.current++;
    };
    // Once per photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.uri]);

  const free = edit?.back !== 'original';
  const pic = free && cut ? cut : full ? { ...full, uri: photo.uri } : null;
  const place = edit ? (free ? edit.cut : edit.original) : null;
  const shot: Shot | null = pic && place && edit ? { uri: pic.uri, w: pic.w, h: pic.h, place, back: edit.back, body: edit.whole } : null;
  const box = Math.floor(Math.max(170, Math.min(width - 40, 420, height - insets.top - insets.bottom - 372)));
  const off = !shot || cutting || saving;

  const put = (change: (p: Place) => Place) =>
    setEdit((e) => {
      if (!e || !pic) return e;
      const f = e.back !== 'original';
      const next = clampPlace(change(f ? e.cut : e.original), pic, f);
      return f ? { ...e, cut: next } : { ...e, original: next };
    });
  const scale = (p: Place, by: number) => (pic ? zoomPlace(p, by, pic, free) : p);
  const touch = usePhotoTouch(box, off, (d) => put((p) => turnPlace(scale({ ...p, x: p.x + d.x, y: p.y + d.y }, d.zoom), d.turn)));
  const zoomBy = (k: number) => put((p) => scale(p, k));
  const setBack = (b: Backdrop) => {
    if (b !== 'original' && !cut) {
      // They asked for a colour, which needs the background gone first.
      if (full && edit) remove(full, withBackdrop(edit, b, null));
      return;
    }
    setEdit((e) => e && withBackdrop(e, b, cut));
    setNote(null);
  };
  const setBody = (whole: boolean) => {
    setEdit((e) => e && cut && withBody(e, whole, cut));
    setNote(null);
  };
  const reset = () => {
    if (!full) return;
    setEdit(startEdit(cut, full));
    setFrame(1);
    setNote({ text: E.wasReset });
  };
  const cancelCutting = () => {
    turn.current++;
    setCutting(false);
    setNote({ text: E.stopped });
    setTool('remove');
  };
  const save = async () => {
    if (!shot || !square.current || !edit || saving) return;
    setSaving(true);
    setNote(null);
    try {
      const out = await squarePhoto(square.current, shot);
      const bad = photoProblem(out);
      if (bad) return setNote({ bad: true, text: P.problem[bad] });
      await onSave({ ...out, ...(out.cut && edit.whole ? { whole: true } : {}), from: { uri: photo.uri, mimeType: photo.mimeType, edit } });
    } catch {
      setNote({ bad: true, text: P.saveFailed });
    } finally {
      setSaving(false);
    }
  };
  const percent = `${Math.round((place?.zoom ?? 1) * 100)}%`;

  return (
    <View style={[st.root, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) }]} accessibilityViewIsModal accessibilityLabel={E.title}>
      <View style={st.head}>
        <View style={st.flex}>
          <AT size={23} w={800} accessibilityRole="header">
            {E.title}
          </AT>
          <AT size={13} w={cut?.sample ? 700 : 400} color={cut?.sample ? ac.red : ac.text2} numberOfLines={1}>
            {cut?.sample ? E.sampleTag : E.live}
          </AT>
        </View>
        {/* Exactly how it will look in the app, live. */}
        <View accessible accessibilityRole="image" accessibilityLabel={E.liveA11y} style={st.live}>
          {shot ? <PhotoShape box={54} shot={shot} shape="circle" /> : null}
        </View>
      </View>

      <View style={st.middle}>
        <View
          style={{ width: box, height: box }}
          {...touch}
          accessible={tool !== 'crop'}
          accessibilityRole="adjustable"
          accessibilityLabel={P.cropA11y}
          accessibilityValue={{ text: percent }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => !off && zoomBy(e.nativeEvent.actionName === 'increment' ? 1.2 : 1 / 1.2)}
        >
          {shot && edit ? <PhotoShape box={box} shot={shot} shape={edit.shape} whole={tool === 'crop'} squareRef={square} onBad={() => setNote({ bad: true, text: P.problem.unreadable })} /> : null}
          {shot && edit && tool === 'crop' && !off ? (
            <CropFrame
              box={box}
              shape={edit.shape}
              scale={frame}
              onScale={setFrame}
              onDone={(s) => {
                setFrame(1);
                zoomBy(1 / s);
              }}
              label={E.cropCorner}
            />
          ) : null}
          {cutting || (!shot && !note) ? (
            <View style={st.wait} accessibilityLiveRegion="polite">
              <View style={st.waitCard}>
                <ActivityIndicator size="large" color={ac.navy} />
                <AT size={15} w={700} style={st.center}>
                  {cutting ? E.removing : E.opening}
                </AT>
                {cutting ? (
                  <>
                    <AT size={13} color={ac.text2} lh={1.35} style={st.center}>
                      {E.onPhone}
                    </AT>
                    <Btn label={E.stop} kind="outline" small onPress={cancelCutting} />
                  </>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>
      </View>

      <View style={st.zoom}>
        <Round icon="remove" label={P.zoomOut} onPress={() => zoomBy(1 / 1.15)} off={off} />
        <Pressable onPress={() => put((p) => scale(p, 1 / p.zoom))} disabled={off} accessibilityRole="button" accessibilityLabel={fill(E.zoomReset, { n: percent })} style={st.percent}>
          <AT size={14} w={700}>
            {percent}
          </AT>
        </Pressable>
        <Round icon="add" label={P.zoomIn} onPress={() => zoomBy(1.15)} off={off} />
      </View>

      <View style={st.note} accessibilityLiveRegion="polite">
        <AT size={13} w={note?.bad ? 600 : 400} color={note?.bad ? ac.red : ac.text2} lh={1.3} style={st.center} numberOfLines={3}>
          {note?.text ?? (pic && place && free && headCut(place, pic) ? E.headCut : E.hint[tool])}
        </AT>
      </View>

      <View style={st.panel}>
        {tool === 'remove' ? (
          <View style={st.row}>
            {cut ? (
              <>
                <Choice icon="body" label={E.whole} on={free && !!edit?.whole} onPress={() => setBody(true)} off={off} />
                <Choice icon="person" label={E.close} on={free && !edit?.whole} onPress={() => setBody(false)} off={off} />
                <Choice icon="image" label={E.withBg} on={!free} onPress={() => setBack('original')} off={off} />
              </>
            ) : (
              <Btn label={note?.bad ? E.again : P.removeBg} icon="sparkles" onPress={() => full && remove(full)} disabled={off || !canCutOut()} />
            )}
          </View>
        ) : tool === 'position' ? (
          <View style={st.row}>
            <Chip icon="swap-horizontal" label={E.centreX} onPress={() => put((p) => ({ ...p, x: 0 }))} off={off} />
            <Chip icon="swap-vertical" label={E.centreY} onPress={() => put((p) => ({ ...p, y: 0 }))} off={off} />
            <Chip icon="arrow-undo" label={E.left} a11y={E.leftA11y} onPress={() => put((p) => turnPlace(p, -90))} off={off} />
            <Chip icon="arrow-redo" label={E.right} a11y={E.rightA11y} onPress={() => put((p) => turnPlace(p, 90))} off={off} />
            <Chip icon="body" label={E.straight} a11y={E.straightA11y} onPress={() => put((p) => turnPlace(p, -p.turn))} off={off || !place?.turn} />
          </View>
        ) : tool === 'crop' ? (
          <View style={st.row} accessibilityRole="radiogroup" accessibilityLabel={E.tools.crop}>
            {SHAPES.map((s) => (
              <Choice key={s} icon={s === 'circle' ? 'ellipse-outline' : s === 'square' ? 'square-outline' : 'tablet-portrait-outline'} label={E.shapes[s]} on={edit?.shape === s} onPress={() => setEdit((e) => e && { ...e, shape: s })} off={off} />
            ))}
          </View>
        ) : (
          <View style={st.row} accessibilityRole="radiogroup" accessibilityLabel={E.tools.background}>
            {BACKDROPS.map((b) => (
              <Swatch key={b} back={b} label={E.backs[b]} on={edit?.back === b} original={photo.uri} onPress={() => setBack(b)} off={off || (b !== 'original' && !cut && !canCutOut())} />
            ))}
          </View>
        )}
      </View>

      <View style={st.bar}>
        {(['remove', 'position', 'crop', 'background'] as const).map((id) => (
          <ToolBtn
            key={id}
            icon={TOOL_ICON[id]}
            label={E.tools[id]}
            on={tool === id}
            onPress={() => {
              setTool(id);
              setFrame(1);
              setNote((n) => (n?.bad ? n : null));
            }}
            off={cutting || saving}
          />
        ))}
        <ToolBtn icon="refresh" label={E.tools.reset} onPress={reset} off={off} />
      </View>

      <View style={st.foot}>
        <Btn label={dict.account.cancel} kind="outline" onPress={onCancel} disabled={saving} style={st.flex} />
        <Btn label={E.save} kind="lime" onPress={save} busy={saving} disabled={off} style={st.flex} />
      </View>
    </View>
  );
}

const TOOL_ICON: Record<Tool, Icon> = { remove: 'cut-outline', position: 'move-outline', crop: 'crop-outline', background: 'color-palette-outline' };

function ToolBtn({ icon, label, on, onPress, off }: { icon: Icon; label: string; on?: boolean; onPress: () => void; off: boolean }) {
  const c = on ? ac.navy : ac.white;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" aria-selected={on} accessibilityLabel={label} style={({ pressed }) => [st.tool, on && st.toolOn, (pressed || off) && st.dim]}>
      <Ionicons name={icon} size={21} color={c} />
      <AT size={10.5} w={600} color={c} numberOfLines={2} style={st.center} maxFontSizeMultiplier={1.1}>
        {label}
      </AT>
    </Pressable>
  );
}

function Round({ icon, label, onPress, off }: { icon: Icon; label: string; onPress: () => void; off: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [st.round, (pressed || off) && st.dim]}>
      <Ionicons name={icon} size={22} color={ac.navy} />
    </Pressable>
  );
}

function Chip({ icon, label, a11y, onPress, off }: { icon: Icon; label: string; a11y?: string; onPress: () => void; off: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={a11y ?? label} style={({ pressed }) => [st.chip, (pressed || off) && st.dim]}>
      <Ionicons name={icon} size={20} color={ac.navy} />
      <AT size={11} w={600} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {label}
      </AT>
    </Pressable>
  );
}

function Choice({ icon, label, on, onPress, off }: { icon: Icon; label: string; on: boolean; onPress: () => void; off: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="radio" aria-checked={on} accessibilityLabel={label} style={({ pressed }) => [st.chip, on && st.chipOn, (pressed || off) && st.dim]}>
      <Ionicons name={icon} size={20} color={on ? ac.white : ac.navy} />
      <AT size={12} w={700} color={on ? ac.white : ac.navy} numberOfLines={1} maxFontSizeMultiplier={1.15}>
        {label}
      </AT>
    </Pressable>
  );
}

function Swatch({ back, label, on, original, onPress, off }: { back: Backdrop; label: string; on: boolean; original: string; onPress: () => void; off: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="radio" aria-checked={on} accessibilityLabel={label} style={({ pressed }) => [st.swatch, (pressed || off) && st.dim]}>
      <View style={[st.ring, on && st.ringOn]}>
        <View style={[st.dot, { backgroundColor: BACKDROP_HEX[back] ?? ac.white }]}>
          {back === 'original' ? <PlainImage source={{ uri: original }} style={st.fill} resizeMode="cover" /> : null}
          {back === 'clear' ? (
            <>
              <View style={[st.check, st.checkA]} />
              <View style={[st.check, st.checkB]} />
            </>
          ) : null}
        </View>
      </View>
      <AT size={11} w={on ? 700 : 500} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {label}
      </AT>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.white, paddingHorizontal: 14 },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  dim: { opacity: 0.5 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  live: { width: 54, height: 54 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', userSelect: 'none' },
  wait: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  waitCard: { maxWidth: 260, padding: 16, gap: 8, borderRadius: 20, backgroundColor: ac.white, boxShadow: ac.label, alignItems: 'center' },
  zoom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center' },
  percent: { minWidth: 64, height: 44, alignItems: 'center', justifyContent: 'center' },
  note: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 },
  panel: { height: 66, justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  chip: { flex: 1, minWidth: 0, maxWidth: 130, height: 56, borderRadius: 16, backgroundColor: ac.tint, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  chipOn: { backgroundColor: ac.navy },
  swatch: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, borderColor: 'transparent', padding: 2.5 },
  ringOn: { borderColor: ac.navy },
  dot: { flex: 1, borderRadius: 20, borderWidth: 1, borderColor: ac.radioOff, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  check: { position: 'absolute', width: '50%', height: '50%', backgroundColor: ac.segOff },
  checkA: { left: 0, top: 0 },
  checkB: { right: 0, bottom: 0 },
  bar: { flexDirection: 'row', gap: 2, marginTop: 8, padding: 5, borderRadius: 24, backgroundColor: ac.navy },
  tool: { flex: 1, minWidth: 0, height: 60, borderRadius: 19, alignItems: 'center', justifyContent: 'center', gap: 2 },
  toolOn: { backgroundColor: ac.lime },
  foot: { flexDirection: 'row', gap: 10, marginTop: 10 },
});
