import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { CANCELLATION_LINE, GENDER_CATEGORIES, sportConfig, sportName, TOURNAMENT_CATEGORIES, TOURNAMENT_SPORTS } from '@/organise/config';
import { posterTextOf } from '@/organise/poster';
import { addDays, standardRulesText } from '@/organise/rules';
import type { SuggestedVenue } from '@/organise/types';
import { select } from '@/screens/join/parts';
import { T } from '@/screens/onboarding/kit';
import { Toggle } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { useToast } from '@/state/toast';
import { fontFamily } from '@/theme';
import { ChipRow, DocRow, ErrorLine, fk, InfoNote, Meta, Radio } from './flowKit';
import { DateField, dateLabel, inr, pickFile, pickPoster } from './kit';
import {
  CARD_TITLE,
  CARDS,
  cardOf,
  cardStatus,
  feeHint,
  FORMAT_CHIP,
  formatHint,
  isStandardRules,
  teamLine,
  venueNameOf,
  type CardErrors,
  type CardId,
  type CardStatus,
  type Draft,
  type ManualVenue,
  type Step1State,
} from './wizardModel';

type Up = <K extends keyof Draft>(k: K, p: Partial<Draft[K]>) => void;
const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;
const CARD_ICON: Record<CardId, keyof typeof Ionicons.glyphMap> = { basic: 'trophy-outline', when: 'calendar-outline', teams: 'people-outline', more: 'options-outline' };
const STATUS_WORD: Record<CardStatus, string> = { done: 'Done', required: 'Required', optional: 'Optional', fix: 'Needs fixing' };

export type Step1Props = {
  st: Step1State;
  errs: CardErrors;
  /** Cards whose errors are on show (after Done or Next). */
  shown: readonly CardId[];
  open: CardId | null;
  done: readonly CardId[];
  fix: readonly CardId[];
  /** Cards Mera Maidaan asked to change (from "Fix and resubmit"): shown as "Fix" whatever their state. */
  flagged?: readonly CardId[];
  onToggle: (c: CardId) => void;
  onDone: (c: CardId) => void;
  onCardY: (c: CardId, y: number) => void;
  up: Up;
  onSport: (sport: string) => void;
  onFormat: (type: Draft['format']['type']) => void;
  onTeams: (n: number) => void;
  onFee: (text: string) => void;
  onDates: (start: string, end: string) => void;
  onRegClose: (day: string) => void;
  venues: SuggestedVenue[] | null;
  onChoose: (v: SuggestedVenue) => void;
  setManual: (m: ManualVenue) => void;
  setManualOn: (on: boolean) => void;
};

