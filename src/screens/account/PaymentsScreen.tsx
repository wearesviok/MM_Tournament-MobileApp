import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { fill, shortDate } from '@/account/format';
import { paymentTabs, refundSteps, rupees, type Payment, type PaymentStatus } from '@/account/payments';
import { dayKey } from '@/account/report';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { useT } from '@/i18n';
import { copyText } from '@/screens/squad/actions';
import { loadPayments } from '@/services/accountPages';
import type { SessionUser } from '@/services/auth.model';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { AccountPage, Btn, Card, EmptyBlock, KVRow, Pill, TabChips, usePageLoad, type PillKind } from './kit';
import { IconWell, Row, ShowMore, useParts } from './pageParts';

type Tab = 'payments' | 'refunds' | 'receipts';
const PILL: Record<PaymentStatus, PillKind> = { on_hold: 'pending', paid: 'lime', refunded: 'done', failed: 'bad' };

/** My Account › Payments & Transactions. Read only: the app never holds card, UPI or bank details. */
export function PaymentsScreen({ user }: { user: SessionUser }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.payments;
  const load = usePageLoad(`payments:${user.id}`, loadPayments);
  const [tab, setTab] = useState<Tab>('payments');
  const [open, setOpen] = useState<Payment | null>(null);
  const tabs = load.data ? paymentTabs(load.data) : null;
  return (
    <AccountPage title={P.title} load={load}>
      {tabs ? (
        tabs.payments.length === 0 ? (
          <EmptyBlock icon="wallet-outline" title={P.empty} sub={P.emptySub} action={P.find} onAction={() => router.push('/(tabs)/tournaments')} />
        ) : (
          <>
            <TabChips<Tab> tabs={(['payments', 'refunds', 'receipts'] as const).map((k) => ({ key: k, label: P.tabs[k], count: tabs[k].length }))} value={tab} onChange={setTab} />
            {tab === 'refunds' ? (
              tabs.refunds.length ? (
                tabs.refunds.map((p) => <RefundCard key={p.id} p={p} onOpen={() => setOpen(p)} />)
              ) : (
                <EmptyBlock icon="return-down-back-outline" title={P.noRefunds} />
              )
            ) : tabs[tab].length ? (
              <List key={tab} list={tabs[tab]} onOpen={setOpen} />
            ) : (
              <EmptyBlock icon="receipt-outline" title={P.noReceipts} />
            )}
          </>
        )
      ) : null}
      <Details p={open} onClose={() => setOpen(null)} />
    </AccountPage>
  );
}

function useDay() {
  const { dict } = useT();
  const today = dayKey(new Date());
  return (d: string | null) => (d ? shortDate(dict.account, d, today) : '');
}

function List({ list, onOpen }: { list: Payment[]; onOpen: (p: Payment) => void }) {
  const { dict } = useT();
  const P = dict.account.payments;
  const day = useDay();
  const { shown, more } = useParts(list);
  return (
    <>
      <Card>
        {shown.map((p, i) => {
          const sub = [P.entryFee, day(p.date)].filter(Boolean).join(' · ');
          return (
            <Row
              key={p.id}
              left={<IconWell icon="receipt-outline" />}
              title={p.title}
              sub={sub}
              a11y={`${p.title}. ${sub}. ${rupees(p.amount)}. ${P.status[p.status]}`}
              onPress={() => onOpen(p)}
              right={
                <View style={st.amount} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
                  <AT size={16} w={800}>
                    {rupees(p.amount)}
                  </AT>
                  <Pill kind={PILL[p.status]} label={P.status[p.status]} />
                </View>
              }
              last={i === shown.length - 1}
            />
          );
        })}
      </Card>
      <ShowMore more={more} />
    </>
  );
}

