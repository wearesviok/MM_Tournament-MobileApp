import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { REQUEST_STAGES, sportName, type RequestStage } from '@/organise/config';
import type { OrgTournamentView, ServiceRequest } from '@/organise/types';
import { T } from '@/screens/onboarding/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { Card, FlowHeader, Footer, fk, InfoNote, Label, Meta, s as ks, SmallBtn, StatusPill, Title } from './flowKit';
import { dateLabel, inr } from './kit';

const STAGE_TONE: Partial<Record<RequestStage, 'green' | 'amber' | 'navy' | 'grey'>> = {
  draft: 'grey',
  quotation_sent: 'navy',
  awaiting_confirmation: 'amber',
  confirmed: 'green',
  in_preparation: 'green',
  live: 'green',
  completed: 'green',
};
const short = (iso?: string | null) => (iso ? dateLabel(iso.slice(0, 10)).replace(/ \d{4}$/, '') : '');

/**
 * An individual organiser's request (boards TIndStatus, TIndRejected): the 9-stage tracker, MM's quotation (accept or
 * ask a question), then the agreement. Only Mera Maidaan confirms, publishes and runs it; nothing here publishes.
 */
export function IndividualStatusView({ t, reload }: { t: OrgTournamentView; reload: () => void }) {
  const dockSpace = useTabBarSpace();
  const req = t.requests.find((r) => r.kind === 'mm_managed') ?? null;
  const stage = t.stage ?? 'draft';
  const at = REQUEST_STAGES.findIndex((x) => x.id === stage);
  const sentBack = t.status === 'changes_required' || t.status === 'rejected';
  const review = sentBack ? t.audit.find((a) => a.action === 'request_changes' || a.action === 'reject') : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/organise'));

  const gone = t.status === 'withdrawn';
  const stageLabel = gone ? 'Withdrawn' : sentBack ? 'Changes needed' : (REQUEST_STAGES[at]?.label ?? 'Draft');

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <FlowHeader
        title="Your request"
        sub={`${t.basics.name || 'Untitled'} · MM Managed`}
        onBack={back}
        right={<StatusPill label={stageLabel} tone={gone ? 'grey' : sentBack ? 'red' : (STAGE_TONE[stage] ?? 'amber')} />}
      />
      <ScrollView contentContainerStyle={[ks.body, { paddingBottom: dockSpace }]}>
        <Card style={st.head}>
          <Title size={20}>{t.basics.name || 'Untitled tournament'}</Title>
          <Meta>
            {sportName(t.basics.sport)} · {dateLabel(t.schedule.startDate)}
            {t.venues[0] ? ` · ${t.venues[0].name}` : ''}
          </Meta>
        </Card>

        {sentBack ? (
          <View style={st.rejected}>
            <View style={st.row}>
              <Ionicons name="close-circle" size={22} color={fk.red} />
              <T size={16} w={800} color={fk.red}>
                {t.status === 'rejected' ? 'Not approved' : 'Mera Maidaan sent it back'}
              </T>
            </View>
            <T size={14} w={600} color="#7A1F25" lh={20}>
              {t.reviewNote ?? 'Mera Maidaan needs more details.'}
            </T>
            {review ? (
              <Meta size={12} color="#9B3B41">
                {review.actorName} · {short(review.at)}
              </Meta>
            ) : null}
          </View>
        ) : null}

        {gone ? <InfoNote>You asked to withdraw it. Players no longer see it.{t.reviewNote ? ` Mera Maidaan: ${t.reviewNote}` : ''}</InfoNote> : null}
        {req && !gone ? <QuotationCard req={req} reload={reload} /> : null}

        {gone ? null : (
          <>
            <Card style={st.tracker}>
              <Label>Request status</Label>
              {REQUEST_STAGES.map((x, i) => {
                const done = !sentBack ? i < at || (i === at && (x.id === 'completed' || x.id === 'confirmed')) : i < at;
                const cur = i === at;
                const date = t.stageDates[x.id];
                return (
                  <View key={x.id} style={st.stage}>
                    <View style={st.rail}>
                      <View style={[st.dot, done ? st.dotDone : cur ? (sentBack ? st.dotBad : st.dotCur) : null]}>
                        {done ? <Ionicons name="checkmark" size={12} color={fk.white} /> : cur && sentBack ? <Ionicons name="close" size={12} color={fk.white} /> : null}
                      </View>
                      {i < REQUEST_STAGES.length - 1 ? <View style={[st.line, i < at && { backgroundColor: fk.green }]} /> : null}
                    </View>
                    <View style={[ks.flex, st.stageText]}>
                      <T size={14} w={cur ? 800 : 600} color={i <= at ? fk.navy : '#9AA3BC'}>
                        {x.label}
                      </T>
                      {date && i <= at ? <Meta size={12}>{short(date)}</Meta> : null}
                    </View>
                  </View>
                );
              })}
            </Card>

            <Card style={st.checks}>
              <Label>Mera Maidaan checks</Label>
              {t.checks.map((c) => (
                <View key={c.id} style={st.row}>
                  <Ionicons
                    name={c.status === 'ok' ? 'checkmark-circle' : c.status === 'bad' ? 'close-circle' : 'time'}
                    size={20}
                    color={c.status === 'ok' ? fk.green : c.status === 'bad' ? fk.red : fk.amber}
                  />
                  <View style={ks.flex}>
                    <T size={14} w={700} color={fk.navy}>
                      {c.label}
                    </T>
                    <Meta size={12}>{c.note}</Meta>
                  </View>
                </View>
              ))}
            </Card>

          </>
        )}
        {stage === 'draft' && !gone ? <InfoNote>This request isn’t submitted yet. Finish it and submit it for MM verification.</InfoNote> : null}
        {stage === 'confirmed' ? <InfoNote>Confirmed. Mera Maidaan is preparing and will publish your tournament.</InfoNote> : null}
      </ScrollView>
      {sentBack ? (
        <Footer onBack={back} label="Edit and resubmit" onNext={() => router.push({ pathname: '/organise/new', params: { id: t.id, open: 'venue' } })} />
      ) : stage === 'draft' && !gone ? (
        <Footer onBack={back} label="Continue request" onNext={() => router.push({ pathname: '/organise/new', params: { id: t.id } })} />
      ) : null}
      <AppDock />
    </View>
  );
}

