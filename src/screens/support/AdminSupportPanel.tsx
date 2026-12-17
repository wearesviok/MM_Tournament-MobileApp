import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { SupportThread } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { Input } from '@/screens/organise/kit';
import { Btn, Card, EmptyNote, ErrorNote, Loading, sq } from '@/screens/squad/kit';
import { errorText, organiseAdmin } from '@/services/organise';
import { useToast } from '@/state/toast';
import { topicOf } from '@/support/config';
import { SupportStatusPill } from './parts';

type Row = Awaited<ReturnType<typeof organiseAdmin.adminSupportRequests>>[number];
const when = (at: string) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** MM Admin › Support: requests waiting for an answer first; open one to read it, reply or close it. */
export function AdminSupportPanel({ onChange }: { onChange?: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [thread, setThread] = useState<(SupportThread & { userName: string }) | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    organiseAdmin
      .adminSupportRequests()
      .then((l) => {
        setList(l);
        setError(null);
      })
      .catch((e) => setError(errorText(e)));
  }, []);
  useEffect(load, [load]);

  const toggle = async (id: string) => {
    if (open === id) {
      setOpen(null);
      return;
    }
    setOpen(id);
    setThread(null);
    setReply('');
    try {
      setThread(await organiseAdmin.adminSupportThread(id));
    } catch (e) {
      toast.show(errorText(e));
    }
  };
  const act = async (key: string, fn: () => Promise<SupportThread>, done: string) => {
    setBusy(key);
    try {
      const t = await fn();
      setThread((x) => (x ? { ...t, userName: x.userName } : x));
      if (key === 'reply') setReply('');
      toast.show(done);
      load();
      onChange?.();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (error) return <ErrorNote text={error} onRetry={load} />;
  if (!list) return <Loading />;
  if (!list.length) return <EmptyNote title="No support requests" />;
  return (
    <>
      {list.map((r) => (
        <Card key={r.id} style={styles.gap8}>
          <Pressable onPress={() => toggle(r.id)} accessibilityRole="button" accessibilityState={{ expanded: open === r.id }} style={styles.head}>
            <View style={styles.flex}>
              <T size={14.5} w={800} color={sq.text} numberOfLines={1}>
                {r.title}
              </T>
              <T size={12.5} color={sq.muted} numberOfLines={1}>
                {r.userName} · {topicOf(r.topic).title} · {r.number} · {when(r.updatedAt)}
              </T>
            </View>
            <SupportStatusPill s={r.status} />
          </Pressable>
          {open === r.id ? (
            !thread ? (
              <Loading />
            ) : (
              <View style={styles.gap8}>
                {thread.request.about ? (
                  <T size={12.5} color={sq.muted}>
                    About: {thread.request.about.label} ({thread.request.about.type})
                  </T>
                ) : null}
                {thread.request.diagnostics ? (
                  <T size={12.5} color={sq.muted}>
                    App {thread.request.diagnostics.appVersion} · {thread.request.diagnostics.os} · {thread.request.diagnostics.device} · last screen{' '}
                    {thread.request.diagnostics.lastScreen}
                  </T>
                ) : null}
                {thread.messages.map((m) => (
                  <View key={m.id} style={[styles.msg, m.sender === 'support' && styles.msgSupport]}>
                    <T size={12} w={700} color={sq.muted}>
                      {m.sender === 'support' ? 'Support' : thread.userName} · {when(m.createdAt)}
                    </T>
                    <T size={14} color={sq.text} lh={19}>
                      {m.body}
                    </T>
                    {m.attachments.length ? (
                      <View style={styles.photos}>
                        {m.attachments.map((f, i) => (
                          <Pressable key={`${f.uri}${i}`} onPress={() => Linking.openURL(f.uri).catch(() => {})} accessibilityLabel={`Open photo ${i + 1}`}>
                            <Image source={{ uri: f.uri }} style={styles.photo} contentFit="cover" />
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                  </View>
                ))}
                <Input label="Reply" multiline value={reply} onChange={setReply} maxLength={1000} />
                <View style={styles.actions}>
                  <Btn
                    label="Send reply"
                    onPress={() => act('reply', () => organiseAdmin.adminSupportReply(r.id, reply), 'Reply sent')}
                    busy={busy === 'reply'}
                    disabled={!reply.trim() || !!busy}
                  />
                  {thread.request.status !== 'closed' ? (
                    <Btn kind="outline" label="Close request" onPress={() => act('close', () => organiseAdmin.adminSupportClose(r.id), 'Request closed')} busy={busy === 'close'} />
                  ) : null}
                </View>
              </View>
            )
          ) : null}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  gap8: { gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  msg: { padding: 10, borderRadius: 10, backgroundColor: '#F6F8FC', gap: 4 },
  msgSupport: { backgroundColor: '#E9EFFD' },
  photos: { flexDirection: 'row', gap: 6 },
  photo: { width: 64, height: 64, borderRadius: 8 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
