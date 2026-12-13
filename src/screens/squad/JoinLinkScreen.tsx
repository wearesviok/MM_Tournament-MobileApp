import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { positionsFor, sportLabel } from '@/config/squad';
import { T } from '@/screens/onboarding/kit';
import { squadErrorText, squads } from '@/services/squads';
import type { InviteLinkPreview } from '@/squad/types';
import { useLoginGate } from '@/state/loginGate';
import { Btn, Card, Crest, EmptyNote, ErrorNote, Loading, locationLine, OptionSheet, Pill, sq, SquadHeader, useSquadSession } from './kit';

const REASON: Record<Extract<InviteLinkPreview, { valid: false }>['reason'], string> = {
  not_found: "This invite link doesn't exist.",
  expired: 'This invite link has expired. Ask the squad admin for a new one.',
  revoked: 'This invite link was turned off by the squad admin.',
  used_up: 'This invite link has reached its limit.',
  archived: 'This squad no longer exists.',
};

/**
 * Landing page for https://meramaidaan.app/squad/join/<token> (and meramaidaan://squad/join/<token>).
 * Guests see a public-safe preview; "Join" goes through the login gate, which brings them back HERE after
 * signup/login and then redeems. The server re-checks every rule on redeem.
 */
export function JoinLinkScreen({ token }: { token: string }) {
  const { requireAuth } = useLoginGate();
  const { me } = useSquadSession();
  const [p, setP] = useState<InviteLinkPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [posSheet, setPosSheet] = useState(false);

  const [n, setN] = useState(0);
  const load = useCallback(() => {
    setError(null);
    setN((x) => x + 1);
  }, []);
  // Reload after sign-in so "my" status reflects the new user.
  useEffect(() => {
    let alive = true;
    squads
      .previewInviteLink(token)
      .then((x) => alive && setP(x))
      .catch((e) => alive && setError(squadErrorText(e)));
    return () => {
      alive = false;
    };
  }, [token, me?.id, n]);

  const redeem = () =>
    requireAuth('squad', async () => {
      setBusy(true);
      setError(null);
      try {
        const r = await squads.redeemInviteLink(token, { position });
        if (r.outcome === 'joined' || r.outcome === 'already_member') return router.replace({ pathname: '/squad/[id]', params: { id: r.squadId } });
        setDone(r.outcome === 'requested' ? 'Request sent. The admin will review it.' : 'You already asked to join. The admin will review it.');
      } catch (e) {
        setError(squadErrorText(e));
      } finally {
        setBusy(false);
      }
    });

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SquadHeader kicker="Squad invite" title="You're invited" />
      <View style={styles.body}>
        {!p && !error ? <Loading /> : null}
        {error ? <ErrorNote text={error} onRetry={!p ? load : undefined} /> : null}
        {p && !p.valid ? (
          <EmptyNote title={p.squadName ?? 'Invite link'} body={REASON[p.reason]} action="Explore squads" onAction={() => router.replace({ pathname: '/players', params: { section: 'teams' } })} />
        ) : null}
        {p?.valid ? (
          <Card style={styles.card}>
            <View style={styles.row}>
              <Crest name={p.squad.name} initials={p.squad.initials} color={p.squad.color} logo={p.squad.logo} size={60} />
              <View style={styles.flex}>
                <T size={18} w={800} color={sq.text}>
                  {p.squad.name}
                </T>
                <T size={13} color={sq.muted}>
                  {sportLabel(p.squad.sport)} · {p.squad.category} · {locationLine(p.squad.location)}
                </T>
                <T size={13} color={sq.muted}>
                  Invited by {p.invitedBy.name}
                </T>
              </View>
            </View>
            <View style={styles.pills}>
              <Pill label={p.squad.visibility === 'public' ? 'Public' : 'Private'} tone="navy" />
              <Pill label={`${p.squad.members}/${p.squad.maxMembers} members`} />
              <Pill label={p.squad.slots === 0 ? 'Full' : `${p.squad.slots} slots`} tone={p.squad.slots === 0 ? 'red' : 'green'} />
            </View>
            {done ? (
              <T size={14} w={700} color={sq.green}>
                {done}
              </T>
            ) : p.my.status === 'member' ? (
              <Btn label="Open squad" onPress={() => router.replace({ pathname: '/squad/[id]', params: { id: p.squad.id } })} />
            ) : p.my.status === 'requested' ? (
              <T size={14} w={700} color={sq.muted}>
                You already asked to join. The admin will review it.
              </T>
            ) : (
              <>
                <Btn kind="outline" label={position ? `Position: ${position}` : 'Pick a position (optional)'} onPress={() => setPosSheet(true)} />
                <Btn label={!me ? 'Sign in to join' : p.requiresApproval ? 'Ask to join' : 'Join squad'} onPress={redeem} busy={busy} disabled={p.squad.slots === 0} />
                <T size={12} color={sq.muted} lh={17}>
                  {p.requiresApproval ? 'The squad admin approves each request.' : 'You join straight away.'} A player can be in at most 5 squads and play 3 sports.
                </T>
              </>
            )}
          </Card>
        ) : null}
      </View>
      {p?.valid ? (
        <OptionSheet<string | null> visible={posSheet} title="Your position" value={position} onClose={() => setPosSheet(false)} options={[{ label: 'Any position', v: null }, ...positionsFor(p.squad.sport).map((x) => ({ label: x, v: x as string | null }))]} onPick={setPosition} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: sq.navy },
  flex: { flex: 1 },
  body: { flex: 1, backgroundColor: sq.page, borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, padding: 18, gap: 12 },
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
