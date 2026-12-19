import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { checkClub, clubGroups, CLUB_NAME_MAX, type Club, type ClubForm } from '@/account/clubs';
import { fill } from '@/account/format';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Chip } from '@/components/ui/Chip';
import { MyAvatar } from '@/components/ui/MyAvatar';
import { UserBadge } from '@/components/ui/UserBadge';
import { useT } from '@/i18n';
import { Input } from '@/screens/organise/kit';
import { SquadCrest } from '@/screens/squad/SquadCard';
import { loadTeams, saveClubs, type TeamRow } from '@/services/accountPages';
import { squadErrorText, squads } from '@/services/squads';
import type { Invitation } from '@/squad/types';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, Pill, SectionHead, usePageLoad } from './kit';
import { ConfirmSheet, IconWell, NavyCard, Row, useBusy, type Confirm } from './pageParts';
import { sportLabel } from './SportsScreen';

const CLUB_SPORTS = ['cricket', 'football', 'badminton', 'volleyball', 'pickleball', 'basketball', 'athletics', 'swimming'];
const openSquad = (id: string) => router.push({ pathname: '/squad/[id]', params: { id } });

/** My Account › My Teams & Clubs. Teams are the Squad tab's own data, so joining or leaving shows in both. */
export function TeamsScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const T = A.teams;
  const toast = useToast();
  const load = usePageLoad(`teams:${user.id}`, () => loadTeams(user));
  const { busy, run } = useBusy();
  const [ask, setAsk] = useState<Confirm | null>(null);
  const [club, setClub] = useState<Club | 'new' | null>(null);
  const d = load.data;

  const answer = (i: Invitation, yes: boolean) =>
    run(`${i.id}:${yes}`, async () => {
      try {
        await squads.respondInvitation(i.id, yes);
        toast.show(yes ? fill(T.joined, { team: i.squad.name }) : T.declined);
      } catch (e) {
        toast.show(squadErrorText(e)); // expired, already answered, team full, too many squads
      }
      await load.reload();
    });
  const leave = (r: TeamRow) => {
    const title = fill(T.leaveTitle, { team: r.squad.name });
    if (r.mustHandOver) {
      setAsk({ title, body: T.handOver, action: T.openTeam, run: () => openSquad(r.squad.id) });
      return;
    }
    setAsk({
      title,
      body: r.squad.members <= 1 ? T.leaveLast : T.leaveBody,
      action: T.leave,
      cancel: T.stay,
      danger: true,
      run: async () => {
        try {
          await squads.leaveSquad(r.squad.id);
          toast.show(fill(T.left, { team: r.squad.name }));
        } catch (e) {
          toast.show(squadErrorText(e));
        }
        await load.reload();
      },
    });
  };
  const keepClubs = async (list: Club[]) => {
    try {
      await saveClubs(user, list);
      setClub(null);
      await load.reload();
    } catch {
      toast.show(A.couldNotSave);
    }
  };

  const groups = clubGroups(d?.clubs ?? []);
  const clubRow = (c: Club, i: number, list: Club[]) => (
    <Row
      key={c.id}
      left={<IconWell icon="shield-outline" />}
      title={c.name}
      sub={`${sportLabel(c.sport)} · ${c.to === null ? fill(T.since, { from: c.from }) : fill(T.years, { from: c.from, to: c.to })} · ${T.addedByYou}`}
      onPress={() => setClub(c)}
      last={i === list.length - 1}
    />
  );

  return (
    <AccountPage title={T.title} load={load}>
      {d ? (
        <>
          {d.invitations.map((i) => (
            <NavyCard key={i.id} style={st.invite}>
              <View style={st.row}>
                <SquadCrest {...i.squad} size={48} />
                <View style={st.flex}>
                  <AT size={17} w={800} color={ac.white} lh={1.25}>
                    {fill(T.invited, { team: i.squad.name })}
                  </AT>
                  <AT size={14} color={ac.onNavyMuted} lh={1.3}>
                    {[i.position ? fill(T.invitedAs, { sport: sportLabel(i.squad.sport), position: i.position }) : sportLabel(i.squad.sport), fill(T.invitedBy, { name: i.invitedBy.name })].join(' · ')}
                  </AT>
                </View>
              </View>
              {i.message ? (
                <AT size={14} color={ac.white} lh={1.4}>
                  {i.message}
                </AT>
              ) : null}
              <View style={st.btns}>
                <Btn label={T.join} a11y={`${T.join}, ${i.squad.name}`} kind="lime" onPress={() => answer(i, true)} busy={busy === `${i.id}:true`} disabled={!!busy} style={st.flex} />
                <Btn label={T.decline} a11y={`${T.decline}, ${i.squad.name}`} kind="outline" outlineColor={ac.white} onPress={() => answer(i, false)} busy={busy === `${i.id}:false`} disabled={!!busy} style={st.flex} />
              </View>
            </NavyCard>
          ))}

          {d.teams.length ? <SectionHead title={T.myTeams} /> : null}
          {d.teams.map((r) => (
            <TeamCard key={r.squad.id} r={r} user={user} onLeave={() => leave(r)} />
          ))}
          {d.teams.length ? (
            <View style={st.btns}>
              <Btn label={T.create} icon="add" onPress={() => router.push('/squad/create')} style={st.flex} />
              <Btn label={T.findTeam} icon="search" kind="outline" onPress={findTeam} style={st.flex} />
            </View>
          ) : (
            <>
              <EmptyBlock icon="people-outline" title={T.empty} sub={T.emptySub} action={T.create} onAction={() => router.push('/squad/create')} />
              <Btn label={T.findTeam} icon="search" kind="outline" onPress={findTeam} />
            </>
          )}

          <SectionHead title={T.currentClub} right={<Btn label={T.addClub} icon="add" kind="tint" small onPress={() => setClub('new')} />} />
          <Card pad={!groups.current.length}>
            {groups.current.length ? (
              groups.current.map(clubRow)
            ) : (
              <AT size={14} color={ac.text2} lh={1.4}>
                {T.noClub}
              </AT>
            )}
          </Card>
          {groups.previous.length ? (
            <>
              <SectionHead title={T.previousClubs} />
              <Card>{groups.previous.map(clubRow)}</Card>
            </>
          ) : null}

          <ConfirmSheet ask={ask} onClose={() => setAsk(null)} />
          <ClubSheet
            club={club}
            defaultSport={user.sports[0]?.sport ?? 'football'}
            onClose={() => setClub(null)}
            onSave={(c) => keepClubs([...d.clubs.filter((x) => x.id !== c.id), c])}
            onRemove={(id) => keepClubs(d.clubs.filter((x) => x.id !== id))}
          />
        </>
      ) : null}
    </AccountPage>
  );
}
const findTeam = () => router.push({ pathname: '/(tabs)/players', params: { section: 'teams' } });

