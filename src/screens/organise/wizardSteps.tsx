import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { INDIVIDUAL_EXTRAS, MM_MANAGED_SCOPE, ORG_MODELS, QUICK_SERVICES, sportName, modelLabel, type ManagementModel, type QuickServiceId } from '@/organise/config';
import { T } from '@/screens/onboarding/kit';
import { Card, CheckRow, ErrorLine, fk, InfoNote, Label, Meta, Radio, s as ks, SmallBtn, Title, UField } from './flowKit';
import { dateLabel, inr } from './kit';
import { FORMAT_CHIP, isStandardRules, teamLine, type Draft } from './wizardModel';

// ======================= Step 2 · Management =======================
export function Step2({
  d,
  individual,
  orgName,
  onEditOrganiser,
  picked,
  onPick,
  onModel,
  onBrief,
  error,
}: {
  d: Draft;
  individual: boolean;
  orgName: string;
  onEditOrganiser: () => void;
  picked: QuickServiceId[];
  onPick: (q: QuickServiceId) => void;
  onModel: (m: ManagementModel) => void;
  onBrief: (scope: string) => void;
  error: string | null;
}) {
  const m = d.management.model;
  const [showServices, setShowServices] = useState(m === 'organisation' && picked.length > 0);
  return (
    <>
      <Card style={st.who}>
        <View style={st.avatar}>
          <Ionicons name={individual ? 'person' : 'business'} size={20} color={fk.lime} />
        </View>
        <View style={ks.flex}>
          <Label>Organising as</Label>
          <T size={16} w={800} color={fk.navy} numberOfLines={1}>
            {orgName}
          </T>
        </View>
        <SmallBtn label="Change" onPress={onEditOrganiser} />
      </Card>

      {individual ? (
        <>
          <View style={st.managed}>
            <View style={st.between}>
              <T size={12} w={800} color={fk.lime} em={0.08} upper>
                MM Managed
              </T>
              <Ionicons name="lock-closed" size={16} color={fk.lime} />
            </View>
            <Title size={20} color={fk.white}>
              Mera Maidaan runs it for you
            </Title>
            <T size={13} w={500} color="#C9D3EE" lh={18}>
              Set for individual organisers. Mera Maidaan plans, approves, publishes and runs your tournament.
            </T>
            <View style={st.scope}>
              {MM_MANAGED_SCOPE.map((x) => (
                <View key={x} style={st.scopeItem}>
                  <Ionicons name="checkmark" size={14} color={fk.lime} />
                  <T size={13} w={700} color={fk.white}>
                    {x}
                  </T>
                </View>
              ))}
            </View>
          </View>
          <View>
            <Label>Extras (optional, quoted separately)</Label>
            <View style={st.list}>
              {INDIVIDUAL_EXTRAS.map((x) => (
                <CheckRow key={x.id} label={x.label} on={picked.includes(x.id)} onPress={() => onPick(x.id)} />
              ))}
            </View>
          </View>
          <UField
            label="Your requirements"
            value={d.management.brief?.scope ?? ''}
            onChange={onBrief}
            multiline
            maxLength={2000}
            placeholder="Anything Mera Maidaan should know: timings, trophies, food, number of courts…"
          />
          <InfoNote>Mera Maidaan reviews your request and sends a quotation. Nothing is confirmed until you accept it and sign the agreement.</InfoNote>
        </>
      ) : (
        <>
          <View>
            <Label>How is it managed?</Label>
            <View style={st.list}>
              {ORG_MODELS.map((x) => {
                const on = m === x.id;
                return (
                  <Pressable key={x.id} onPress={() => onModel(x.id)} style={[st.model, on && st.modelOn]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                    <Radio on={on} />
                    <View style={ks.flex}>
                      <T size={16} w={800} color={fk.navy}>
                        {x.label}
                      </T>
                      <T size={12} w={800} color={fk.blue}>
                        {x.short}
                      </T>
                      <Meta size={13}>{x.body}</Meta>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {m === 'mm_organised' ? (
            <>
              <InfoNote>Mera Maidaan sends a quotation for running the whole tournament. You accept it before anything is booked.</InfoNote>
              <UField
                label="What should Mera Maidaan organise?"
                value={d.management.brief?.scope ?? ''}
                onChange={onBrief}
                multiline
                maxLength={2000}
                placeholder="Officials, scoring, fixtures, prize ceremony… (20+ characters)"
              />
            </>
          ) : null}
          {m === 'supported' || showServices || m === 'mm_organised' ? (
            <View>
              <Label>{m === 'supported' ? 'Services from Mera Maidaan' : 'Add services (optional)'}</Label>
              <View style={st.grid}>
                {QUICK_SERVICES.map((q) => (
                  <CheckRow key={q.id} compact label={q.label} on={picked.includes(q.id)} onPress={() => onPick(q.id)} />
                ))}
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setShowServices(true)} style={st.addVenue} accessibilityRole="button">
              <T size={14} w={800} color={fk.blue}>
                + Add Mera Maidaan services (optional)
              </T>
            </Pressable>
          )}
        </>
      )}
      {error ? <ErrorLine text={error} /> : null}
    </>
  );
}

// ======================= Step 3 · Review =======================
export function Step3({
  d,
  venueName,
  individual,
  orgName,
  orgPlace,
  picked,
  onEdit,
}: {
  d: Draft;
  venueName: string;
  individual: boolean;
  orgName: string;
  /** Organisation: type, town and representative. Individual: the area. */
  orgPlace: string;
  picked: QuickServiceId[];
  onEdit: (step: 1 | 2, more?: boolean) => void;
}) {
  const r = d.registration;
  const sc = d.schedule;
  const services = QUICK_SERVICES.filter((q) => picked.includes(q.id)).map((q) => q.label);
  return (
    <>
      <Block
        title="Details"
        onEdit={() => onEdit(1)}
        rows={[
          ['Name', d.basics.name],
          ['Sport', `${sportName(d.basics.sport)} · ${d.basics.category}`],
          ['Format', `${FORMAT_CHIP[d.format.type] ?? d.format.type} · up to ${d.format.maxTeams} teams · ${teamLine(d)}`],
          ['Dates', sc.startDate === sc.endDate ? dateLabel(sc.startDate) : `${dateLabel(sc.startDate)} – ${dateLabel(sc.endDate)}`],
          ['Venue', venueName],
          ['Entry', r.feeType === 'free' ? 'Free' : `${inr(r.fee)} per ${r.feeUnit}`],
        ]}
      />
      <Block
        title="More options"
        onEdit={() => onEdit(1, true)}
        rows={[
          ['Registration', `On approval – ${dateLabel(sc.regClose)}`],
          ['Who can play', r.gender],
          ['Prizes', d.prizes.winner || d.prizes.runnerUp ? `${inr(d.prizes.winner)} · runner-up ${inr(d.prizes.runnerUp)}` : 'None'],
          ['Rules', isStandardRules(d) ? `Standard ${sportName(d.basics.sport).toLowerCase()} rules` : 'Your own rules'],
          ['Poster', d.basics.poster ? 'Added' : 'None'],
        ]}
      />
      <Block
        title="Organiser"
        onEdit={() => onEdit(2)}
        rows={[
          ['Organiser', orgPlace ? `${orgName} · ${orgPlace}` : orgName],
          ['Managed', modelLabel(d.management.model)],
          [individual ? 'Extras' : 'Services', services.length ? services.join(', ') : 'None'],
          ...(d.management.brief?.scope.trim() ? ([[individual ? 'Requirements' : 'Brief', d.management.brief.scope.trim()]] as [string, string][]) : []),
        ]}
      />
      <InfoNote tone="amber">
        {individual
          ? 'Mera Maidaan reviews your request, then sends a quotation. It is confirmed only after you accept the quotation and sign the agreement; Mera Maidaan publishes it.'
          : 'Mera Maidaan checks the tournament details, its venue and the services you asked for. You can publish once both checks pass.'}
      </InfoNote>
    </>
  );
}

function Block({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <Card style={st.block}>
      <View style={st.between}>
        <T size={13} w={800} color={fk.label} em={0.066} upper>
          {title}
        </T>
        <SmallBtn label="Edit" onPress={onEdit} />
      </View>
      {rows.map(([k, v]) => (
        <View key={k} style={st.kv}>
          <T size={13} w={600} color={fk.meta} style={st.k}>
            {k}
          </T>
          <T size={14} w={700} color={fk.navy} style={ks.flex} lh={19}>
            {v || '—'}
          </T>
        </View>
      ))}
    </Card>
  );
}

const st = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  addVenue: { paddingVertical: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center' },
  managed: { backgroundColor: fk.ink, borderRadius: 18, padding: 16, gap: 8 },
  scope: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginTop: 6 },
  scopeItem: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '50%' },
  list: { gap: 10, marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  model: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white, alignItems: 'flex-start' },
  modelOn: { borderWidth: 2, borderColor: fk.navy },
  block: { gap: 8 },
  kv: { flexDirection: 'row', gap: 10 },
  k: { width: 96 },
});