/**
 * MM's quotation for a whole-event request (MM Managed, or "We run it" for organisations): accept it or ask a question,
 * then sign the agreement. Nothing shows before MM sends a quotation or after the agreement is signed.
 */
export function QuotationCard({ req, reload }: { req: ServiceRequest; reload: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState('');
  const sent = req.status === 'quotation_sent';
  const signing = req.status === 'accepted' && !req.agreementSignedAt;
  const q = req.quote;
  if (!q || (!sent && !signing)) return null;
  const expired = !!q.validUntil && q.validUntil < new Date().toISOString().slice(0, 10);
  const run = async (key: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(key);
    try {
      await fn();
      toast.show(done);
      reload();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const ask = () =>
    run(
      'ask',
      async () => {
        await organise.askAboutQuotation(req.id, question);
        setAsking(false);
        setQuestion('');
      },
      'Question sent to Mera Maidaan',
    );
  return (
    <>
      <View style={st.quote}>
        <T size={12} w={800} color={fk.lime} em={0.08} upper>
          {sent ? 'Quotation from Mera Maidaan' : 'Quotation accepted'}
        </T>
        <T size={34} w={800} color={fk.white} style={{ fontFamily: fontFamily.bodyHeavyItalic }}>
          {inr(q.amount)}
        </T>
        {q.scope ? (
          <T size={13} w={500} color="#C9D3EE" lh={18}>
            {q.scope}
          </T>
        ) : null}
        {q.note ? (
          <T size={13} w={500} color="#C9D3EE" lh={18}>
            {q.note}
          </T>
        ) : null}
        {q.validUntil ? (
          <T size={12} w={700} color={expired ? '#FF9AA0' : fk.lime}>
            {expired ? `Expired ${short(q.validUntil)}` : `Valid until ${short(q.validUntil)}`}
          </T>
        ) : null}
        {sent ? (
          <View style={st.qBtns}>
            <Pressable
              onPress={() => run('accept', () => organise.respondToServiceRequest(req.id, 'accept'), 'Quotation accepted · sign the agreement next')}
              disabled={!!busy || expired}
              style={[st.qMain, st.qGrow, (busy === 'accept' || expired) && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              <T size={15} w={800} color={fk.navy}>
                Accept quotation
              </T>
            </Pressable>
            <Pressable onPress={() => setAsking(true)} style={st.qGhost} accessibilityRole="button">
              <T size={15} w={800} color={fk.white}>
                Ask a question
              </T>
            </Pressable>
          </View>
        ) : (
          <>
            <T size={13} w={600} color={fk.white} lh={18}>
              Sign the service agreement to confirm. Mera Maidaan confirms only after both the quotation and the agreement are accepted.
            </T>
            <Pressable
              onPress={() => run('sign', () => organise.signAgreement(req.id), 'Agreement signed · your tournament is confirmed')}
              disabled={!!busy}
              style={[st.qMain, busy === 'sign' && { opacity: 0.6 }]}
              accessibilityRole="button"
            >
              <T size={15} w={800} color={fk.navy}>
                Sign agreement
              </T>
            </Pressable>
          </>
        )}
      </View>

      <Modal visible={asking} transparent animationType="fade" onRequestClose={() => setAsking(false)}>
        <View style={st.scrim}>
          <View style={st.sheet}>
            <View style={st.between}>
              <Title size={18}>Ask about the quotation</Title>
              <SmallBtn label="Close" onPress={() => setAsking(false)} />
            </View>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              multiline
              maxLength={1000}
              placeholder="e.g. Does this include shuttles for all matches?"
              placeholderTextColor="#A9B3D1"
              style={st.input}
              accessibilityLabel="Your question"
            />
            <Pressable onPress={question.trim().length >= 5 ? ask : undefined} style={[st.qMain, question.trim().length < 5 && { opacity: 0.5 }]} accessibilityRole="button">
              <T size={15} w={800} color={fk.navy}>
                {busy === 'ask' ? 'Sending…' : 'Send question'}
              </T>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  head: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rejected: { backgroundColor: fk.redTint, borderRadius: 18, padding: 16, gap: 8, borderWidth: 1, borderColor: '#F5C6C9' },
  quote: { backgroundColor: fk.ink, borderRadius: 18, padding: 16, gap: 8 },
  qBtns: { flexDirection: 'row', gap: 10, marginTop: 6 },
  qMain: { height: 48, borderRadius: 24, backgroundColor: fk.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  qGrow: { flex: 1 },
  qGhost: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: '#3A4B78', alignItems: 'center', justifyContent: 'center' },
  tracker: { gap: 0 },
  stage: { flexDirection: 'row', gap: 12, minHeight: 40 },
  rail: { width: 22, alignItems: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: fk.under, backgroundColor: fk.white, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  dotDone: { backgroundColor: fk.green, borderColor: fk.green },
  dotCur: { borderColor: fk.navy, borderWidth: 6 },
  dotBad: { backgroundColor: fk.red, borderColor: fk.red },
  line: { flex: 1, width: 2, backgroundColor: fk.line },
  stageText: { paddingTop: 11, paddingBottom: 4 },
  checks: { gap: 12 },
  scrim: { flex: 1, backgroundColor: 'rgba(7,27,73,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: fk.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 34, gap: 14 },
  input: {
    minHeight: 100,
    borderWidth: 1.5,
    borderColor: fk.border,
    borderRadius: 14,
    padding: 12,
    fontFamily: fontFamily.bodySemiBold,
    fontSize: 15,
    color: fk.navy,
    textAlignVertical: 'top',
  },
});