function TeamCard({ r, user, onLeave }: { r: TeamRow; user: SessionUser; onLeave: () => void }) {
  const { dict } = useT();
  const T = dict.account.teams;
  const s = r.squad;
  const role = s.my.role ?? 'player';
  const count = s.members === 1 ? T.player : fill(T.players, { n: s.members });
  return (
    <Card pad style={st.team}>
      <View style={st.row}>
        <SquadCrest name={s.name} initials={s.initials} color={s.color} logo={s.logo} size={48} />
        <View style={st.flex}>
          <AT size={17} w={800} lh={1.25}>
            {s.name}
          </AT>
          <AT size={13} color={ac.text2} lh={1.3}>
            {[sportLabel(s.sport), s.position].filter(Boolean).join(' · ')}
          </AT>
        </View>
        <Pill kind={role === 'admin' || role === 'captain' ? 'lime' : 'muted'} label={T.roles[role]} />
      </View>
      <View style={st.row} accessible accessibilityLabel={`${r.faces.map((f) => f.name).join(', ')}. ${count}`}>
        <View style={st.faces}>
          {r.faces.map((f, i) =>
            f.id === user.id && !f.avatar?.iconId ? (
              <MyAvatar key={f.id} user={user} size={32} ring={{ width: 2, color: ac.white }} style={i ? st.overlap : undefined} />
            ) : (
              <UserBadge key={f.id} user={f} size={32} ring={{ width: 2, color: ac.white }} style={i ? st.overlap : undefined} />
            ),
          )}
        </View>
        <AT size={13} color={ac.text2}>
          {count}
        </AT>
      </View>
      <View style={st.btns}>
        <Btn label={r.canManage ? T.manage : T.view} a11y={`${r.canManage ? T.manage : T.view}, ${s.name}`} small onPress={() => openSquad(s.id)} style={st.flex} />
        <Btn label={T.leave} a11y={`${T.leave}, ${s.name}`} kind="outline" small onPress={onLeave} style={st.flex} />
      </View>
    </Card>
  );
}

