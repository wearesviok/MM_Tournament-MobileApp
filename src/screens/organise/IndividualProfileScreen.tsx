import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KERALA_DISTRICTS, LOCAL_BODIES } from '@/organise/config';
import type { FileRef, IndividualProfile } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Loading, OptionSheet } from '@/screens/squad/kit';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { askPushAfterSubmit } from '@/services/push';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { Body, Card, CtaFooter, ErrorLine, FlowHeader, fk, Label, Meta, StatusPill, UField } from './flowKit';
import { pickFile, pickPhoto, useOrganiseSession } from './kit';

type Form = { name: string; photo: FileRef | null; email: string; address: string; district: string; localBody: string; otherBody: string };

/**
 * /organise/individual (board TIndProfile): an individual organiser's details, asked once and reused for every
 * request. The mobile number is the one verified at sign-in. A face photo and identity (DigiLocker, or an uploaded ID
 * checked by MM) are required: "Continue to tournament" checks both at once and scrolls to the first problem.
 */
export function IndividualProfileScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { me } = useOrganiseSession();
  const { user } = useSession();
  const toast = useToast();
  const [profile, setProfile] = useState<IndividualProfile | null | undefined>(undefined);
  const [f, setF] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sheet, setSheet] = useState<'district' | 'body' | 'photo' | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = useRef<{ photo: number; identity: number }>({ photo: 0, identity: 0 });
  const [busy, setBusy] = useState(false);
  const meId = me?.id ?? null;
  const phone = profile?.phone || user?.phone || '';

  useEffect(() => {
    if (!meId) return;
    organise
      .myIndividualProfile()
      .then((p) => {
        setProfile(p);
        const known = p && (LOCAL_BODIES[p.district as keyof typeof LOCAL_BODIES] ?? []).includes(p.localBody);
        setF({
          name: p?.name ?? me?.name ?? '',
          photo: p?.photo ?? null,
          email: p?.email ?? '',
          address: p?.address ?? '',
          district: p?.district ?? 'Ernakulam',
          localBody: p ? (known ? p.localBody : 'Other') : '',
          otherBody: p && !known ? p.localBody : '',
        });
      })
      .catch((e) => toast.show(errorText(e)));
  }, [meId, me?.name, toast]);

  const set = (patch: Partial<Form>) => setF((x) => (x ? { ...x, ...patch } : x));
  const save = async () => {
    if (!f) return null;
    try {
      const p = await organise.saveIndividualProfile({
        name: f.name,
        photo: f.photo,
        email: f.email,
        address: f.address,
        district: f.district,
        localBody: f.localBody === 'Other' ? f.otherBody : f.localBody,
        phone,
      });
      setProfile(p);
      setErrors({});
      return p;
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      toast.show(errorText(e));
      return null;
    }
  };
  const verify = async (method: 'digilocker' | 'upload') => {
    const file = method === 'upload' ? await pickFile('document') : null;
    if (method === 'upload' && !file) return;
    setBusy(true);
    const p = await save();
    if (p) {
      try {
        setProfile(await organise.verifyIdentity(method, file));
        setErrors((x) => ({ ...x, identity: '' }));
        toast.show(method === 'digilocker' ? 'Aadhaar verified via DigiLocker' : 'ID uploaded · Mera Maidaan checks it with your request');
        if (method === 'upload') askPushAfterSubmit();
      } catch (e) {
        toast.show(errorText(e));
      }
    }
    setBusy(false);
  };
  const next = async () => {
    if (!f) return;
    const idStatus = profile?.identity.status ?? 'none';
    const missing: Record<string, string> = {};
    if (!f.photo) missing.photo = 'Add a profile photo to continue';
    if (idStatus === 'none' || idStatus === 'rejected') missing.identity = 'Verify your identity to continue';
    if (Object.keys(missing).length) {
      setErrors((x) => ({ ...x, ...missing }));
      scroll.current?.scrollTo({ y: Math.max(0, (missing.photo ? at.current.photo : at.current.identity) - 12), animated: true });
      return;
    }
    setBusy(true);
    const p = await save();
    setBusy(false);
    if (!p) return;
    if (edit) router.back();
    else router.replace({ pathname: '/organise/new', params: { as: 'ind' } });
  };
  const saveDraft = async () => {
    if (await save()) toast.show('Details saved');
  };

  const id = profile?.identity.status ?? 'none';
  const idNone = id === 'none' || id === 'rejected';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/organise/who'));
  const photoErr = !f?.photo ? errors.photo : undefined;
  const bodies = f ? [...(LOCAL_BODIES[f.district as keyof typeof LOCAL_BODIES] ?? []), 'Other'] : [];

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <FlowHeader title="Your details" sub="Individual organiser · asked once" onBack={back} onSaveDraft={saveDraft} />
      {profile === undefined || !f ? (
        <Loading />
      ) : (
        <Body style={s.body} scrollRef={scroll}>
          <View style={s.photoRow} onLayout={(e) => (at.current.photo = e.nativeEvent.layout.y)}>
            <Pressable
              onPress={() => setSheet('photo')}
              style={[s.photo, photoErr ? s.photoErr : null, f.photo ? s.photoFilled : null]}
              accessibilityRole="button"
              accessibilityLabel={f.photo ? 'Change profile photo' : 'Add profile photo (required)'}
            >
              {f.photo ? <Image source={{ uri: f.photo.uri }} style={s.photoImg} /> : <Ionicons name="add" size={26} color={photoErr ? fk.red : '#9AA3BC'} />}
            </Pressable>
            {f.photo ? (
              <View style={s.tick} pointerEvents="none">
                <Ionicons name="checkmark" size={13} color={fk.navy} />
              </View>
            ) : null}
            <View style={s.flex}>
              <View style={s.photoTitle}>
                <T size={15} w={800} color={fk.navy}>
                  Profile photo
                </T>
                {!f.photo ? (
                  <View style={s.req}>
                    <T size={11} w={800} color={fk.red}>
                      Required
                    </T>
                  </View>
                ) : null}
              </View>
              <Meta size={12.5}>A clear photo of your face · shown to Mera Maidaan only</Meta>
            </View>
          </View>
          {photoErr ? (
            <View style={s.photoErrLine}>
              <ErrorLine text={photoErr} />
            </View>
          ) : null}
          <UField label="Full name" value={f.name} onChange={(name) => set({ name })} error={errors.name} />
          <View>
            <Label>Mobile number</Label>
            <View style={s.locked}>
              <T size={16} w={600} color={fk.meta} style={s.flex}>
                {phone || 'From your sign-in'}
              </T>
              <StatusPill label="✓ Verified at sign-in" tone="green" />
            </View>
          </View>
          <UField label="Email address" value={f.email} onChange={(email) => set({ email })} keyboard="email-address" error={errors.email} />
          <UField label="Address" value={f.address} onChange={(address) => set({ address })} error={errors.address} />
          <View style={s.two}>
            <Picker label="District" value={f.district} onPress={() => setSheet('district')} error={errors.district} flex={1} />
            <Picker label="Panchayat / Municipality" value={f.localBody || 'Pick one'} onPress={() => setSheet('body')} error={errors.localBody} flex={1.2} />
          </View>
          {f.localBody === 'Other' ? (
            <UField label="Panchayat / municipality name" value={f.otherBody} onChange={(otherBody) => set({ otherBody })} error={errors.localBody} />
          ) : null}
          <View onLayout={(e) => (at.current.identity = e.nativeEvent.layout.y)}>
            <Label style={s.mb}>Identity verification</Label>
            <Card style={[s.idCard, !!errors.identity && idNone && { borderColor: fk.red, borderWidth: 1.5 }]}>
              <View style={s.idTop}>
                <View style={s.idIcon}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={fk.navy} />
                </View>
                <View style={s.flex}>
                  <T size={15} w={800} color={fk.navy}>
                    {idNone ? 'Verify your identity' : id === 'pending' ? 'ID submitted' : 'Aadhaar verified'}
                  </T>
                  <Meta>
                    {idNone
                      ? (profile?.identity.note ?? 'Aadhaar via DigiLocker, or upload any govt. ID')
                      : id === 'pending'
                        ? 'Mera Maidaan checks it with your request'
                        : `Via DigiLocker${profile?.identity.ref ? ` · ${profile.identity.ref}` : ''}`}
                  </Meta>
                </View>
                <StatusPill label={idNone ? 'Required' : id === 'pending' ? 'Pending' : 'Verified'} tone={idNone ? 'red' : id === 'pending' ? 'amber' : 'green'} />
              </View>
              {idNone ? (
                <View style={s.idBtns}>
                  <Pressable onPress={() => verify('digilocker')} style={s.digi} accessibilityRole="button">
                    <T size={14} w={800} color={fk.lime}>
                      Verify with DigiLocker
                    </T>
                  </Pressable>
                  <Pressable onPress={() => verify('upload')} style={s.upload} accessibilityRole="button">
                    <T size={14} w={800} color={fk.navy}>
                      Upload ID
                    </T>
                  </Pressable>
                </View>
              ) : null}
            </Card>
            {errors.identity && idNone ? <ErrorLine text={errors.identity} /> : null}
          </View>
        </Body>
      )}
      <CtaFooter label={edit ? 'Save details' : 'Continue to tournament'} onPress={next} busy={busy} />
      {f ? (
        <>
          <OptionSheet
            visible={sheet === 'photo'}
            title="Profile photo"
            options={[
              { label: 'Take a photo', v: 'camera' },
              { label: 'Choose from library', v: 'library' },
            ]}
            value=""
            onPick={async (src) => {
              setSheet(null);
              const photo = await pickPhoto(src as 'camera' | 'library');
              if (photo) {
                set({ photo });
                setErrors((x) => ({ ...x, photo: '' }));
              }
            }}
            onClose={() => setSheet(null)}
          />
          <OptionSheet
            visible={sheet === 'district'}
            title="District"
            options={KERALA_DISTRICTS.map((d) => ({ label: d, v: d as string }))}
            value={f.district}
            onPick={(district) => set({ district, localBody: '' })}
            onClose={() => setSheet(null)}
          />
          <OptionSheet
            visible={sheet === 'body'}
            title="Panchayat / Municipality"
            options={bodies.map((b) => ({ label: b, v: b }))}
            value={f.localBody}
            onPick={(localBody) => set({ localBody })}
            onClose={() => setSheet(null)}
          />
        </>
      ) : null}
    </View>
  );
}