/** Step 1 · Details: four accordion cards, one open at a time (board TStep1Accordion). */
export function Step1Accordion(p: Step1Props) {
  const { st, errs, shown } = p;
  const err = (k: string) => (shown.includes(cardOf(k)) ? errs[cardOf(k)][k] : undefined);
  const [cardsY, setCardsY] = useState(0);
  return (
    <View style={s.cards} onLayout={(e) => setCardsY(e.nativeEvent.layout.y)}>
      {CARDS.map((c) => {
        const status = p.flagged?.includes(c) ? 'fix' : cardStatus(c, p.done, p.fix, errs);
        const isOpen = p.open === c;
        const known = KNOWN[c];
        const other = shown.includes(c) ? Object.entries(errs[c]).filter(([k]) => !known.includes(k)) : [];
        return (
          <View key={c} onLayout={(e) => p.onCardY(c, cardsY + e.nativeEvent.layout.y)} style={[s.card, isOpen && s.cardOpen]}>
            <Pressable
              onPress={() => p.onToggle(c)}
              style={s.head}
              accessibilityRole="button"
              aria-expanded={isOpen}
              accessibilityLabel={`${CARD_TITLE[c]}, ${STATUS_WORD[status]}. ${summaryOf(c, st)}`}
              accessibilityHint={isOpen ? 'Closes this section' : 'Opens this section'}
            >
              <View style={[s.tile, status === 'done' && s.tileDone]}>
                <Ionicons name={CARD_ICON[c]} size={20} color={status === 'done' ? fk.lime : fk.navy} />
              </View>
              <View style={s.flex}>
                <T size={16} w={800} color={fk.navy} numberOfLines={1}>
                  {CARD_TITLE[c]}
                </T>
                <T size={13} w={500} color={fk.meta} numberOfLines={1}>
                  {summaryOf(c, st)}
                </T>
              </View>
              <StatusMark status={status} />
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={18} color={fk.label} />
            </Pressable>
            {isOpen ? (
              <View style={s.body}>
                {c === 'basic' ? (
                  <BasicCard {...p} err={err} />
                ) : c === 'when' ? (
                  <WhenCard {...p} err={err} />
                ) : c === 'teams' ? (
                  <TeamsCard {...p} err={err} />
                ) : (
                  <MoreCard {...p} err={err} />
                )}
                {other.map(([k, m]) => (
                  <ErrorLine key={k} text={m} />
                ))}
                <Pressable
                  onPress={() => {
                    select();
                    p.onDone(c);
                  }}
                  style={({ pressed }) => [s.doneBtn, pressed && s.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Done with ${CARD_TITLE[c]}`}
                >
                  <T size={15} w={800} color={fk.lime}>
                    Done
                  </T>
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Field errors each card shows next to its fields; anything else is listed above its Done button. */
const KNOWN: Record<CardId, string[]> = {
  basic: ['basics.name', 'basics.sport', 'basics.category', 'format.type'],
  when: ['schedule.startDate', 'schedule.endDate', 'venue', 'venue.name', 'venue.address', 'venue.letter'],
  teams: ['format.maxTeams', 'registration.fee', 'schedule.regClose'],
  more: ['prizes.runnerUp', 'prizes.winner', 'prizes.rules', 'basics.description'],
};

/** The one-line summary under each card's title. */
export function summaryOf(c: CardId, st: Step1State): string {
  const d = st.d;
  if (c === 'basic') return d.basics.name.trim() ? `${d.basics.name.trim()} · ${sportName(d.basics.sport)}` : 'Name, sport, category and format';
  if (c === 'when') {
    const sc = d.schedule;
    const dates = sc.startDate === sc.endDate ? dateLabel(sc.startDate) : `${dateLabel(sc.startDate)} – ${dateLabel(sc.endDate)}`;
    return `${dates} · ${venueNameOf(st) ?? 'No venue yet'}`;
  }
  if (c === 'teams')
    return `${d.format.maxTeams} teams · ${!st.feeText.trim() ? 'Entry fee' : d.registration.fee > 0 ? `${inr(d.registration.fee)} entry` : 'Free'} · closes ${dateLabel(d.schedule.regClose)}`;
  const bits = [d.basics.poster ? 'Poster' : null, d.registration.gender, d.prizes.winner ? `Prize ${inr(d.prizes.winner)}` : null].filter(Boolean);
  return bits.length > 1 ? bits.join(' · ') : 'Poster, who can play, prizes, rules';
}

function StatusMark({ status }: { status: CardStatus }) {
  if (status === 'done')
    return (
      <View style={s.tick} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Ionicons name="checkmark" size={15} color={fk.white} />
      </View>
    );
  return (
    <View style={[s.pill, status === 'fix' && s.pillFix]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <T size={11} w={800} color={status === 'fix' ? fk.red : fk.meta} em={0.04}>
        {status === 'fix' ? 'Fix' : status === 'required' ? 'Required' : 'Optional'}
      </T>
    </View>
  );
}

// ======================= Card 1 · Basic information =======================
function BasicCard({ st, up, onSport, onFormat, err }: Step1Props & { err: (k: string) => string | undefined }) {
  const d = st.d;
  const cfg = sportConfig(d.basics.sport);
  const [sheet, setSheet] = useState<null | 'sport' | 'category' | 'format'>(null);
  return (
    <>
      <BoxField
        label="Tournament name"
        value={d.basics.name}
        onChange={(name) => up('basics', { name })}
        placeholder="e.g. Kochi Open Shuttle Cup"
        maxLength={100}
        counter
        error={err('basics.name')}
      />
      <View style={s.row}>
        <SelectField label="Sport" value={sportName(d.basics.sport)} onPress={() => setSheet('sport')} error={err('basics.sport')} />
        <SelectField label="Category" value={d.basics.category} onPress={() => setSheet('category')} error={err('basics.category')} />
      </View>
      <View style={s.gap8}>
        <SelectField label="Format" value={FORMAT_CHIP[d.format.type] ?? d.format.type} onPress={() => setSheet('format')} error={err('format.type')} />
        {err('format.type') ? null : <Meta size={12}>{formatHint(d.format.type)}</Meta>}
      </View>
      <SelectSheet
        visible={sheet === 'sport'}
        title="Choose sport"
        options={TOURNAMENT_SPORTS.map((x) => ({ v: x.id, label: x.name }))}
        value={d.basics.sport}
        onPick={onSport}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        visible={sheet === 'category'}
        title="Choose category"
        options={TOURNAMENT_CATEGORIES.slice(0, 6).map((c) => ({ v: c, label: c }))}
        value={d.basics.category}
        onPick={(category) => up('basics', { category })}
        onClose={() => setSheet(null)}
      />
      <SelectSheet
        visible={sheet === 'format'}
        title="Choose format"
        options={(cfg?.formats ?? []).map((f) => ({ v: f, label: FORMAT_CHIP[f] ?? f, hint: formatHint(f) }))}
        value={d.format.type}
        onPick={onFormat}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

// ======================= Card 2 · When & where =======================
const VCARD_W = 200;
function WhenCard({ st, onDates, venues, onChoose, setManual, setManualOn, err }: Step1Props & { err: (k: string) => string | undefined }) {
  const sc = st.d.schedule;
  const { manual, manualOn, choice } = st;
  const [locating, setLocating] = useState(false);
  const pin = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return;
      const at = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setManual({ ...manual, location: { lat: Math.round(at.coords.latitude * 1e5) / 1e5, lng: Math.round(at.coords.longitude * 1e5) / 1e5 } });
    } catch {
      // No location: the venue is placed at the district centre.
    } finally {
      setLocating(false);
    }
  };
  const dateErr = err('schedule.startDate') ?? err('schedule.endDate');
  return (
    <>
      <View style={s.gap8}>
        <View style={s.row}>
          <DateField
            variant="field"
            label="Starts"
            value={sc.startDate}
            min={addDays(st.today, 1)}
            max={addDays(st.today, 365)}
            onChange={(v) => onDates(v, sc.endDate < v ? v : sc.endDate)}
            error={!!err('schedule.startDate')}
          />
          <DateField
            variant="field"
            label="Ends"
            value={sc.endDate}
            min={sc.startDate}
            max={addDays(sc.startDate, 60)}
            onChange={(v) => onDates(sc.startDate, v)}
            error={!!err('schedule.endDate')}
          />
        </View>
        {dateErr ? <ErrorLine text={dateErr} /> : null}
      </View>

      {manualOn ? (
        <View style={s.manual}>
          <View style={s.between}>
            <FieldLabel>Your venue</FieldLabel>
            <Pressable onPress={() => setManualOn(false)} accessibilityRole="button" hitSlop={8}>
              <T size={13} w={800} color={fk.blue}>
                Suggested venues
              </T>
            </Pressable>
          </View>
          <BoxField
            label="Venue name"
            value={manual.name}
            onChange={(name) => setManual({ ...manual, name })}
            placeholder="e.g. St. Mary’s Parish Hall"
            maxLength={120}
            error={err('venue.name')}
          />
          <BoxField
            label="Address"
            value={manual.address}
            onChange={(address) => setManual({ ...manual, address })}
            placeholder="Street, place, PIN"
            maxLength={200}
            error={err('venue.address')}
            right={
              <Pressable
                onPress={pin}
                style={[s.pinBtn, manual.location && { backgroundColor: fk.greenTint }]}
                accessibilityRole="button"
                accessibilityLabel={manual.location ? 'Venue pinned. Pin again' : 'Pin the venue on the map'}
              >
                <Ionicons name={manual.location ? 'checkmark-circle' : 'location'} size={15} color={manual.location ? fk.greenText : fk.navy} />
                <T size={12} w={800} color={manual.location ? fk.greenText : fk.navy}>
                  {locating ? '…' : manual.location ? 'Pinned' : 'Pin'}
                </T>
              </Pressable>
            }
          />
          <View style={s.gap8}>
            <FieldLabel>Can you use it?</FieldLabel>
            <ChipRow
              options={[
                { v: 'owned', label: 'We own it' },
                { v: 'booking', label: 'Booked / rented' },
                { v: 'permission', label: 'Permission letter' },
              ]}
              value={manual.permission}
              onChange={(permission) => setManual({ ...manual, permission })}
              wrap
            />
          </View>
          {manual.permission === 'permission' ? (
            <View>
              <DocRow
                label="Permission letter"
                sub={manual.letter ? manual.letter.name : 'Needed for MM verification'}
                done={!!manual.letter}
                required
                onPress={async () => {
                  const f = await pickFile('document');
                  if (f) setManual({ ...manual, letter: f });
                }}
              />
              {err('venue.letter') ? <ErrorLine text={err('venue.letter')!} /> : null}
            </View>
          ) : null}
        </View>
      ) : (
        <View>
          <FieldLabel>Venue · free on your dates</FieldLabel>
          {venues === null ? (
            <Meta>Finding venues near you…</Meta>
          ) : venues.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={VCARD_W + 10} decelerationRate="fast" style={s.hs} contentContainerStyle={s.hsIn}>
              <View style={s.hsRow} accessibilityRole="radiogroup" accessibilityLabel="Suggested venues">
                {venues.map((v) => {
                  const on = choice?.id === v.id;
                  return (
                    <Pressable
                      key={v.id}
                      onPress={() => {
                        select();
                        onChoose(v);
                      }}
                      style={[s.vCard, on && s.vCardOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${v.name}${v.saved ? ', saved' : ''}, ${v.km != null ? `${v.km} km` : v.area}`}
                    >
                      <View style={s.between}>
                        <Radio on={on} />
                        {v.saved ? (
                          <View style={s.saved}>
                            <T size={11} w={800} color={fk.navy}>
                              Saved
                            </T>
                          </View>
                        ) : null}
                      </View>
                      <T size={15} w={800} color={fk.navy} numberOfLines={2} lh={19}>
                        {v.name}
                      </T>
                      <Meta size={12}>
                        {[
                          v.km != null ? `${v.km} km` : v.area,
                          `${v.courts} ${v.courts === 1 ? 'court' : 'courts'}`,
                          v.sport === 'multi-sport' ? 'multi-sport' : sportName(v.sport),
                        ].join(' · ')}
                      </Meta>
                      {v.status === 'pending' ? (
                        <T size={11} w={700} color={fk.amber}>
                          Verification pending
                        </T>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : (
            <Meta>No venue is free on these dates yet. Enter one yourself.</Meta>
          )}
          <Pressable onPress={() => setManualOn(true)} style={s.link} accessibilityRole="button">
            <T size={14} w={800} color={fk.blue}>
              + Enter a venue myself
            </T>
          </Pressable>
          {err('venue') ? <ErrorLine text={err('venue')!} /> : null}
        </View>
      )}
    </>
  );
}

// ======================= Card 3 · Teams & registration =======================
function TeamsCard({ st, onTeams, onFee, onRegClose, err }: Step1Props & { err: (k: string) => string | undefined }) {
  const d = st.d;
  const n = d.format.maxTeams;
  const hint = feeHint(n, st.feeText);
  return (
    <>
      <View style={s.gap8}>
        <FieldLabel>Max teams</FieldLabel>
        <View style={s.stepper}>
          <StepBtn icon="remove" label="Fewer teams" disabled={n <= 2} onPress={() => onTeams(n - (n > 16 ? 4 : 2))} />
          <T size={24} w={800} color={fk.navy} style={s.stepVal} accessibilityLiveRegion="polite" accessibilityLabel={`${n} teams`}>
            {String(n)}
          </T>
          <StepBtn icon="add" label="More teams" disabled={n >= 128} onPress={() => onTeams(n + (n >= 16 ? 4 : 2))} />
          <Meta size={12}>{teamLine(d)}</Meta>
        </View>
        {err('format.maxTeams') ? <ErrorLine text={err('format.maxTeams')!} /> : null}
      </View>
      <BoxField
        label="Entry fee (₹)"
        value={st.feeText}
        onChange={(v) => onFee(v.replace(/[^\d]/g, ''))}
        placeholder="0 if it is free"
        keyboard="number-pad"
        maxLength={6}
        prefix="₹"
        error={err('registration.fee')}
        hint={hint ?? undefined}
      />
      <View style={s.gap8}>
        <View style={s.row}>
          <View style={s.fieldCol}>
            <FieldLabel>Registration opens</FieldLabel>
            <View style={[s.box, s.boxRead]} accessible accessibilityLabel="Registration opens on approval">
              <T size={15} w={700} color={fk.meta} numberOfLines={1}>
                On approval
              </T>
            </View>
          </View>
          <DateField
            variant="field"
            label="Closes"
            value={d.schedule.regClose}
            min={addDays(st.today, 1)}
            max={addDays(d.schedule.startDate, -1)}
            onChange={onRegClose}
            error={!!err('schedule.regClose')}
          />
        </View>
        {err('schedule.regClose') ? <ErrorLine text={err('schedule.regClose')!} /> : null}
      </View>
    </>
  );
}

function StepBtn({ icon, onPress, label, disabled }: { icon: 'add' | 'remove'; onPress: () => void; label: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        select();
        onPress();
      }}
      disabled={disabled}
      style={[s.stepBtn, disabled && s.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Ionicons name={icon} size={20} color={fk.navy} />
    </Pressable>
  );
}

// ======================= Card 4 · More options =======================
function MoreCard({ st, up, err }: Step1Props & { err: (k: string) => string | undefined }) {
  const d = st.d;
  const cfg = sportConfig(d.basics.sport);
  const standard = isStandardRules(d);
  return (
    <>
      <PosterBlock d={d} venue={venueNameOf(st)} up={up} />
      <View style={s.gap8}>
        <FieldLabel>Who can play</FieldLabel>
        <ChipRow options={GENDER_CATEGORIES.map((g) => ({ v: g, label: g }))} value={d.registration.gender} onChange={(gender) => up('registration', { gender })} wrap />
      </View>
      <View style={s.gap8}>
        <FieldLabel optional>Prizes</FieldLabel>
        <View style={s.row}>
          <BoxField
            label="Winner"
            value={d.prizes.winner ? String(d.prizes.winner) : ''}
            onChange={(v) => up('prizes', { winner: num(v) })}
            keyboard="number-pad"
            maxLength={7}
            placeholder="0"
            prefix="₹"
            flex
          />
          <BoxField
            label="Runner-up"
            value={d.prizes.runnerUp ? String(d.prizes.runnerUp) : ''}
            onChange={(v) => up('prizes', { runnerUp: num(v) })}
            keyboard="number-pad"
            maxLength={7}
            placeholder="0"
            prefix="₹"
            flex
          />
        </View>
        {err('prizes.runnerUp') || err('prizes.winner') ? <ErrorLine text={(err('prizes.runnerUp') ?? err('prizes.winner'))!} /> : null}
      </View>
      <View style={s.rules}>
        <Toggle
          label={`Standard ${(cfg?.name ?? 'sport').toLowerCase()} rules`}
          hint={`${cfg?.rulesLine ?? ''} · ${CANCELLATION_LINE}`}
          value={standard}
          onChange={(on) => up('prizes', { rules: on ? standardRulesText(d.basics.sport) : '' })}
        />
        {!standard ? (
          <BoxField
            label="Your rules"
            value={d.prizes.rules}
            onChange={(rules) => up('prizes', { rules })}
            multiline
            maxLength={4000}
            placeholder="The rules teams play by"
            error={err('prizes.rules')}
          />
        ) : null}
      </View>
      <BoxField
        label="Description"
        optional
        value={d.basics.description}
        onChange={(description) => up('basics', { description })}
        multiline
        maxLength={500}
        counter
        placeholder="What makes this tournament special"
        error={err('basics.description')}
      />
      <InfoNote icon="wallet-outline">Entry fees are collected through Mera Maidaan and paid to you after the tournament.</InfoNote>
    </>
  );
}

/** "Create AI poster": made by Mera Maidaan from the name, sport, dates and venue; or the organiser's own, cropped 16:9. */
function PosterBlock({ d, venue, up }: { d: Draft; venue: string | null; up: Up }) {
  const toast = useToast();
  const [state, setState] = useState<'idle' | 'busy' | 'error'>('idle');
  const [editing, setEditing] = useState(false);
  const poster = d.basics.poster;
  const source = poster ? (d.basics.posterSource ?? 'upload') : null;
  const variant = Number(poster?.name.match(/^poster-(\d+)\.svg$/)?.[1] ?? 0);
  const input = { name: d.basics.name, sport: d.basics.sport, startDate: d.schedule.startDate, endDate: d.schedule.endDate, venue: venue ?? '' };
  const make = async (v: number, text = d.basics.posterText ?? null) => {
    setState('busy');
    try {
      const f = await organise.generatePoster({ ...input, variant: v, text });
      up('basics', { poster: f, posterSource: 'ai', posterText: text });
      setState('idle');
    } catch {
      setState('error');
    }
  };
  const upload = async () => {
    try {
      const f = await pickPoster();
      if (f) up('basics', { poster: f, posterSource: 'upload', posterText: null });
    } catch (e) {
      toast.show(errorText(e));
    }
  };
  const remove = () => up('basics', { poster: null, posterSource: null, posterText: null });

  let body: ReactNode;
  if (state === 'busy')
    body = (
      <View style={[s.posterImg, s.skeleton]} accessibilityLiveRegion="polite" accessibilityLabel="Creating your poster">
        <ActivityIndicator color={fk.navy} />
        <T size={13} w={700} color={fk.meta}>
          Creating your poster…
        </T>
      </View>
    );
  else if (state === 'error')
    body = (
      <View style={s.posterFail} accessibilityLiveRegion="polite">
        <Ionicons name="alert-circle" size={18} color={fk.red} />
        <T size={13} w={700} color={fk.red} style={s.flex}>
          Couldn’t create the poster. Try again.
        </T>
        <ActionBtn icon="refresh" label="Retry" onPress={() => make(variant)} />
      </View>
    );
  else if (poster)
    body = (
      <View style={s.gap8}>
        <View>
          <Image source={{ uri: poster.uri }} style={s.posterImg} contentFit="cover" accessibilityLabel={source === 'ai' ? 'Poster made by Mera Maidaan' : 'Your poster'} />
          {source === 'ai' ? (
            <View style={s.aiTag} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Ionicons name="sparkles" size={11} color={fk.lime} />
              <T size={10} w={800} color={fk.lime} em={0.08}>
                MM AI
              </T>
            </View>
          ) : null}
        </View>
        <View style={s.actions}>
          {source === 'ai' ? (
            <>
              <ActionBtn icon="refresh" label="Regenerate" onPress={() => make(variant + 1)} />
              <ActionBtn icon="create-outline" label="Edit text" onPress={() => setEditing(true)} />
            </>
          ) : (
            <ActionBtn icon="image-outline" label="Replace" onPress={upload} />
          )}
          <ActionBtn icon="trash-outline" label="Remove" onPress={remove} danger iconOnly />
        </View>
      </View>
    );
  else
    body = (
      <View style={s.gap8}>
        <Pressable
          onPress={() => {
            select();
            make(0);
          }}
          style={({ pressed }) => [s.aiCard, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Create AI poster, free. By Mera Maidaan, made from your name, sport, dates and venue"
        >
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="aiCard" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#F6FFD1" />
                  <Stop offset="1" stopColor="#FFFFFF" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#aiCard)" />
            </Svg>
          </View>
          <View style={s.aiTile}>
            <Ionicons name="sparkles" size={20} color={fk.lime} />
          </View>
          <View style={s.flex}>
            <View style={s.aiTitle}>
              <T size={15} w={800} color={fk.navy} numberOfLines={1} style={s.shrink}>
                Create AI poster
              </T>
              <View style={s.free}>
                <T size={10} w={800} color={fk.navy} em={0.08}>
                  FREE
                </T>
              </View>
            </View>
            <T size={12} w={500} color={fk.meta} lh={16}>
              By Mera Maidaan · made from your name, sport, dates and venue
            </T>
          </View>
        </Pressable>
        <Pressable onPress={upload} accessibilityRole="button" hitSlop={6} style={s.uploadLink}>
          <T size={13} w={800} color={fk.blue}>
            Upload my own
          </T>
        </Pressable>
      </View>
    );

  const text = posterTextOf({ ...input, variant, text: d.basics.posterText });
  return (
    <View style={s.gap8}>
      <FieldLabel optional>Poster</FieldLabel>
      {body}
      <PosterTextSheet
        visible={editing}
        initial={text}
        onClose={() => setEditing(false)}
        onSave={(t) => {
          setEditing(false);
          make(variant, t);
        }}
      />
    </View>
  );
}

function ActionBtn({ icon, label, onPress, danger, iconOnly }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean; iconOnly?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        select();
        onPress();
      }}
      style={({ pressed }) => [s.action, iconOnly && s.actionIcon, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label} poster`}
    >
      <Ionicons name={icon} size={15} color={danger ? fk.red : fk.navy} />
      {iconOnly ? null : (
        <T size={13} w={800} color={danger ? fk.red : fk.navy} numberOfLines={1}>
          {label}
        </T>
      )}
    </Pressable>
  );
}

function PosterTextSheet({
  visible,
  initial,
  onClose,
  onSave,
}: {
  visible: boolean;
  initial: { title: string; tagline: string };
  onClose: () => void;
  onSave: (t: { title: string; tagline: string }) => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [tagline, setTagline] = useState(initial.tagline);
  const [was, setWas] = useState(visible);
  if (visible !== was) {
    setWas(visible);
    if (visible) {
      setTitle(initial.title);
      setTagline(initial.tagline);
    }
  }
  return (
    <Sheet visible={visible} title="Edit poster text" onClose={onClose}>
      <View style={s.sheetForm}>
        <BoxField label="Title" value={title} onChange={setTitle} maxLength={80} counter />
        <BoxField label="Tagline" value={tagline} onChange={setTagline} maxLength={120} />
        <Pressable
          onPress={() => onSave({ title: title.trim(), tagline: tagline.trim() })}
          disabled={!title.trim()}
          style={[s.doneBtn, !title.trim() && s.off]}
          accessibilityRole="button"
          accessibilityLabel="Update poster"
        >
          <T size={15} w={800} color={fk.lime}>
            Update poster
          </T>
        </Pressable>
      </View>
    </Sheet>
  );
}

// ======================= fields and sheets =======================
function FieldLabel({ children, optional }: { children: string; optional?: boolean }) {
  return (
    <T size={12} w={700} color={fk.label} em={0.066} upper numberOfLines={1}>
      {optional ? `${children} · optional` : children}
    </T>
  );
}

/** The boxed field: 12 pt grey caps label, a 48 pt box with a 1.5 pt #DFE4EE border (red with an error). */
export function BoxField({
  label,
  optional,
  value,
  onChange,
  placeholder,
  error,
  hint,
  keyboard,
  maxLength,
  counter,
  multiline,
  prefix,
  right,
  flex,
}: {
  label: string;
  optional?: boolean;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  keyboard?: KeyboardTypeOptions;
  maxLength?: number;
  counter?: boolean;
  multiline?: boolean;
  prefix?: string;
  right?: ReactNode;
  flex?: boolean;
}) {
  return (
    <View style={[s.gap8, flex && s.fieldCol]}>
      <View style={s.between}>
        <View style={s.shrink}>
          <FieldLabel optional={optional}>{label}</FieldLabel>
        </View>
        {counter && maxLength ? (
          <T size={12} w={600} color={value.length >= maxLength ? fk.red : fk.label} accessibilityLabel={`${value.length} of ${maxLength} characters`}>
            {`${value.length} / ${maxLength}`}
          </T>
        ) : null}
      </View>
      <View style={[s.box, multiline && s.boxMulti, !!error && s.boxErr]}>
        {prefix ? (
          <T size={15} w={700} color={fk.meta}>
            {prefix}
          </T>
        ) : null}
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor="#A9B3D1"
          keyboardType={keyboard}
          maxLength={maxLength}
          multiline={multiline}
          accessibilityLabel={optional ? `${label}, optional` : label}
          style={[s.input, multiline && s.inputMulti]}
        />
        {right}
      </View>
      {error ? <ErrorLine text={error} /> : hint ? <Meta size={12}>{hint}</Meta> : null}
    </View>
  );
}

function SelectField({ label, value, onPress, error }: { label: string; value: string; onPress: () => void; error?: string }) {
  return (
    <View style={[s.gap8, s.fieldCol]}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [s.box, !!error && s.boxErr, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}. Change`}
      >
        <T size={15} w={700} color={fk.navy} numberOfLines={1} style={s.flex}>
          {value}
        </T>
        <Ionicons name="chevron-down" size={16} color={fk.label} />
      </Pressable>
      {error ? <ErrorLine text={error} /> : null}
    </View>
  );
}

/** Bottom sheet: navy scrim, 22 pt top corners, grab handle, title and a 40 pt close button. */
function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[s.sheet, { paddingBottom: 18 + insets.bottom }]} accessibilityViewIsModal role="dialog" aria-label={title}>
        <View style={s.grab} />
        <View style={s.sheetHead}>
          <T size={18} w={800} color={fk.navy} style={s.flex} numberOfLines={1}>
            {title}
          </T>
          <Pressable onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={20} color={fk.navy} />
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

function SelectSheet<V extends string>({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { v: V; label: string; hint?: string }[];
  value: V;
  onPick: (v: V) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <ScrollView style={s.sheetList} contentContainerStyle={s.sheetListIn} accessibilityRole="radiogroup">
        {options.map((o) => {
          const on = o.v === value;
          return (
            <Pressable
              key={o.v}
              onPress={() => {
                select();
                onPick(o.v);
                onClose();
              }}
              style={({ pressed }) => [s.opt, on && s.optOn, pressed && s.pressed]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.hint ? `${o.label}. ${o.hint}` : o.label}
            >
              <Radio on={on} />
              <View style={s.flex}>
                <T size={15} w={on ? 800 : 700} color={fk.navy}>
                  {o.label}
                </T>
                {o.hint ? (
                  <T size={12} w={500} color={fk.meta} lh={16}>
                    {o.hint}
                  </T>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1, minWidth: 0 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gap8: { gap: 8 },
  fieldCol: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  off: { opacity: 0.35 },
  cards: { gap: 12 },
  card: { minHeight: 76, borderRadius: 16, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white, overflow: 'hidden' },
  cardOpen: { borderColor: fk.navy },
  head: { height: 73, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  tile: { width: 44, height: 44, borderRadius: 12, backgroundColor: fk.note, alignItems: 'center', justifyContent: 'center' },
  tileDone: { backgroundColor: fk.navy },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: fk.green, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: fk.note, justifyContent: 'center' },
  pillFix: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: fk.red },
  body: { borderTopWidth: 1, borderTopColor: fk.line, padding: 14, paddingTop: 16, gap: 18 },
  doneBtn: { height: 48, borderRadius: 24, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center' },
  box: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: fk.border,
    backgroundColor: fk.white,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  boxMulti: { height: undefined, minHeight: 76, alignItems: 'flex-start', paddingVertical: 10 },
  boxErr: { borderColor: fk.red },
  boxRead: { backgroundColor: fk.page },
  input: { flex: 1, minWidth: 0, height: '100%', paddingVertical: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 15, color: fk.navy, outlineWidth: 0 } as never,
  inputMulti: { minHeight: 56, height: undefined, textAlignVertical: 'top' },
  pinBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10, borderRadius: 16, backgroundColor: '#ECEFF5', marginRight: -6 },
  manual: { gap: 16, padding: 12, borderRadius: 14, backgroundColor: fk.page },
  hs: { marginHorizontal: -14, marginTop: 10, flexGrow: 0 },
  hsIn: { paddingHorizontal: 14 },
  hsRow: { flexDirection: 'row', gap: 10 },
  vCard: { width: VCARD_W, minHeight: 124, padding: 14, gap: 6, borderRadius: 16, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white },
  vCardOn: { borderWidth: 2, borderColor: fk.navy, backgroundColor: '#F7FAE6' },
  saved: { backgroundColor: fk.lime, paddingHorizontal: 8, height: 20, borderRadius: 10, justifyContent: 'center' },
  link: { paddingVertical: 12, alignSelf: 'flex-start' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderColor: fk.border, backgroundColor: fk.white, alignItems: 'center', justifyContent: 'center' },
  stepVal: { minWidth: 40, textAlign: 'center', fontStyle: 'italic' },
  rules: { gap: 12, padding: 12, borderRadius: 14, borderWidth: 1.5, borderColor: fk.border },
  aiCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, borderColor: '#BCDD00', overflow: 'hidden' },
  aiTile: { width: 44, height: 44, borderRadius: 12, backgroundColor: fk.navy, alignItems: 'center', justifyContent: 'center' },
  aiTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  free: { height: 20, paddingHorizontal: 7, borderRadius: 10, backgroundColor: fk.lime, justifyContent: 'center' },
  uploadLink: { alignSelf: 'flex-start', paddingVertical: 4 },
  posterImg: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: fk.note },
  skeleton: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  posterFail: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: fk.redTint },
  aiTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    backgroundColor: 'rgba(7,27,73,0.85)',
  },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: fk.border,
    backgroundColor: fk.white,
  },
  actionIcon: { width: 36, paddingHorizontal: 0, justifyContent: 'center', marginLeft: 'auto' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(7,27,73,0.45)' },
  sheet: { marginTop: 'auto', backgroundColor: fk.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8, maxHeight: '85%' },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: fk.border, marginBottom: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  close: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#ECEFF5', alignItems: 'center', justifyContent: 'center' },
  sheetList: { flexGrow: 0 },
  sheetListIn: { gap: 8, paddingBottom: 4 },
  sheetForm: { gap: 16 },
  opt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: fk.border,
  },
  optOn: { borderWidth: 2, borderColor: fk.navy, backgroundColor: '#F7FAE6' },
});
