import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { T } from '@/screens/onboarding/kit';
import { BADGE_PALETTE, badgeOf, saveBadge, type Badge } from '@/services/badges';
import { actionErrorMessage } from '@/services/notConnected';
import { useToast } from '@/state/toast';
import { ch } from '@/theme';
import { Heavy } from './ChallengeSheet';
import { Crest } from './Crest';

type Mode = 'logo' | 'color' | 'default';
const MODES: { key: Mode; label: string }[] = [
  { key: 'logo', label: 'Logo' },
  { key: 'color', label: 'Colour' },
  { key: 'default', label: 'Default' },
];

/**
 * Profile → Badge: upload a logo (team) / photo (player), pick a colour (10), or keep the default
 * (white + initials). Saved on the profile and used by every crest (Challenge again, My challenges,
 * search, details). TODO(api): upload the image, then PUT the badge.
 */
export function BadgeSheet({ target, onClose }: { target: { id: string; name: string; initials: string; kind: 'team' | 'player' } | null; onClose: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState<Badge>({});
  const [mode, setMode] = useState<Mode>('default');
  // Start from the saved badge each time the sheet opens.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const id = target?.id ?? null;
  if (id !== openFor) {
    setOpenFor(id);
    if (id) {
      const b = badgeOf(id);
      setDraft(b);
      setMode(b.logo ? 'logo' : b.color ? 'color' : 'default');
    }
  }
  // What gets saved: only the chosen mode's value (switching to Default clears logo / colour).
  const preview: Badge = mode === 'logo' && draft.logo ? { logo: draft.logo, fit: draft.fit } : mode === 'color' && draft.color ? { color: draft.color } : {};
  const player = target?.kind === 'player';

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled && res.assets[0]) setDraft({ logo: res.assets[0].uri, fit: player ? 'cover' : 'contain' });
  };
  const save = async () => {
    if (!target) return;
    try {
      await saveBadge(target.id, preview);
    } catch (e) {
      return void toast.show(actionErrorMessage(e));
    }
    toast.show('Badge saved', undefined, { bar: true });
    onClose();
  };

  return (
    <BottomSheet
      visible={!!target}
      onClose={onClose}
      hideClose
      swipeToClose
      scrimColor={ch.overlay}
      sheetStyle={styles.sheet}
      handleStyle={styles.handle}
      accessibilityLabel={`${player ? 'Your' : 'Team'} badge`}
    >
      {target && (
        <View style={styles.in}>
          <View style={styles.head}>
            <Heavy size={24} accessibilityRole="header" style={styles.flex}>
              {player ? 'Your badge' : 'Team badge'}
            </Heavy>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
              <Ionicons name="close" size={22} color={ch.navy} />
            </Pressable>
          </View>
          <View style={styles.previewRow}>
            <PreviewCrest id={target.id} name={target.name} initials={target.initials} badge={preview} />
            <View style={styles.flex}>
              <T size={16} w={800} color={ch.text} numberOfLines={1}>
                {target.name}
              </T>
              <T size={13} w={500} color={ch.muted}>
                Shown wherever your {player ? 'name' : 'team'} appears in challenges.
              </T>
            </View>
          </View>

          <View style={styles.modes} accessibilityRole="radiogroup">
            {MODES.map((m) => {
              const on = m.key === mode;
              return (
                <Pressable key={m.key} onPress={() => setMode(m.key)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.mode, on && styles.modeOn]}>
                  <T size={14} w={700} color={on ? ch.white : ch.navy}>
                    {m.key === 'logo' && player ? 'Photo' : m.label}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {mode === 'logo' && (
            <Pressable onPress={pick} accessibilityRole="button" style={styles.upload}>
              <Ionicons name="image-outline" size={20} color={ch.navy} />
              <T size={15} w={700} color={ch.navy}>
                {draft.logo ? `Change ${player ? 'photo' : 'logo'}` : `Upload ${player ? 'photo' : 'logo'}`}
              </T>
            </Pressable>
          )}
          {mode === 'color' && (
            <View style={styles.palette}>
              {BADGE_PALETTE.map((c) => {
                const on = draft.color === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setDraft({ color: c })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`Colour ${BADGE_PALETTE.indexOf(c) + 1}`}
                    style={[styles.swatchRing, on && styles.swatchOn]}
                  >
                    <View style={[styles.swatch, { backgroundColor: c }]} />
                  </Pressable>
                );
              })}
            </View>
          )}
          {mode === 'default' && (
            <T size={13} w={500} color={ch.muted}>
              A white circle with your initials.
            </T>
          )}

          <Pressable onPress={save} accessibilityRole="button" style={styles.save}>
            <T size={17} w={800} color={ch.navy}>
              Save badge
            </T>
          </Pressable>
        </View>
      )}
    </BottomSheet>
  );
}

/** The crest as it will look with the unsaved choice. */
function PreviewCrest({ id, name, initials, badge }: { id: string; name: string; initials: string; badge: Badge }) {
  return <Crest id={id} name={name} initials={initials} size={64} badge={badge} label={`Badge preview for ${name}`} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  sheet: { paddingTop: 10, paddingHorizontal: 18, paddingBottom: 28, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  handle: { width: 44, height: 5, backgroundColor: ch.dash, marginBottom: 10 },
  in: { gap: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: ch.grey, alignItems: 'center', justifyContent: 'center' },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  modes: { flexDirection: 'row', gap: 8 },
  mode: { height: 36, borderRadius: 18, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: ch.white, borderWidth: 1.5, borderColor: ch.border },
  modeOn: { backgroundColor: ch.navy, borderColor: ch.navy },
  upload: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: ch.navy,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatchRing: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderColor: ch.navy },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  save: { height: 56, borderRadius: 28, backgroundColor: ch.neon, alignItems: 'center', justifyContent: 'center' },
});