function Picker({ label, value, onPress, error, flex }: { label: string; value: string; onPress: () => void; error?: string; flex: number }) {
  return (
    <View style={{ flex, minWidth: 0 }}>
      <Label>{label}</Label>
      <Pressable onPress={onPress} style={[s.pick, !!error && { borderBottomColor: fk.red }]} accessibilityRole="button" accessibilityLabel={`${label}, ${value}`}>
        <T size={16} w={600} color={fk.navy} numberOfLines={1} style={s.flex}>
          {value}
        </T>
        <Ionicons name="chevron-down" size={18} color={fk.meta} />
      </Pressable>
      {error ? <ErrorLine text={error} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.white },
  flex: { flex: 1, minWidth: 0 },
  body: { gap: 18, backgroundColor: fk.white },
  mb: { marginBottom: 10 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#9AA3BC',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImg: { width: 64, height: 64 },
  photoErr: { borderColor: fk.red, backgroundColor: '#FFF5F6' },
  photoFilled: { borderWidth: 0 },
  photoErrLine: { marginTop: -12 },
  photoTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  req: { height: 20, paddingHorizontal: 8, borderRadius: 10, backgroundColor: '#FDECEE', justifyContent: 'center' },
  tick: {
    position: 'absolute',
    left: 44,
    top: 44,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: fk.lime,
    borderWidth: 2,
    borderColor: fk.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locked: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: 1.5, borderBottomColor: fk.under, gap: 8 },
  two: { flexDirection: 'row', gap: 14 },
  pick: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: 1.5, borderBottomColor: fk.under, gap: 6 },
  idCard: { gap: 10 },
  idTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  idIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: fk.note, alignItems: 'center', justifyContent: 'center' },
  idBtns: { flexDirection: 'row', gap: 8 },
  digi: { flex: 1, height: 44, borderRadius: 22, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center' },
  upload: { height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, borderColor: fk.border, alignItems: 'center', justifyContent: 'center' },
});