function Steps({ r }: { r: NonNullable<Payment['refund']> }) {
  const { dict } = useT();
  const P = dict.account.payments;
  const day = useDay();
  return (
    <View style={st.steps}>
      {refundSteps(r).map((s) => {
        const label = s.date ? fill(P.steps[s.step], { date: day(s.date) }) : s.step === 'sent' ? P.steps.sentTodo : P.steps.receivedTodo;
        return (
          <View key={s.step} style={st.step} accessible accessibilityLabel={`${label}. ${s.done ? P.stepDone : P.stepTodo}`}>
            <View style={[st.tick, !s.done && st.tickOff]}>{s.done ? <Ionicons name="checkmark" size={14} color={ac.lime} /> : null}</View>
            <AT size={14} w={s.done ? 700 : 500} color={s.done ? ac.navy : ac.text2}>
              {label}
            </AT>
          </View>
        );
      })}
    </View>
  );
}

function RefundCard({ p, onOpen }: { p: Payment; onOpen: () => void }) {
  const { dict } = useT();
  const P = dict.account.payments;
  if (!p.refund) return null;
  return (
    <Card>
      <Row
        title={p.title}
        sub={P.reason[p.refund.reason]}
        onPress={onOpen}
        a11y={`${p.title}. ${P.reason[p.refund.reason]}. ${rupees(p.refund.amount)}`}
        right={
          <AT size={18} w={800}>
            {rupees(p.refund.amount)}
          </AT>
        }
      />
      <View style={st.refundBody}>
        <Steps r={p.refund} />
      </View>
    </Card>
  );
}

function Details({ p, onClose }: { p: Payment | null; onClose: () => void }) {
  const { dict } = useT();
  const A = dict.account;
  const P = A.payments;
  const toast = useToast();
  const day = useDay();
  const [shown, setShown] = useState(p);
  if (p && p !== shown) setShown(p);
  if (!shown) return null;
  const leave = (go: () => void) => {
    onClose();
    go();
  };
  return (
    <BottomSheet visible={!!p} onClose={onClose} title={shown.title}>
      <View style={st.sheet}>
        <KVRow label={P.amount} value={rupees(shown.amount)} />
        {shown.date ? <KVRow label={P.date} value={day(shown.date)} /> : null}
        {shown.method ? <KVRow label={P.method} value={P.methods[shown.method]} /> : null}
        <KVRow label={P.statusLabel} value={P.status[shown.status]} />
        <KVRow label={P.reference} value={shown.reference} last />
        {shown.status === 'on_hold' || shown.status === 'failed' ? (
          <AT size={14} color={ac.text2} lh={1.4}>
            {shown.status === 'on_hold' ? P.holdNote : P.failedNote}
          </AT>
        ) : null}
        {shown.refund ? <Steps r={shown.refund} /> : null}
        {shown.receiptUrl ? (
          <Btn label={P.receipt} onPress={() => Linking.openURL(shown.receiptUrl!).catch(() => toast.show(P.receiptSoon))} />
        ) : shown.status === 'paid' || shown.status === 'refunded' ? (
          <AT size={14} color={ac.text2}>
            {P.receiptSoon}
          </AT>
        ) : null}
        <View style={st.btns}>
          <Btn label={P.copyRef} kind="tint" onPress={() => copyText(shown.reference).then(() => toast.show(A.copied), () => {})} style={st.flex} />
          {shown.tournamentId ? (
            <Btn label={P.openTournament} kind="tint" onPress={() => leave(() => router.push({ pathname: '/tournament/[id]', params: { id: shown.tournamentId! } }))} style={st.flex} />
          ) : null}
        </View>
        <Btn
          label={P.help}
          kind="outline"
          onPress={() => leave(() => router.push({ pathname: '/support/new', params: { topic: 'payment', text: fill(P.helpText, { ref: shown.reference, title: shown.title, amount: rupees(shown.amount) }) } }))}
        />
      </View>
    </BottomSheet>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1 },
  amount: { alignItems: 'flex-end', gap: 4 },
  steps: { gap: 10 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
  tickOff: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: ac.radioOff },
  refundBody: { paddingVertical: 14 },
  sheet: { gap: 10, paddingBottom: 8 },
  btns: { flexDirection: 'row', gap: 10 },
});
