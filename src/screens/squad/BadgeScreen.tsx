import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, usePreventRemove } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { photoProblem, type SavedPhoto } from '@/account/photos';
import { PageBackground } from '@/components/ui/PageBackground';
import { AVATAR_ICONS, initialsColorOn, LIME_NAME_COLOR, NAME_COLORS, nameColorName, sportLabel } from '@/config/squad';
import { useT } from '@/i18n';
import { useMyPhoto } from '@/screens/account/useMyPhoto';
import { T } from '@/screens/onboarding/kit';
import { cutOut } from '@/services/cutout';
import { keepPhotoFile } from '@/services/photoFiles';
import { describePhoto, pickPhoto as pickSavedPhoto } from '@/services/photos';
import { squadErrorText, squads } from '@/services/squads';
import { sportTiers } from '@/squad/tiers';
import type { AvatarUpdate, PlayerProfile, UserAvatar } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { lv } from '@/theme';
import { availabilityStatus, playerBadges } from './cards';
import { EmptyNote, ErrorNote, Label, Loading, PAGE_PAD, sq, SubHeader, useSquadSession } from './kit';
import { card, SquadCard } from './SquadCard';

type Draft = { avatar: UserAvatar; newPhoto: SavedPhoto | null };

/** Ask before leaving with unsaved changes (window.confirm on web, where Alert has no buttons). */
function confirmDiscard(run: () => void) {
  const title = 'Discard changes?';
  const body = "Your badge changes aren't saved yet.";
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${body}`)) run();
    return;
  }
  Alert.alert(title, body, [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: run },
  ]);
}

/** "Your badge": photo or icon, plus a name colour. Preview is the user's own squad card, live. */
export function BadgeScreen() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { requireAuth } = useLoginGate();
  const { me, isGuest } = useSquadSession();
  const { hydrated, user } = useSession();
  const { dict } = useT();
  const { keep } = useMyPhoto();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);

  // Guests are sent to sign in first (only once the saved session has loaded).
  useEffect(() => {
    if (hydrated && isGuest) requireAuth('squad');
  }, [hydrated, isGuest, requireAuth]);

  useEffect(() => {
    if (!me) return;
    let alive = true;
    squads
      .getPlayer(me.id)
      .then((p) => {
        if (!alive) return;
        setProfile(p);
        setDraft({ avatar: { ...p.avatar }, newPhoto: null });
      })
      .catch((e) => alive && setError(squadErrorText(e)));
    return () => {
      alive = false;
    };
  }, [me]);

  const original = profile?.avatar;
  const dirty = !!draft && !!original && (draft.newPhoto !== null || draft.avatar.photoUrl !== original.photoUrl || draft.avatar.iconId !== original.iconId || draft.avatar.nameColor !== original.nameColor);

  // Leaving without saving asks to discard (back button, swipe, hardware back, browser back).
  const allowLeave = usePreventRemove(dirty, ({ repeat }) => confirmDiscard(repeat));

  const back = () => (router.canGoBack() ? router.back() : router.replace('/players'));
  const set = (avatar: Partial<UserAvatar>, newPhoto?: SavedPhoto | null) => setDraft((d) => (d ? { avatar: { ...d.avatar, ...avatar }, newPhoto: newPhoto === undefined ? d.newPhoto : newPhoto } : d));

  const pickPhoto = async () => {
    setPicking(true);
    try {
      const p = await pickSavedPhoto();
      if (!p) return;
      const bad = photoProblem(p);
      if (bad) return toast.show(dict.account.photo.problem[bad]);
      // Background removed when the phone can do it, else the photo as it is. Uploading a photo clears the icon.
      const cut = await cutOut(p.uri, false);
      const clean = cut.ok && !cut.sample ? { ...(await describePhoto(cut.uri)), cut: true } : p;
      const next = photoProblem(clean) ? p : clean;
      set({ photoUrl: next.uri, iconId: null }, next);
    } catch {
      toast.show("Couldn't open your photos.");
    } finally {
      setPicking(false);
    }
  };

  const save = async () => {
    if (!draft || !original) return;
    const patch: AvatarUpdate = {};
    if (draft.avatar.nameColor !== original.nameColor) patch.nameColor = draft.avatar.nameColor;
    if (draft.newPhoto) patch.photo = null; // filled in below, once it is safe in the app's folder
    else if (!draft.avatar.photoUrl && original.photoUrl) patch.photo = null;
    if (draft.avatar.iconId !== original.iconId && !draft.newPhoto) patch.iconId = draft.avatar.iconId;
    setSaving(true);
    try {
      if (draft.newPhoto) patch.photo = await keepPhotoFile(draft.newPhoto);
      await squads.updateMyAvatar(patch);
      // The same photo shows on My Account and the bottom bar.
      const initialsNow = !draft.avatar.photoUrl && !draft.avatar.iconId;
      if (user && patch.photo) await keep(user, { kind: 'photo', photo: patch.photo });
      else if (user && patch.iconId) await keep(user, { kind: 'default' });
      else if (user && initialsNow && (patch.photo === null || patch.nameColor)) await keep(user, { kind: 'initials', color: draft.avatar.nameColor });
      toast.show('Badge saved');
      allowLeave();
      back();
    } catch (e) {
      toast.show(squadErrorText(e));
    } finally {
      setSaving(false);
    }
  };

  const shell = (body: React.ReactNode) => (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <PageBackground />
      <SubHeader title="Your badge" sub="How you show on squad cards" onBack={back} />
      {body}
    </View>
  );

  if (isGuest) return shell(<View style={styles.pad}><EmptyNote title="Sign in to set your badge" body="Pick a photo, an icon or a name colour once you're signed in." action="Sign in" onAction={() => requireAuth('squad')} /></View>);
  if (!profile || !draft) return shell(<View style={styles.pad}>{error ? <ErrorNote text={error} /> : <Loading />}</View>);

  const a = draft.avatar;
  const hasImage = !!a.photoUrl || !!a.iconId;
  const initial = (profile.name.trim()[0] ?? '?').toUpperCase();
  const colorName = nameColorName(a.nameColor);
  const tiers = sportTiers(profile.sports);
  const main = profile.sports.find((x) => x.sport === tiers[0]?.sport) ?? profile.sports[0];

  return shell(
    <>
      <ScrollView contentContainerStyle={[styles.pad, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <Label>Preview</Label>
        <SquadCard
          who={{ kind: 'person', user: { ...profile, avatar: a } }}
          name={profile.name}
          badges={playerBadges(profile.sports)}
          sub={main ? `${sportLabel(main.sport)} · ${main.position} · ${profile.location.city}` : profile.location.city}
          status={availabilityStatus(profile.availability)}
          wins={main?.wins ?? 0}
          points={main?.points ?? 0}
          onOpen={() => toast.show('This is how others see you')}
          openLabel={`Preview of your card: ${profile.name}`}
          action={{ kind: 'captain', label: 'This is how others see you', onPress: () => toast.show('This is how others see you') }}
        />

        <Label style={styles.section}>Photo or icon</Label>
        <View style={styles.card}>
          <View style={styles.photoRow}>
            <Pressable onPress={pickPhoto} disabled={picking} accessibilityRole="button" accessibilityLabel={a.photoUrl ? 'Upload a different photo' : 'Upload a photo'} style={({ pressed }) => [styles.upload, pressed && styles.pressed]}>
              {picking ? <ActivityIndicator color={sq.lime} /> : <Ionicons name="camera" size={18} color={sq.lime} />}
              <T size={15} w={800} color={sq.lime}>
                Upload a photo
              </T>
            </Pressable>
            {a.photoUrl ? (
              <Pressable onPress={() => set({ photoUrl: null }, null)} accessibilityRole="button" accessibilityLabel="Remove photo" style={styles.remove}>
                <T size={14} w={700} color={card.red}>
                  Remove
                </T>
              </Pressable>
            ) : null}
          </View>
          <T size={13} w={500} color={card.muted}>
            Or pick an icon
          </T>
          <View style={styles.icons} accessibilityRole="radiogroup" accessibilityLabel="Icon">
            {AVATAR_ICONS.map((ic) => {
              const on = a.iconId === ic.id && !a.photoUrl;
              return (
                <Pressable
                  key={ic.id}
                  // Choosing an icon clears the photo.
                  onPress={() => set({ iconId: ic.id, photoUrl: null }, null)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${ic.name} icon`}
                  style={[styles.icon, { borderColor: on ? card.ink : 'transparent' }]}
                >
                  <Image source={ic.image} style={styles.iconImg} contentFit="cover" accessible={false} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <Label style={styles.section}>Name colour</Label>
        <View style={styles.card}>
          <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Name colour">
            {[NAME_COLORS.slice(0, 4), NAME_COLORS.slice(4)].map((row, r) => (
              <View key={r} style={styles.gridRow}>
                {row.map((c) => {
                  const on = c.hex === a.nameColor;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => set({ nameColor: c.hex })}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={c.name}
                      style={[styles.tile, { backgroundColor: c.hex, borderColor: on ? card.lime : 'transparent' }, on && c.hex === LIME_NAME_COLOR && styles.tileLimeOn]}
                    >
                      <T size={17} w={800} color={initialsColorOn(c.hex)} maxFontSizeMultiplier={1}>
                        {initial}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
          <T size={12} w={500} color={card.muted} accessibilityLiveRegion="polite">
            {hasImage ? `${colorName} · used where your photo can't show` : `${colorName} · initials in ${initialsColorOn(a.nameColor) === '#FFFFFF' ? 'white' : 'navy'} so they stay readable`}
          </T>
        </View>

        <T size={12} w={500} color={card.muted} style={styles.section}>
          Your badge shows on squad lists, member lists, your profile and chats. A photo or icon shows first; without one, your initials show on your name colour.
        </T>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable onPress={save} disabled={saving} accessibilityRole="button" accessibilityLabel="Save badge" accessibilityState={{ busy: saving }} style={({ pressed }) => [styles.save, pressed && styles.pressed]}>
          {saving ? (
            <ActivityIndicator color={sq.navy} />
          ) : (
            <T size={17} w={800} color={sq.navy}>
              Save badge
            </T>
          )}
        </Pressable>
      </View>
    </>,
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: lv.pageTop },
  pad: { paddingHorizontal: PAGE_PAD, paddingTop: 18, gap: 10 },
  section: { marginTop: 8 },
  pressed: { opacity: 0.85 },
  card: { backgroundColor: sq.white, borderRadius: 10, borderWidth: 1, borderColor: card.border, padding: 14, gap: 12, boxShadow: '0px 2px 8px rgba(10,20,51,0.05)' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  upload: { flex: 1, height: 46, borderRadius: 23, backgroundColor: sq.navy, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  remove: { height: 46, paddingHorizontal: 14, borderRadius: 23, borderWidth: 1.5, borderColor: '#F3C2C5', backgroundColor: sq.white, justifyContent: 'center' },
  icons: { flexDirection: 'row', gap: 14 },
  icon: { width: 60, height: 60, borderRadius: 30, borderWidth: 3, padding: 0, overflow: 'hidden', backgroundColor: sq.white },
  iconImg: { width: '100%', height: '100%', borderRadius: 30 },
  grid: { gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 56, borderRadius: 16, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  // A lime ring on a lime tile would vanish: add a navy outline around it.
  tileLimeOn: { borderColor: card.ink },
  foot: { paddingHorizontal: PAGE_PAD, paddingTop: 10, backgroundColor: 'rgba(255,255,255,0.94)', borderTopWidth: 1, borderTopColor: card.border },
  save: { height: 56, borderRadius: 28, backgroundColor: '#D8F53A', alignItems: 'center', justifyContent: 'center' },
});