/** Add, edit or remove a club. The player types it, so it is always marked "Added by you". */
function ClubSheet({ club, defaultSport, onClose, onSave, onRemove }: { club: Club | 'new' | null; defaultSport: string; onClose: () => void; onSave: (c: Club) => void; onRemove: (id: string) => void }) {
  const { dict } = useT();
  const A = dict.account;
  const T = A.teams;
  const blank: ClubForm = { name: '', sport: defaultSport, from: '', to: '' };
  const [f, setF] = useState<ClubForm>(blank);
  const [tried, setTried] = useState(false);
  const [openedFor, setOpenedFor] = useState<Club | 'new' | null>(null);
  if (club !== openedFor) {
    setOpenedFor(club);
    if (club) {
      setTried(false);
      setF(club === 'new' ? blank : { name: club.name, sport: club.sport, from: String(club.from), to: club.to === null ? '' : String(club.to) });
    }
  }
  const err = checkClub(f, new Date().getFullYear());
  const say = (k: typeof err) => (tried && err === k && k ? T.clubErr[k] : undefined);
  const save = () => {
    setTried(true);
    if (err) return;
    onSave({ id: club && club !== 'new' ? club.id : `club-${Date.now()}`, name: f.name.trim(), sport: f.sport, from: Number(f.from), to: f.to ? Number(f.to) : null });
  };
  const year = (v: string) => v.replace(/\D/g, '').slice(0, 4);
  return (
    <BottomSheet visible={!!club} onClose={onClose} title={club === 'new' ? T.addClub : T.editClub}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.form}>
        <Input label={T.clubName} value={f.name} onChange={(name) => setF({ ...f, name })} error={say('name')} maxLength={CLUB_NAME_MAX} required />
        <AT size={14} w={700}>
          {T.clubSport}
        </AT>
        <View style={st.chips} accessibilityRole="radiogroup">
          {[...new Set([f.sport, ...CLUB_SPORTS])].filter(Boolean).map((s) => (
            <Chip key={s} label={sportLabel(s)} selected={f.sport === s} onPress={() => setF({ ...f, sport: s })} />
          ))}
        </View>
        <Input label={T.clubFrom} value={f.from} onChange={(v) => setF({ ...f, from: year(v) })} error={say('from')} maxLength={4} required />
        <Input label={T.clubTo} value={f.to} onChange={(v) => setF({ ...f, to: year(v) })} error={say('to')} maxLength={4} />
        <Btn label={A.save} onPress={save} />
        {club && club !== 'new' ? <Btn label={T.removeClub} kind="outline" onPress={() => onRemove(club.id)} /> : null}
      </ScrollView>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  btns: { flexDirection: 'row', gap: 10 },
  invite: { gap: 14 },
  team: { gap: 12 },
  faces: { flexDirection: 'row' },
  overlap: { marginLeft: -9 },
  form: { gap: 12, paddingBottom: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
