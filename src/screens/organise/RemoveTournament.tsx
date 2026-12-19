import { useEffect, useState } from 'react';
import { Keyboard, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { WITHDRAW_NOTE_MIN } from '@/organise/config';
import { removalOf, type Removal } from '@/organise/rules';
import type { OrgTournamentSummary } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Btn, sq } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { Input } from './kit';

/** Height of the open keyboard above the sheet's own bottom padding: the comment box must stay in view. */
function useKeyboardRoom() {
  const { bottom } = useSafeAreaInsets();
  const [h, setH] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return Math.max(0, h - bottom);
}

/** The ✕ of a tournament: its label, or null when there is nothing to remove (a finished one stays for its players). */
export const removeLabel = (t: OrgTournamentSummary): string | null => {
  const r = t.canRemove ? removalOf(t) : null;
  return r === 'delete' ? `Delete ${t.name}` : r ? `Withdraw ${t.name}` : null;
};

/**
 * Behind the ✕ of a tournament (owner's rule, Dec 2026). A draft is deleted here. One that Mera Maidaan has can't be
 * taken back by the organiser: they write why, and Mera Maidaan decides. Until then they can take the request back.
 */
export function RemoveTournamentSheet({ t, onClose, onDone }: { t: OrgTournamentSummary | null; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const room = useKeyboardRoom();
  const tall = useWindowDimensions().height;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  // Keep the words while the sheet slides away; start with an empty box for another tournament.
  const [shown, setShown] = useState<{ t: OrgTournamentSummary; kind: Removal } | null>(null);
  const kind = t ? removalOf(t) : null;
  if (t && kind && shown?.t !== t) {
    setShown({ t, kind });
    if (shown?.t.id !== t.id) setNote('');
  }

  const run = async (fn: () => Promise<unknown>, done: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      toast.show(done);
      setNote('');
      onClose();
      onDone();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  if (!shown) return null;
  const x = shown.t;
  const published = x.status === 'published';
  const text =
    shown.kind === 'delete'
      ? {
          title: `Delete ${x.name}?`,
          body: x.status === 'draft' ? 'This draft and everything you filled in is removed. This can’t be undone.' : 'It is removed from your list. This can’t be undone.',
        }
      : shown.kind === 'ask'
        ? {
            title: `Withdraw ${x.name}?`,
            body: published
              ? 'It is published, so only Mera Maidaan can take it down. Tell us why. Players keep seeing it until we decide.'
              : 'It is with Mera Maidaan, so you can’t delete it yourself. Tell us why you want to withdraw it.',
          }
        : { title: 'Waiting for Mera Maidaan', body: `You asked to withdraw ${x.name}. We’ll notify you when we decide.` };
  return (
    <BottomSheet visible={!!t && !!kind} onClose={busy ? () => {} : onClose} title={text.title}>
      <ScrollView style={{ maxHeight: Math.max(220, tall * 0.8 - room) }} contentContainerStyle={{ gap: 14, paddingBottom: 4 }} keyboardShouldPersistTaps="handled">
        <T size={14.5} color={sq.muted} lh={21}>
          {text.body}
        </T>
        {shown.kind === 'delete' ? (
          <>
            <Btn kind="danger" icon="trash-outline" label="Delete" busy={busy} onPress={() => run(() => organise.deleteTournament(x.id), `${x.name} deleted`)} />
            <Btn kind="outline" label="Keep it" disabled={busy} onPress={onClose} />
          </>
        ) : shown.kind === 'ask' ? (
          <>
            <Input label="Your comment" required multiline maxLength={500} value={note} onChange={setNote} placeholder="Why do you want to withdraw it?" editable={!busy} />
            <Btn label="Send to Mera Maidaan" busy={busy} disabled={note.trim().length < WITHDRAW_NOTE_MIN} onPress={() => run(() => organise.requestWithdrawal(x.id, note), 'Sent to Mera Maidaan')} />
          </>
        ) : (
          <>
            <View style={{ backgroundColor: sq.page, borderRadius: 14, padding: 14, gap: 4 }}>
              <T size={12} w={700} color={sq.muted}>
                Your comment
              </T>
              <T size={14.5} w={600} color={sq.text} lh={20}>
                {x.withdrawal?.note}
              </T>
            </View>
            <Btn kind="outline" label="Don’t withdraw it" busy={busy} onPress={() => run(() => organise.cancelWithdrawal(x.id), `${x.name} stays`)} />
          </>
        )}
      </ScrollView>
      {room ? <View style={{ height: room }} /> : null}
    </BottomSheet>
  );
}
