import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { DESIGNATIONS, KERALA_DISTRICTS, ORG_CAN_PREPARE, ORG_TYPES, orgTypeLabel, pinLookup, regOptional, TOURNAMENT_SPORTS, type OrgType } from '@/organise/config';
import { requiredOrgDocs } from '@/organise/rules';
import type { FileRef, MyOrganisation, OrganisationInput } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { ErrorNote, Loading, OptionSheet } from '@/screens/squad/kit';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { askPushAfterSubmit } from '@/services/push';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { Body, ChipRow, CtaFooter, ErrorLine, FlowHeader, fk, InfoNote, Label, Meta, StatusPill, Title, UField } from './flowKit';
import { pickFile, useOrganiseSession } from './kit';

type DocKind = 'registration' | 'authorisation';
const DOC_LABEL: Record<DocKind, string> = { registration: 'Registration certificate', authorisation: 'Authorisation letter' };
const ID_TYPES = ['Aadhaar', 'PAN', 'Passport', 'Driving licence', 'Voter ID'];
const EMPTY: OrganisationInput = {
  name: '',
  type: 'club',
  logo: null,
  sports: [],
  registrationNumber: '',
  address: { line: '', city: '', district: '', state: 'Kerala', pin: '' },
  phone: '',
  email: '',
  website: '',
  representative: { name: '', designation: 'Secretary', idType: '', idNumber: '', self: true },
};
const initials = (n: string) =>
  n
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
const checkLabel = (status: string) => (status === 'verified' ? 'verified' : status === 'pending' || status === 'in_review' ? 'in review' : status.replace('_', ' '));

/**
 * /organise/register[?id] (board TOrgReg): register an organisation on one screen, about 3 minutes. The signed-in user
 * is the authorised representative (their verified profile is their ID); "someone else" opens the old fields.
 * "Submit & create tournament" sends both checks (organisation, representative) to Mera Maidaan and opens step 1 at
 * once: the tournament can be prepared and submitted while MM checks, and publishes only after every check passes.
 */
