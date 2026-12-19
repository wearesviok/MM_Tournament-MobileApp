import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { ORG_ROLES, ROLE_LABEL, ROLE_PERMISSIONS, type OrgRole } from '@/organise/config';
import type { MyOrganisation, OrgMember } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, Card, ErrorNote, Loading, OptionSheet, Pill, SectionLabel, sq, SubHeader } from '@/screens/squad/kit';
import { isApiError } from '@/api/errors';
import { findPlayerByMmId, parseMmId } from '@/services/findPlayer';
import { errorText, organise } from '@/services/organise';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { Input, Select, useOrganiseSession } from './kit';

const PERM_TEXT: Record<string, string> = {
  manage_org: 'edit the organisation',
  manage_members: 'manage members',
  manage_venues: 'manage venues',
  create_tournament: 'create tournaments',
  publish: 'publish approved tournaments',
};
const roleHint = (r: OrgRole) =>
  ROLE_PERMISSIONS[r].length ? `Can ${ROLE_PERMISSIONS[r].map((p) => PERM_TEXT[p]).join(', ')}.` : 'Can view the organisation and its tournaments.';

/** /organise/members?orgId: who can act for the organisation, and their role. */
export function MembersScreen() {
  const dockSpace = useTabBarSpace();
  const { orgId } = useLocalSearchParams<{ orgId: string }>();
  const { me } = useOrganiseSession();
  const { user } = useSession();
  const toast = useToast();
  const [org, setOrg] = useState<MyOrganisation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<OrgRole>('organiser');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<OrgMember | null>(null);

  const load = useCallback(() => {
    organise
      .getOrganisation(orgId)
      .then(setOrg)
      .catch((e) => setError(errorText(e)));
  }, [orgId]);
  useEffect(load, [load]);

  const canManage = !!org?.permissions.includes('manage_members');
  const mmId = parseMmId(newId);
  const add = async () => {
    if (!mmId) return;
    setBusy(true);
    try {
      const player = await findPlayerByMmId(mmId);
      if (!player) return toast.show(`Nobody has the ID ${mmId}. Check the numbers.`);
      setOrg(await organise.addMember(orgId, { userId: player.id, mmId, name: newName.trim() || player.displayName, role: newRole }));
      setNewId('');
      setNewName('');
      toast.show('Member added');
    } catch (e) {
      toast.show(isApiError(e) ? e.message : errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const change = async (m: OrgMember, role: OrgRole | null) => {
    try {
      setOrg(await organise.updateMember(orgId, m.userId, role));
      toast.show(role ? 'Role changed' : 'Member removed');
    } catch (e) {
      toast.show(errorText(e));
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <SubHeader title="Members" sub={org?.name} onBack={() => router.back()} />
      {error ? (
        <View style={styles.body}>
          <ErrorNote text={error} onRetry={load} />
        </View>
      ) : !org ? (
        <Loading />
      ) : (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: dockSpace }]} keyboardShouldPersistTaps="handled">
          {org.members.map((m) => (
            <Card key={m.userId} style={styles.row}>
              <View style={styles.flex}>
                <T size={15} w={800} color={sq.text}>
                  {m.name}
                  {m.userId === me?.id ? ' (you)' : ''}
                </T>
                <T size={12.5} color={sq.muted}>
                  {[m.userId === me?.id ? user?.mmId : m.mmId, roleHint(m.role)].filter(Boolean).join(' · ')}
                </T>
              </View>
              <Pill label={ROLE_LABEL[m.role].split(' ·')[0]!} tone={m.role === 'owner' ? 'lime' : 'grey'} />
              {canManage && <Btn small kind="ghost" icon="ellipsis-horizontal" label="" accessibilityLabel={`Change ${m.name}`} onPress={() => setEditing(m)} />}
            </Card>
          ))}

          {canManage && (
            <>
              <SectionLabel>Add a member</SectionLabel>
              <Card style={styles.card}>
                <Input label="Mera Maidaan ID" required value={newId} onChange={setNewId} placeholder="MM-4827-1936" hint="They find it in My Account." />
                <Input label="Name" value={newName} onChange={setNewName} />
                <Select
                  label="Role"
                  value={newRole}
                  options={ORG_ROLES.filter((r) => r !== 'owner' || org.myRole === 'owner').map((r) => ({ label: ROLE_LABEL[r], v: r, hint: roleHint(r) }))}
                  onChange={setNewRole}
                />
                <Btn label="Add member" icon="person-add" onPress={add} busy={busy} disabled={!mmId} />
              </Card>
            </>
          )}
        </ScrollView>
      )}
      <OptionSheet<OrgRole | 'remove'>
        visible={!!editing}
        title={editing ? `${editing.name}: role` : ''}
        value={editing?.role ?? 'viewer'}
        options={[
          ...ORG_ROLES.filter((r) => r !== 'owner' || org?.myRole === 'owner').map((r) => ({ label: ROLE_LABEL[r], v: r as OrgRole | 'remove', hint: roleHint(r) })),
          { label: 'Remove from organisation', v: 'remove' as const },
        ]}
        onPick={(v) => editing && change(editing, v === 'remove' ? null : v)}
        onClose={() => setEditing(null)}
      />
      <AppDock />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.page },
  body: { padding: 18, gap: 10 },
  card: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
});
