import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KERALA_DISTRICTS, ORG_DOC_KINDS, ORG_TYPES, STATES, TOURNAMENT_SPORTS } from '@/organise/config';
import { organisationIssues } from '@/organise/rules';
import type { MyOrganisation, OrganisationInput } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, ErrorNote, Loading, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { errorText, isOrganiseError, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { Banner, Chips, FileRow, Input, OrgStatusPill, pickFile, Select, useOrganiseSession } from './kit';

const EMPTY: OrganisationInput = {
  name: '',
  type: 'club',
  logo: null,
  sports: [],
  registrationNumber: '',
  address: { line: '', city: '', district: 'Ernakulam', state: 'Kerala', pin: '' },
  phone: '',
  email: '',
  website: '',
  representative: { name: '', designation: '', idType: 'Aadhaar', idNumber: '' },
};
const ID_TYPES = ['Aadhaar', 'PAN', 'Passport', 'Driving licence', 'Voter ID'];

/** /organise/register[?id]: register an organisation, or complete / view one. Saving keeps it as not submitted. */
export function OrganisationFormScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { me } = useOrganiseSession();
  const toast = useToast();
  const [org, setOrg] = useState<MyOrganisation | null>(null);
  const [v, setV] = useState<OrganisationInput>(() => ({ ...EMPTY, representative: { ...EMPTY.representative, name: me?.name ?? '' } }));
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState<null | 'save' | 'submit'>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    organise
      .getOrganisation(id)
      .then((o) => {
        setOrg(o);
        setV(o);
      })
      .catch((e) => setError(errorText(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const locked = !!org && !['not_submitted', 'changes_required', 'verified'].includes(org.status);
  const identityLocked = org?.status === 'verified';
  const canEdit = !org || org.permissions.includes('manage_org');
  const ro = locked || !canEdit;
  const set = (patch: Partial<OrganisationInput>) => setV((x) => ({ ...x, ...patch }));
  const addr = (patch: Partial<OrganisationInput['address']>) => setV((x) => ({ ...x, address: { ...x.address, ...patch } }));
  const rep = (patch: Partial<OrganisationInput['representative']>) => setV((x) => ({ ...x, representative: { ...x.representative, ...patch } }));
  const err = (k: string) => errors[k];

  const save = async (andSubmit: boolean) => {
    const issues = organisationIssues(andSubmit ? { ...v, documents: org?.documents ?? [] } : v);
    if (andSubmit && Object.keys(issues).length) {
      setErrors(issues);
      toast.show('Complete the highlighted details first.');
      return;
    }
    if (v.name.trim().length < 3) {
      setErrors({ name: 'Enter the organisation’s name.' });
      return;
    }
    setBusy(andSubmit ? 'submit' : 'save');
    setErrors({});
    try {
      let saved = await organise.saveOrganisation(v, org?.id);
      if (andSubmit) saved = await organise.submitOrganisation(saved.id);
      setOrg(saved);
      setV(saved);
      toast.show(andSubmit ? 'Submitted to Mera Maidaan for verification' : 'Saved');
      if (!id) router.replace({ pathname: '/organise/register', params: { id: saved.id } });
    } catch (e) {
      if (isOrganiseError(e) && e.fields) setErrors(e.fields);
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  const addDoc = async (kind: (typeof ORG_DOC_KINDS)[number]['id']) => {
    if (!org) {
      toast.show('Save the details first, then upload documents.');
      return;
    }
    const f = await pickFile('document');
    if (!f) return;
    try {
      setOrg(await organise.addOrgDocument(org.id, kind, f));
    } catch (e) {
      toast.show(errorText(e));
    }
  };
  const removeDoc = async (docId: string) => {
    if (!org) return;
    try {
      setOrg(await organise.removeOrgDocument(org.id, docId));
    } catch (e) {
      toast.show(errorText(e));
    }
  };

  const docsEditable = !!org && (org.status === 'not_submitted' || org.status === 'changes_required') && canEdit;
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader
        title={org ? 'Organisation' : 'Register organisation'}
        sub={org ? org.name : 'Step 1 of becoming an organiser'}
        onBack={() => router.back()}
        right={org ? <OrgStatusPill s={org.status} /> : undefined}
      />
      {loading ? (
        <Loading />
      ) : error ? (
        <View style={styles.body}>
          <ErrorNote text={error} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
          {org?.status === 'changes_required' && <Banner tone="red" icon="alert-circle" title="Mera Maidaan asked for changes" body={org.reviewNote} />}
          {locked && <Banner title="Under review" body="Mera Maidaan is reviewing these details. You can change them after the review." />}
          {identityLocked && (
            <Banner
              tone="green"
              icon="shield-checkmark"
              title="Verified"
              body="The name, type, registration number and representative are verified. Contact Mera Maidaan to change them."
            />
          )}

          <SectionLabel>About</SectionLabel>
          <Card style={styles.card}>
            <Input label="Organisation name" required value={v.name} onChange={(name) => set({ name })} error={err('name')} editable={!ro && !identityLocked} maxLength={120} />
            <Select
              label="Type"
              required
              value={v.type}
              options={ORG_TYPES.map((t) => ({ label: t.label, v: t.id }))}
              onChange={(type) => set({ type })}
              disabled={ro || identityLocked}
            />
            <Chips
              label="Sports"
              required
              value={v.sports}
              options={TOURNAMENT_SPORTS.map((s) => ({ label: s.name, v: s.id }))}
              onChange={(sports) => !ro && set({ sports })}
              error={err('sports')}
            />
            <Input
              label="Registration / recognition number"
              required={!['school', 'college', 'other'].includes(v.type)}
              value={v.registrationNumber}
              onChange={(registrationNumber) => set({ registrationNumber })}
              error={err('registrationNumber')}
              hint="Society, trust, company or sports council number."
              editable={!ro && !identityLocked}
            />
          </Card>

          <SectionLabel>Address and contact</SectionLabel>
          <Card style={styles.card}>
            <Input label="Address" required value={v.address.line} onChange={(line) => addr({ line })} error={err('address.line')} editable={!ro} />
            <Input label="City / town" required value={v.address.city} onChange={(city) => addr({ city })} error={err('address.city')} editable={!ro} />
            <View style={styles.two}>
              <View style={styles.flex}>
                <Select
                  label="District"
                  required
                  value={v.address.district}
                  options={KERALA_DISTRICTS.map((d) => ({ label: d, v: d as string }))}
                  onChange={(district) => addr({ district })}
                  disabled={ro}
                  error={err('address.district')}
                />
              </View>
              <View style={styles.flex}>
                <Select
                  label="State"
                  required
                  value={v.address.state}
                  options={STATES.map((d) => ({ label: d, v: d as string }))}
                  onChange={(state) => addr({ state })}
                  disabled={ro}
                />
              </View>
            </View>
            <Input
              label="PIN code"
              required
              value={v.address.pin}
              onChange={(pin) => addr({ pin: pin.replace(/\D/g, '') })}
              keyboardType="number-pad"
              maxLength={6}
              error={err('address.pin')}
              editable={!ro}
            />
            <Input label="Official phone" required value={v.phone} onChange={(phone) => set({ phone })} keyboardType="phone-pad" error={err('phone')} editable={!ro} />
            <Input label="Official email" required value={v.email} onChange={(email) => set({ email })} keyboardType="email-address" error={err('email')} editable={!ro} />
            <Input label="Website or social page" value={v.website} onChange={(website) => set({ website })} editable={!ro} />
          </Card>

          <SectionLabel>Authorised representative</SectionLabel>
          <Card style={styles.card}>
            <T size={13} color={sq.muted} lh={18}>
              The person who answers for the organisation. They become its owner on Mera Maidaan.
            </T>
            <Input
              label="Full name"
              required
              value={v.representative.name}
              onChange={(name) => rep({ name })}
              error={err('representative.name')}
              editable={!ro && !identityLocked}
            />
            <Input
              label="Designation"
              required
              value={v.representative.designation}
              onChange={(designation) => rep({ designation })}
              placeholder="Secretary, Principal, Director…"
              error={err('representative.designation')}
              editable={!ro && !identityLocked}
            />
            <View style={styles.two}>
              <View style={styles.flex}>
                <Select
                  label="ID type"
                  required
                  value={v.representative.idType}
                  options={ID_TYPES.map((d) => ({ label: d, v: d }))}
                  onChange={(idType) => rep({ idType })}
                  disabled={ro || identityLocked}
                />
              </View>
              <View style={styles.flex}>
                <Input
                  label="ID number"
                  required
                  value={v.representative.idNumber}
                  onChange={(idNumber) => rep({ idNumber })}
                  error={err('representative.id')}
                  editable={!ro && !identityLocked}
                />
              </View>
            </View>
          </Card>

          <SectionLabel>Documents</SectionLabel>
          <Card style={styles.card}>
            {!org ? (
              <T size={13} color={sq.muted} lh={18}>
                Save the details first, then upload the authorisation letter and the representative’s ID proof.
              </T>
            ) : null}
            {ORG_DOC_KINDS.map((k) => {
              const doc = org?.documents.find((d) => d.kind === k.id);
              return (
                <FileRow
                  key={k.id}
                  label={`${k.label}${k.id === 'authorisation' || k.id === 'id_proof' ? ' *' : ''}`}
                  file={doc?.file ?? null}
                  onPick={() => (docsEditable || !org ? addDoc(k.id) : toast.show('Documents can’t be changed now.'))}
                  onRemove={docsEditable && doc ? () => removeDoc(doc.id) : undefined}
                  error={err('documents') && (k.id === 'authorisation' || k.id === 'id_proof') && !doc ? err('documents') : undefined}
                />
              );
            })}
          </Card>

          {canEdit && !locked && (
            <View style={styles.bar}>
              <Btn kind="outline" label={org ? 'Save changes' : 'Save as draft'} onPress={() => save(false)} busy={busy === 'save'} flex />
              {(!org || org.status === 'not_submitted' || org.status === 'changes_required') && (
                <Btn label="Submit for verification" onPress={() => save(true)} busy={busy === 'submit'} disabled={!org} flex />
              )}
            </View>
          )}
          {!org && (
            <T size={12.5} color={sq.muted} align="center">
              Save first, upload the documents, then submit.
            </T>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 14 },
  card: { gap: 14 },
  flex: { flex: 1, minWidth: 0 },
  two: { flexDirection: 'row', gap: 10 },
  bar: { flexDirection: 'row', gap: 10, marginTop: 6 },
});