export function OrgRegisterScreen() {
  // ?fix= (from Profile › "Fix and resubmit"): the part Mera Maidaan asked to change is highlighted.
  const { id, fix } = useLocalSearchParams<{ id?: string; fix?: string }>();
  const { me } = useOrganiseSession();
  const { user } = useSession();
  const toast = useToast();
  const [org, setOrg] = useState<MyOrganisation | null>(null);
  const [v, setV] = useState<OrganisationInput>(EMPTY);
  const [docs, setDocs] = useState<Partial<Record<DocKind, FileRef>>>({});
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [docErr, setDocErr] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [someoneElse, setSomeoneElse] = useState(false);
  const [editPlace, setEditPlace] = useState(false);
  const [sheet, setSheet] = useState<'designation' | 'district' | 'idType' | null>(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [docInfo, setDocInfo] = useState(false);
  const [missingDocs, setMissingDocs] = useState<DocKind[]>([]);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const docsY = useRef(0);
  const repY = useRef(0);
  const [fixing, setFixing] = useState<string | null>(fix ?? null);

  useEffect(() => {
    if (!id) return;
    organise
      .getOrganisation(id)
      .then((o) => {
        setOrg(o);
        setV(o);
        setSomeoneElse(!o.representative.self);
        const have: Partial<Record<DocKind, FileRef>> = {};
        for (const d of o.documents) if (d.kind === 'registration' || d.kind === 'authorisation') have[d.kind] = d.file;
        setDocs(have);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id]);

  // Scroll to the part to fix once the form is on screen.
  useEffect(() => {
    if (loading || !fix) return;
    // Read the position inside the timer: the sections are laid out after this effect runs.
    const timer = setTimeout(() => {
      const y = fix === 'representative' ? repY.current : fix === 'registration' || fix === 'authorisation' ? docsY.current : 0;
      scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }, 350);
    return () => clearTimeout(timer);
  }, [loading, fix]);

  const editable = !org || org.status === 'not_submitted' || org.status === 'changes_required';
  const set = (patch: Partial<OrganisationInput>) => setV((x) => ({ ...x, ...patch }));
  const addr = (patch: Partial<OrganisationInput['address']>) => setV((x) => ({ ...x, address: { ...x.address, ...patch } }));
  const rep = (patch: Partial<OrganisationInput['representative']>) => setV((x) => ({ ...x, representative: { ...x.representative, ...patch } }));
  /** City and district are filled in from the PIN (Kerala PIN table), unless the organiser corrected them. */
  const onPin = (pin: string) => {
    const clean = pin.replace(/\D/g, '').slice(0, 6);
    const found = pinLookup(clean);
    setV((x) => ({ ...x, address: { ...x.address, pin: clean, ...(found && !editPlace ? { city: found.city, district: found.district } : {}) } }));
  };
  const required = requiredOrgDocs(v.type);
  const input = (): OrganisationInput => ({
    ...v,
    representative: someoneElse ? { ...v.representative, self: false } : { ...v.representative, name: me?.name ?? v.representative.name, self: true },
  });
  const upload = async (kind: DocKind) => {
    const f = await pickFile('document');
    if (f) {
      setDocs((d) => ({ ...d, [kind]: f }));
      if (fixing === kind) setFixing(null);
      const left = missingDocs.filter((k) => k !== kind);
      setMissingDocs(left);
      if (!left.length) setDocErr(null);
    }
  };
  const removeDoc = (kind: DocKind) => {
    const go = () => setDocs((d) => ({ ...d, [kind]: undefined }));
    const q = `Remove the ${DOC_LABEL[kind].toLowerCase()}?`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(q)) go();
    } else
      Alert.alert(q, 'You can upload it again.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: go },
      ]);
  };

  const submit = async () => {
    const missing = required.filter((k) => !docs[k]);
    if (missing.length) {
      setMissingDocs(missing);
      setDocErr(`Upload the ${missing.map((k) => DOC_LABEL[k].toLowerCase()).join(' and the ')} to continue`);
      scroll.current?.scrollTo({ y: Math.max(0, docsY.current - 12), animated: true });
      return;
    }
    setBusy(true);
    try {
      const o = await organise.registerOrganisation(
        input(),
        (Object.entries(docs) as [DocKind, FileRef | undefined][]).flatMap(([kind, file]) => (file ? [{ kind, file }] : [])),
        org?.id,
      );
      toast.show('Organisation sent for verification · track it in Profile');
      askPushAfterSubmit();
      if (fix) back();
      else router.replace({ pathname: '/organise/new', params: { orgId: o.id } });
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      if (isOrganiseError(e) && e.fields?.documents) setDocErr(e.message);
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const saveDraft = async () => {
    try {
      let saved = await organise.saveOrganisation(input(), org?.id);
      for (const [kind, file] of Object.entries(docs) as [DocKind, FileRef | undefined][])
        if (file && !saved.documents.some((d) => d.kind === kind && d.file.uri === file.uri)) {
          for (const old of saved.documents.filter((d) => d.kind === kind)) saved = await organise.removeOrgDocument(saved.id, old.id);
          saved = await organise.addOrgDocument(saved.id, kind, file);
        }
      setOrg(saved);
      setErrors({});
      toast.show('Draft saved');
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      toast.show(errorText(e));
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/organise/who'));
  if (error || loading)
    return (
      <View style={s.root}>
        <FlowHeader title="Your organisation" onBack={back} />
        {error ? (
          <View style={s.pad}>
            <ErrorNote text={error} />
          </View>
        ) : (
          <Loading />
        )}
      </View>
    );

  // Submitted, in review or verified: where it stands, and on to a tournament.
  if (org && !editable) {
    const canCreate = ORG_CAN_PREPARE.includes(org.status) && org.permissions.includes('create_tournament');
    const canReplace = (org.status === 'submitted' || org.status === 'under_review') && org.permissions.includes('manage_org');
    const replace = async (kind: DocKind) => {
      const f = await pickFile('document');
      if (!f) return;
      try {
        setOrg(await organise.replaceOrgDocument(org.id, kind, f));
        toast.show(`${DOC_LABEL[kind]} updated · Mera Maidaan checks it with your review`);
      } catch (e) {
        toast.show(errorText(e));
      }
    };
    return (
      <View style={s.root}>
        <StatusBar style="dark" />
        <FlowHeader title={org.name} sub={`${orgTypeLabel(org.type)} · ${org.address.city}, ${org.address.district}`} onBack={back} />
        <Body white>
          <View style={s.checks}>
            {org.checks.map((c) => (
              <StatusPill
                key={c.id}
                label={`${c.check === 'organisation' ? 'Organisation' : 'Representative'} ${checkLabel(c.status)}`}
                tone={c.status === 'verified' ? 'green' : c.status === 'pending' || c.status === 'in_review' ? 'amber' : 'red'}
              />
            ))}
          </View>
          {org.reviewNote ? <InfoNote tone="amber">{org.reviewNote}</InfoNote> : null}
          <Meta>
            Representative: {org.representative.name}, {org.representative.designation}
          </Meta>
          {canReplace ? (
            <View style={s.docs}>
              <Label>Documents</Label>
              {requiredOrgDocs(org.type).map((k) => (
                <DocItem
                  key={k}
                  label={DOC_LABEL[k]}
                  file={org.documents.find((d) => d.kind === k)?.file ?? null}
                  required
                  optionalFor={orgTypeLabel(org.type)}
                  error={false}
                  onUpload={() => replace(k)}
                  onRemove={() => replace(k)}
                  onReplace={() => replace(k)}
                />
              ))}
              <Meta size={12}>A new document goes to Mera Maidaan with your review.</Meta>
            </View>
          ) : null}
          <InfoNote>
            {org.status === 'verified'
              ? 'Verified by Mera Maidaan. The name, type, registration number and representative can only be changed by Mera Maidaan.'
              : 'Mera Maidaan checks the organisation and you separately. You can create your tournament right away; it goes live after approval. Track it in Profile.'}
          </InfoNote>
        </Body>
        {canCreate ? <CtaFooter label="Create tournament" onPress={() => router.replace({ pathname: '/organise/new', params: { orgId: org.id } })} /> : null}
      </View>
    );
  }

  const place = pinLookup(v.address.pin);
  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      <FlowHeader title="Your organisation" sub="Register once · about 3 minutes" onBack={back} onSaveDraft={saveDraft} />
      <Body white style={s.body} scrollRef={scroll}>
        {org?.status === 'changes_required' && org.reviewNote ? <InfoNote tone="amber">{`Mera Maidaan asked for changes: ${org.reviewNote}`}</InfoNote> : null}
        <View>
          <Label>Organisation type</Label>
          <Pressable
            onPress={() => setTypeOpen((x) => !x)}
            style={[s.typeField, typeOpen && s.typeFieldOpen]}
            accessibilityRole="button"
            accessibilityState={{ expanded: typeOpen }}
            accessibilityLabel={`Organisation type, ${orgTypeLabel(v.type)}`}
          >
            <Ionicons name="business-outline" size={20} color={fk.navy} />
            <T size={16} w={600} color={fk.navy} style={s.flex} numberOfLines={1}>
              {orgTypeLabel(v.type)}
            </T>
            <Ionicons name={typeOpen ? 'chevron-up' : 'chevron-down'} size={18} color={fk.meta} />
          </Pressable>
          {typeOpen ? (
            <View style={s.typeList} accessibilityRole="radiogroup">
              {ORG_TYPES.map((o) => {
                const on = o.id === v.type;
                return (
                  <Pressable
                    key={o.id}
                    onPress={() => {
                      set({ type: o.id as OrgType });
                      setTypeOpen(false);
                    }}
                    style={s.typeRow}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                  >
                    <T size={15} w={on ? 800 : 600} color={fk.navy} style={s.flex}>
                      {o.label}
                    </T>
                    {on ? <Ionicons name="checkmark" size={20} color={fk.navy} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
        <View style={s.logoRow}>
          <Pressable
            onPress={async () => {
              const logo = await pickFile('image');
              if (logo) set({ logo });
            }}
            style={s.logoWrap}
            accessibilityRole="button"
            accessibilityLabel={v.logo ? 'Change logo' : 'Add logo'}
          >
            <View style={s.logo}>
              {v.logo ? (
                <Image source={{ uri: v.logo.uri }} style={s.logoImg} />
              ) : (
                <T size={22} w={800} color={fk.lime} style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
                  {initials(v.name) || 'MM'}
                </T>
              )}
            </View>
            <View style={s.logoBadge} pointerEvents="none">
              <Ionicons name="pencil" size={11} color={fk.navy} />
            </View>
          </Pressable>
          <View style={s.flex}>
            <UField label="Organisation name" value={v.name} onChange={(name) => set({ name })} error={errors.name} />
          </View>
        </View>
        <View>
          <Label>Primary sports</Label>
          <ChipRow
            multi
            options={TOURNAMENT_SPORTS.map((sp) => ({ v: sp.id, label: sp.name }))}
            value={v.sports}
            onChange={(sp) => set({ sports: v.sports.includes(sp) ? v.sports.filter((x) => x !== sp) : [...v.sports, sp] })}
          />
          {errors.sports ? <ErrorLine text={errors.sports} /> : null}
        </View>
        <UField
          label={regOptional(v.type) ? 'Registration number · optional' : 'Registration number'}
          value={v.registrationNumber}
          onChange={(registrationNumber) => set({ registrationNumber })}
          error={errors.registrationNumber}
          hint={
            regOptional(v.type)
              ? `Optional for ${orgTypeLabel(v.type).toLowerCase()}. Add it if you have one.`
              : 'As on your registration certificate. Optional for schools, colleges and Other.'
          }
        />
        <View>
          <View style={s.two}>
            <View style={s.wide}>
              <UField label="Address" value={v.address.line} onChange={(line) => addr({ line })} error={errors['address.line']} />
            </View>
            <View style={s.flex}>
              <UField label="PIN code" value={v.address.pin} onChange={onPin} keyboard="number-pad" maxLength={6} error={errors['address.pin']} />
            </View>
          </View>
          {editPlace ? (
            <View style={[s.two, s.mt]}>
              <View style={s.flex}>
                <UField label="City / town" value={v.address.city} onChange={(city) => addr({ city })} error={errors['address.city']} />
              </View>
              <Pressable onPress={() => setSheet('district')} style={s.flex} accessibilityRole="button" accessibilityLabel={`District, ${v.address.district || 'pick one'}`}>
                <View pointerEvents="none">
                  <UField label="District" value={v.address.district || 'Pick'} editable={false} error={errors['address.district']} />
                </View>
              </Pressable>
            </View>
          ) : (
            <View style={s.placeRow}>
              <Ionicons name="location-outline" size={15} color={fk.meta} />
              <View style={s.flex}>
                <Meta>{place ? `${v.address.city || place.city} · ${v.address.district || place.district}, from the PIN` : 'City and district come from the PIN'}</Meta>
              </View>
              <Pressable onPress={() => setEditPlace(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Change the city or district">
                <T size={13} w={800} color={fk.blue}>
                  Edit
                </T>
              </Pressable>
            </View>
          )}
          {!editPlace && (errors['address.city'] || errors['address.district']) ? <ErrorLine text={errors['address.city'] ?? errors['address.district']!} /> : null}
        </View>
        <View style={s.two}>
          <View style={s.flex}>
            <UField label="Phone" value={v.phone} onChange={(phone) => set({ phone })} keyboard="phone-pad" error={errors.phone} />
          </View>
          <View style={s.mid}>
            <UField label="Email" value={v.email} onChange={(email) => set({ email })} keyboard="email-address" error={errors.email} />
          </View>
        </View>
        <View onLayout={(e) => (repY.current = e.nativeEvent.layout.y)} style={fixing === 'representative' ? s.fixRing : undefined}>
          <Label style={s.mb}>Authorised representative</Label>
          {someoneElse ? (
            <View style={s.gap}>
              <UField label="Name" value={v.representative.name} onChange={(name) => rep({ name })} error={errors['representative.name']} />
              <View style={s.two}>
                <Pressable onPress={() => setSheet('designation')} style={s.flex} accessibilityRole="button" accessibilityLabel={`Designation, ${v.representative.designation}`}>
                  <View pointerEvents="none">
                    <UField label="Designation" value={v.representative.designation} editable={false} error={errors['representative.designation']} />
                  </View>
                </Pressable>
                <Pressable onPress={() => setSheet('idType')} style={s.flex} accessibilityRole="button" accessibilityLabel={`ID type, ${v.representative.idType || 'pick one'}`}>
                  <View pointerEvents="none">
                    <UField label="ID type" value={v.representative.idType || 'Pick'} editable={false} />
                  </View>
                </Pressable>
              </View>
              <UField label="ID number" value={v.representative.idNumber} onChange={(idNumber) => rep({ idNumber })} error={errors['representative.id']} />
              <Pressable onPress={() => setSomeoneElse(false)} accessibilityRole="button">
                <T size={14} w={800} color={fk.blue}>
                  ← I’m the representative
                </T>
              </Pressable>
            </View>
          ) : (
            <View style={s.gap}>
              <View style={s.repRow}>
                <View style={s.avatar}>
                  <T size={14} w={800} color={fk.white}>
                    {initials(me?.name ?? '')}
                  </T>
                </View>
                <View style={s.flex}>
                  <T size={16} w={800} color={fk.navy} numberOfLines={1}>
                    {me?.name}{' '}
                    <T size={16} w={600} color={fk.label}>
                      · you
                    </T>
                  </T>
                  <T size={12} w={700} color={user?.verified ? fk.greenText : fk.amber}>
                    {user?.verified ? '✓ Aadhaar verified via DigiLocker' : 'Identity from your profile · checked by MM'}
                  </T>
                </View>
                <Pressable onPress={() => setSheet('designation')} style={s.desig} accessibilityRole="button" accessibilityLabel={`Designation, ${v.representative.designation}`}>
                  <T size={14} w={700} color={fk.navy}>
                    {v.representative.designation}
                  </T>
                  <Ionicons name="chevron-down" size={14} color={fk.navy} />
                </Pressable>
              </View>
              <Pressable onPress={() => setSomeoneElse(true)} accessibilityRole="button" hitSlop={6} style={s.self}>
                <T size={13} w={700} color={fk.blue}>
                  Someone else
                </T>
              </Pressable>
            </View>
          )}
        </View>
        <View style={s.docs} onLayout={(e) => (docsY.current = e.nativeEvent.layout.y)}>
          <View style={s.docHead}>
            <Label>Documents</Label>
            <Pressable onPress={() => setDocInfo(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="About these documents">
              <Ionicons name="information-circle-outline" size={18} color={fk.meta} />
            </Pressable>
          </View>
          {(['registration', 'authorisation'] as DocKind[]).map((k) => (
            <DocItem
              key={k}
              label={DOC_LABEL[k]}
              file={docs[k] ?? null}
              required={required.includes(k)}
              optionalFor={orgTypeLabel(v.type)}
              error={(missingDocs.includes(k) && !docs[k]) || fixing === k}
              onUpload={() => upload(k)}
              onRemove={() => removeDoc(k)}
            />
          ))}
          {docErr ? (
            <ErrorLine text={docErr} />
          ) : fixing === 'registration' || fixing === 'authorisation' ? (
            <ErrorLine text={`Upload a new ${DOC_LABEL[fixing as DocKind].toLowerCase()}`} />
          ) : null}
        </View>
        <InfoNote icon="time-outline">
          Mera Maidaan checks the organisation and you separately. You can create your tournament right away; it goes live after approval. Track it in Profile.
        </InfoNote>
      </Body>
      <CtaFooter label="Submit & continue" a11yLabel="Submit and create tournament" onPress={submit} busy={busy} />
      <Modal visible={docInfo} transparent animationType="fade" onRequestClose={() => setDocInfo(false)}>
        <Pressable style={s.scrim} onPress={() => setDocInfo(false)} accessibilityLabel="Close">
          <Pressable style={s.sheet} onPress={() => {}}>
            <Title size={20}>About these documents</Title>
            <View style={s.gap}>
              <T size={15} w={800} color={fk.navy}>
                Registration certificate
              </T>
              <Meta>Proof the organisation exists: the society, trust, club or company registration. Optional for schools, colleges and Other.</Meta>
            </View>
            <View style={s.gap}>
              <T size={15} w={800} color={fk.navy}>
                Authorisation letter
              </T>
              <Meta>A letter on the organisation’s letterhead, signed by an office bearer, saying you may register it and run tournaments for it.</Meta>
            </View>
            <Meta size={12}>PDF or photo · up to 10 MB · seen only by Mera Maidaan.</Meta>
            <Pressable onPress={() => setDocInfo(false)} style={s.gotIt} accessibilityRole="button">
              <T size={15} w={800} color={fk.navy}>
                Got it
              </T>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <OptionSheet
        visible={sheet === 'designation'}
        title="Designation"
        options={DESIGNATIONS.map((d) => ({ label: d, v: d as string }))}
        value={v.representative.designation}
        onPick={(designation) => rep({ designation })}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'district'}
        title="District"
        options={KERALA_DISTRICTS.map((d) => ({ label: d, v: d as string }))}
        value={v.address.district}
        onPick={(district) => addr({ district })}
        onClose={() => setSheet(null)}
      />
      <OptionSheet
        visible={sheet === 'idType'}
        title="ID type"
        options={ID_TYPES.map((d) => ({ label: d, v: d }))}
        value={v.representative.idType}
        onPick={(idType) => rep({ idType })}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

/** A document row: uploaded (green, with View and Remove), missing (one dashed tap target with "Upload"), or missing on submit (red). */
function DocItem({
  label,
  file,
  required,
  optionalFor,
  error,
  onUpload,
  onRemove,
  onReplace,
}: {
  label: string;
  file: FileRef | null;
  required: boolean;
  optionalFor: string;
  error: boolean;
  onUpload: () => void;
  onRemove: () => void;
  /** While Mera Maidaan reviews it: Replace instead of Remove. */
  onReplace?: () => void;
}) {
  if (file)
    return (
      <View style={[s.doc, s.docDone]}>
        <View style={[s.docIcon, { backgroundColor: fk.green }]}>
          <Ionicons name="checkmark" size={18} color={fk.white} />
        </View>
        <View style={s.flex}>
          <T size={15} w={800} color={fk.navy} numberOfLines={1}>
            {label}
          </T>
          <T size={12} w={600} color={fk.greenText} numberOfLines={1}>
            {file.name} · {Math.max(1, Math.round(file.sizeBytes / 1024))} KB
          </T>
        </View>
        <Pressable onPress={() => Linking.openURL(file.uri).catch(() => {})} style={s.docBtn} accessibilityRole="button" accessibilityLabel={`View ${label}`}>
          <Ionicons name="eye-outline" size={18} color={fk.navy} />
        </Pressable>
        {onReplace ? (
          <Pressable onPress={onReplace} style={s.docBtn} accessibilityRole="button" accessibilityLabel={`Replace ${label}`}>
            <Ionicons name="swap-horizontal" size={18} color={fk.navy} />
          </Pressable>
        ) : (
          <Pressable onPress={onRemove} style={s.docBtn} accessibilityRole="button" accessibilityLabel={`Remove ${label}`}>
            <Ionicons name="trash-outline" size={18} color={fk.red} />
          </Pressable>
        )}
      </View>
    );
  return (
    <Pressable
      onPress={onUpload}
      style={[s.doc, s.docMissing, error && s.docError]}
      accessibilityRole="button"
      accessibilityLabel={`Upload ${label}${required ? ', required' : ', optional'}`}
    >
      <View style={[s.docIcon, { backgroundColor: error ? fk.red : fk.navy }]}>
        <Ionicons name="cloud-upload-outline" size={18} color={error ? fk.white : fk.lime} />
      </View>
      <View style={s.flex}>
        <T size={15} w={800} color={fk.navy} numberOfLines={1}>
          {label}
        </T>
        <T size={12} w={600} color={error ? fk.red : required ? '#B45309' : fk.label} numberOfLines={1}>
          {error ? 'Needed to continue' : required ? 'Required · tap to upload' : `Optional for ${optionalFor}`}
        </T>
      </View>
      <View style={s.uploadPill}>
        <T size={13} w={800} color={fk.navy}>
          Upload
        </T>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.white },
  flex: { flex: 1, minWidth: 0 },
  wide: { flex: 1.5, minWidth: 0 },
  mid: { flex: 1.3, minWidth: 0 },
  pad: { padding: 18 },
  body: { gap: 18 },
  mt: { marginTop: 12 },
  mb: { marginBottom: 10 },
  gap: { gap: 10 },
  two: { flexDirection: 'row', gap: 14 },
  logoRow: { flexDirection: 'row', gap: 16, alignItems: 'flex-end' },
  logoWrap: { width: 60, height: 60 },
  logo: { width: 60, height: 60, borderRadius: 16, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: 60, height: 60 },
  logoBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: fk.white,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 2px 6px rgba(7,27,73,0.25)',
  },
  typeField: { marginTop: 10, height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: fk.border, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  typeFieldOpen: { borderColor: fk.navy },
  typeList: { marginTop: 6, borderRadius: 14, borderWidth: 1.5, borderColor: fk.border, paddingHorizontal: 14 },
  typeRow: { height: 44, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: fk.line },
  docHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5 },
  docDone: { backgroundColor: '#F3FBF5', borderColor: '#CFEFD8' },
  docMissing: { borderStyle: 'dashed', borderColor: fk.dashed, backgroundColor: fk.white },
  docError: { borderColor: fk.red, backgroundColor: '#FFF5F6' },
  docIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  docBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: fk.white, borderWidth: 1, borderColor: fk.line, alignItems: 'center', justifyContent: 'center' },
  uploadPill: { height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: fk.lime, justifyContent: 'center' },
  scrim: { flex: 1, backgroundColor: 'rgba(7,27,73,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: fk.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 34, gap: 16 },
  gotIt: { height: 50, borderRadius: 25, backgroundColor: fk.lime, alignItems: 'center', justifyContent: 'center' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
  repRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: fk.blue, borderWidth: 3, borderColor: fk.lime, alignItems: 'center', justifyContent: 'center' },
  desig: { height: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1.5, borderColor: fk.border, flexDirection: 'row', alignItems: 'center', gap: 4 },
  self: { alignSelf: 'flex-start' },
  docs: { gap: 8 },
  fixRing: { borderWidth: 1.5, borderColor: fk.red, borderRadius: 14, padding: 10, margin: -11 },
  checks: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
