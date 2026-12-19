import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { LayoutAnimation, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { orgTypeLabel, type ManagementModel, type QuickServiceId } from '@/organise/config';
import { defaultDraft, defaultResponsibilities, ymd } from '@/organise/rules';
import { T } from '@/screens/onboarding/kit';
import type { Organisation, OrgTournamentView, SuggestedVenue } from '@/organise/types';
import { ErrorNote, Loading } from '@/screens/squad/kit';
import { errorText, organise } from '@/services/organise';
import { askPushAfterSubmit } from '@/services/push';
import { useToast } from '@/state/toast';
import { CtaFooter, FlowHeader, Footer, fk, InfoNote, Progress, s as ks } from './flowKit';
import { useOrganiseSession } from './kit';
import { Step1Accordion } from './wizardStep1';
import {
  applySport,
  cardErrors,
  cardOf,
  draftOf,
  EMPTY_MANUAL,
  firstIncomplete,
  pressDone,
  pressNext,
  reschedule,
  sectionsLine,
  selectedQuick,
  step2Error,
  suggestedFormat,
  venueNameOf,
  withFee,
  withQuick,
  type CardId,
  type Draft,
  type ManualVenue,
  type VenueChoice,
} from './wizardModel';
import { Step2, Step3 } from './wizardSteps';

/** Step 1's own state, kept on the device per tournament: which cards are done, the venue being typed, the fee as typed. */
type Step1Meta = { done: CardId[]; formatTouched: boolean; manualOn: boolean; manual: ManualVenue; feeText: string };
const metaKey = (id: string) => `mm.organise.step1.v1.${id}`;
const LAST_SPORT = 'mm.organise.lastSport.v1';
const readMeta = async (id: string): Promise<Partial<Step1Meta> | null> => {
  try {
    const raw = await AsyncStorage.getItem(metaKey(id));
    return raw ? (JSON.parse(raw) as Partial<Step1Meta>) : null;
  } catch {
    return null;
  }
};
/** ?open= on /organise/new: a step-1 card to open ('venue' is the older name for When & where). */
const openParam = (v?: string): CardId | null => (v === 'venue' ? 'when' : v === 'basic' || v === 'when' || v === 'teams' || v === 'more' ? v : null);
const animate = () =>
  LayoutAnimation.configureNext({
    duration: 200,
    create: { type: 'easeInEaseOut', property: 'opacity' },
    update: { type: 'easeInEaseOut' },
    delete: { type: 'easeInEaseOut', property: 'opacity' },
  });

/** Who the tournament is for. `place`: the type, town and representative (organisation) or the area (individual). No verification status here: that lives in Profile. */
type Organiser = { kind: 'org'; orgId: string; name: string; place: string } | { kind: 'ind'; orgId: null; name: string; place: string };
const orgPlace = (o: Organisation, me: string) =>
  [orgTypeLabel(o.type), o.address.city, o.representative.self ? o.representative.name || me : o.representative.name].filter(Boolean).join(' · ');

/**
 * /organise/new (boards TStep1Accordion, TStep2, TStep3): the 3-step tournament form. ?orgId starts one for an
 * organisation, ?as=ind for the signed-in individual, ?id resumes a draft (or edits one MM sent back; ?open=venue opens
 * When & where). Step 1 is four accordion cards. The draft is created on the first change and saved on every change;
 * step 3 submits it for MM verification (never publishes).
 */
export function WizardScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ orgId?: string; id?: string; as?: string; step?: string; open?: string; fix?: string }>();
  const { me } = useOrganiseSession();
  const toast = useToast();
  const today = ymd(new Date());
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const [tid, setTid] = useState(params.id ?? null);
  const [t, setT] = useState<OrgTournamentView | null>(null);
  const [who, setWho] = useState<Organiser | null>(null);
  const [d, setD] = useState<Draft | null>(null);
  const [step, setStep] = useState<1 | 2 | 3>(params.step === '2' ? 2 : params.step === '3' ? 3 : 1);
  const [choice, setChoice] = useState<VenueChoice>(null);
  const [manual, setManual] = useState<ManualVenue>(EMPTY_MANUAL);
  const [manualOn, setManualOn] = useState(false);
  const [venues, setVenues] = useState<SuggestedVenue[] | null>(null);
  const [venueKey, setVenueKey] = useState(0);
  // Step 1 · the accordion
  const [open, setOpen] = useState<CardId | null>(null);
  const [done, setDone] = useState<CardId[]>([]);
  const [fix, setFix] = useState<CardId[]>([]);
  // Opened from "Fix and resubmit": the card Mera Maidaan flagged reads "Fix" until the organiser changes something in it.
  const [flagged, setFlagged] = useState<CardId[]>(() => {
    const c = params.fix === '1' ? openParam(params.open) : null;
    return c ? [c] : [];
  });
  const [shown, setShown] = useState<CardId[]>([]);
  const [feeText, setFeeText] = useState('');
  const [formatTouched, setFormatTouched] = useState(false);
  const [closeTouched, setCloseTouched] = useState(false);
  const [tried2, setTried2] = useState(false);
  const [busy, setBusy] = useState<null | 'save' | 'next' | 'submit'>(null);
  const [error, setError] = useState<string | null>(null);
  const cardY = useRef<Partial<Record<CardId, number>>>({});
  const meId = me?.id ?? null;
  const meName = me?.name ?? '';

  // ---------- load: an existing tournament, or the organisation / individual a new one is for ----------
  const load = useCallback(() => {
    if (!meId || d) return;
    const run = async () => {
      if (params.id) {
        const [x, meta] = await Promise.all([organise.getOrgTournament(params.id), readMeta(params.id)]);
        const draft = draftOf(x);
        const primary = x.venues.find((v) => v.primary);
        const pick: VenueChoice = primary ? { id: primary.venueId, name: primary.name } : null;
        const m: Step1Meta = {
          done: meta?.done ?? (x.lastStep >= 2 ? ['basic', 'when', 'teams'] : []),
          formatTouched: meta?.formatTouched ?? true,
          manualOn: !pick && !!meta?.manualOn,
          manual: meta?.manual ?? EMPTY_MANUAL,
          feeText: meta?.feeText ?? (x.registration.fee > 0 || x.lastStep >= 2 ? String(x.registration.fee) : ''),
        };
        setT(x);
        setD(draft);
        setChoice(pick);
        setDone(m.done);
        setFormatTouched(m.formatTouched);
        setManualOn(m.manualOn);
        setManual(m.manual);
        setFeeText(m.feeText);
        const errs = cardErrors({ d: draft, today, choice: pick, manualOn: m.manualOn, manual: m.manual, feeText: m.feeText });
        setOpen(openParam(params.open) ?? firstIncomplete(m.done, errs));
        saved.current = snapshot(draft, pick, m);
        if (x.organiser.kind === 'individual') setWho({ kind: 'ind', orgId: null, name: x.individual?.name ?? x.org.name, place: x.individual?.area ?? '' });
        else {
          const o = await organise.getOrganisation(x.orgId).catch(() => null);
          setWho({ kind: 'org', orgId: x.orgId, name: x.org.name, place: o ? orgPlace(o, meName) : '' });
        }
        if (!params.step && !params.open && x.status === 'draft') setStep(Math.min(3, Math.max(1, x.lastStep)) as 1 | 2 | 3);
        return;
      }
      const last = await AsyncStorage.getItem(LAST_SPORT).catch(() => null);
      /** A new draft: the last sport used (else the organisation's first), Category Open, a format suggested from the team count. */
      const fresh = (base: Draft, sport: string | null) => {
        const x = sport && sport !== base.basics.sport ? applySport(base, sport) : base;
        return { ...x, format: { ...x.format, type: suggestedFormat(x.basics.sport, x.format.maxTeams) } };
      };
      /** First visit: Basic information opens; nothing is saved until the organiser changes something. */
      const begin = (draft: Draft) => {
        setD(draft);
        setOpen('basic');
        saved.current = snapshot(draft, null, { done: [], formatTouched: false, manualOn: false, manual: EMPTY_MANUAL, feeText: '' });
      };
      if (params.as === 'ind') {
        const p = await organise.myIndividualProfile();
        if (!p) {
          router.replace('/organise/individual');
          return;
        }
        setWho({ kind: 'ind', orgId: null, name: p.name, place: [p.localBody, p.district].filter(Boolean).join(', ') });
        const draft = draftOf(defaultDraft('badminton', today, { name: p.name, phone: p.phone, email: p.email }));
        begin(
          fresh(
            { ...draft, management: { model: 'mm_managed', responsibilities: defaultResponsibilities('mm'), services: [], brief: { scope: '', budget: null, notes: '' } } },
            last,
          ),
        );
        return;
      }
      if (params.orgId) {
        const o = await organise.getOrganisation(params.orgId);
        setWho({ kind: 'org', orgId: o.id, name: o.name, place: orgPlace(o, meName) });
        begin(fresh(draftOf(defaultDraft(o.sports[0] ?? 'cricket', today, { name: meName, phone: o.phone, email: o.email })), last));
        return;
      }
      router.replace('/organise/who');
    };
    run().catch((e) => setError(errorText(e)));
  }, [meId, meName, d, params.id, params.as, params.orgId, params.step, params.open, today]);
  useFocusEffect(load);

  // Suggested venues follow the sport and the dates (only venues free on those days).
  const sport = d?.basics.sport ?? null;
  const start = d?.schedule.startDate ?? null;
  const end = d?.schedule.endDate ?? null;
  const ownerId = who?.orgId ?? null;
  const hasWho = !!who;
  useEffect(() => {
    if (!sport || !start || !end || !hasWho) return;
    let live = true;
    organise
      .suggestedVenues(sport, ownerId, { start, end, exceptId: tid ?? undefined })
      .then((v) => {
        if (!live) return;
        setVenues(v);
        setChoice((c) => (c && !v.some((x) => x.id === c.id) ? null : c));
      })
      .catch(() => live && setVenues([]));
    return () => {
      live = false;
    };
  }, [sport, start, end, ownerId, hasWho, venueKey, tid]);

  // ---------- saving: one queue, so the lazy create never runs twice ----------
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const tidRef = useRef(tid);
  const tRef = useRef(t);
  useEffect(() => {
    tidRef.current = tid;
    tRef.current = t;
  }, [tid, t]);
  const saved = useRef('');
  const enqueue = <R,>(fn: () => Promise<R>): Promise<R> => {
    const next = queue.current.then(fn, fn);
    queue.current = next.catch(() => undefined);
    return next;
  };
  const individual = who?.kind === 'ind';
  const locked = !!t && (t.status === 'submitted' || t.status === 'under_review' || t.status === 'rejected' || t.status === 'suspended' || t.status === 'withdrawn');

  /** Create the tournament the first time something is saved. Returns its id and view. */
  const ensure = async (draft: Draft) => {
    if (tidRef.current) return { id: tidRef.current, cur: tRef.current };
    const cur = individual ? await organise.createIndividualTournament({ sport: draft.basics.sport }) : await organise.createTournament(who!.orgId!, { sport: draft.basics.sport });
    tidRef.current = cur.id;
    tRef.current = cur;
    setTid(cur.id);
    setT(cur);
    router.setParams({ id: cur.id, orgId: undefined, as: undefined });
    return { id: cur.id, cur };
  };
  const meta = (): Step1Meta => ({ done, formatTouched, manualOn, manual, feeText });

  // Autosave: every change to the values or to which cards are done (the venue typed by hand stays on the device until Next).
  const snap = d ? snapshot(d, choice, meta()) : '';
  useEffect(() => {
    if (!d || !who || locked || !snap || snap === saved.current) return;
    const timer = setTimeout(() => {
      const draft = d;
      const pick = manualOn ? null : choice;
      const m = meta();
      enqueue(async () => {
        const { id, cur } = await ensure(draft);
        let view = cur;
        if (pick && view?.venues.find((v) => v.primary)?.venueId !== pick.id) view = await organise.setTournamentVenues(id, [{ venueId: pick.id, primary: true }]);
        view = await organise.saveTournament(id, draft, Math.max(step, view?.lastStep ?? 0));
        await AsyncStorage.setItem(metaKey(id), JSON.stringify(m)).catch(() => {});
        tRef.current = view;
        setT(view);
        saved.current = snap;
      }).catch(() => {
        // Not saved now; the next change (or Save draft / Next) tries again.
      });
    }, 600);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, locked]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/organise'));
  const shell = (content: React.ReactNode) => (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader title="New tournament" onBack={back} />
      {content}
    </View>
  );
  if (error) return shell(<View style={styles.pad}>{<ErrorNote text={error} onRetry={() => (setError(null), load())} />}</View>);
  if (!d || !who) return shell(<Loading />);

  const up = <K extends keyof Draft>(k: K, p: Partial<Draft[K]>) => {
    if (flagged.length) setFlagged((f) => f.filter((c) => !Object.keys(p).some((f2) => cardOf(`${String(k)}.${f2}`) === c)));
    setD((x) => (x ? { ...x, [k]: { ...x[k], ...p } } : x));
  };
  const picked = selectedQuick(d);
  const st1 = { d, today, choice, manualOn, manual, feeText };
  const venueName = venueNameOf(st1);
  const errs = cardErrors(st1);
  const err2 = tried2 ? step2Error(d, today) : null;

  // ---------- save ----------
  /** Save draft / Next: create if needed, save the venue (entered or picked) and the draft. Returns its id. */
  const persist = (lastStep: number) =>
    enqueue(async () => {
      const { id, cur: first } = await ensure(d);
      let cur = first;
      let pick = manualOn ? null : choice;
      const manualReady = manualOn && !Object.keys(errs.when).some((k) => k.startsWith('venue'));
      if (manualReady) {
        const pinInText = manual.address.match(/\b6\d{5}\b/)?.[0] ?? '';
        const v = await organise.quickVenue(
          { name: manual.name, address: manual.address, pin: pinInText, location: manual.location, permission: manual.permission, letter: manual.letter },
          d.basics.sport,
          who.orgId,
        );
        pick = { id: v.id, name: v.name };
        setChoice(pick);
        setManualOn(false);
        setManual(EMPTY_MANUAL);
        setVenueKey((k) => k + 1);
      }
      if (pick && cur?.venues.find((v) => v.primary)?.venueId !== pick.id) cur = await organise.setTournamentVenues(id, [{ venueId: pick.id, primary: true }]);
      cur = await organise.saveTournament(id, d, lastStep);
      const m = { ...meta(), ...(manualReady ? { manualOn: false, manual: EMPTY_MANUAL } : null) };
      await AsyncStorage.setItem(metaKey(id), JSON.stringify(m)).catch(() => {});
      saved.current = snapshot(d, pick, m);
      tRef.current = cur;
      setT(cur);
      return id;
    });
  const run = async (kind: 'save' | 'next' | 'submit', fn: () => Promise<void>) => {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      toast.show(errorText(e));
    } finally {
      setBusy(null);
    }
  };
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  /** Scroll a card into view once the accordion has settled. */
  const reveal = (c: CardId) => setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, (cardY.current[c] ?? 0) - 12), animated: true }), 240);
  const saveDraft = () =>
    run('save', async () => {
      await persist(Math.max(step, t?.lastStep ?? 0));
      toast.show('Draft saved · find it in My tournaments');
    });

  // ---------- step 1 · the accordion ----------
  const toggle = (c: CardId) => {
    animate();
    setOpen((o) => (o === c ? null : c));
  };
  const onDone = (c: CardId) => {
    const r = pressDone(c, done, errs);
    animate();
    setDone(r.done);
    setShown((x) => (x.includes(c) ? x : [...x, c]));
    if (r.ok) setFix((x) => x.filter((y) => y !== c));
    else setFix((x) => (x.includes(c) ? x : [...x, c]));
    setOpen(r.open);
    if (r.open) reveal(r.open);
  };
  const next = () => {
    if (step === 1) {
      const r = pressNext(done, errs);
      if (!r.ok) {
        animate();
        setFix(r.fix);
        setShown((x) => [...new Set([...x, ...r.fix])]);
        setOpen(r.open);
        reveal(r.open);
        return;
      }
      return run('next', async () => {
        await persist(2);
        setStep(2);
        top();
      });
    }
    if (step === 2) {
      setTried2(true);
      if (step2Error(d, today)) return;
      return run('next', async () => {
        await persist(3);
        setStep(3);
        top();
      });
    }
    return run('submit', async () => {
      const id = await persist(3);
      await organise.submitTournament(id);
      toast.show('Submitted for MM verification');
      askPushAfterSubmit();
      router.replace({ pathname: '/organise/tournament/[id]', params: { id } });
    });
  };
  const goStep = (n: number) => {
    setStep(n as 1 | 2 | 3);
    top();
  };
  const prev = () => goStep(step === 3 ? 2 : 1);

  // ---------- field handlers ----------
  const onSport = (sp: string) => {
    setD((x) => {
      if (!x) return x;
      const y = applySport(x, sp);
      return formatTouched ? y : { ...y, format: { ...y.format, type: suggestedFormat(sp, y.format.maxTeams) } };
    });
    AsyncStorage.setItem(LAST_SPORT, sp).catch(() => {});
    setVenues(null);
  };
  const onFormat = (type: Draft['format']['type']) => {
    setFormatTouched(true);
    up('format', { type });
  };
  const onTeams = (n: number) =>
    setD((x) => {
      if (!x) return x;
      const maxTeams = Math.max(2, Math.min(128, n));
      return {
        ...x,
        format: { ...x.format, maxTeams, minTeams: Math.min(x.format.minTeams, maxTeams), type: formatTouched ? x.format.type : suggestedFormat(x.basics.sport, maxTeams) },
      };
    });
  const onFee = (text: string) => {
    setFeeText(text);
    setD((x) => (x ? withFee(x, text) : x));
  };
  const onDates = (a: string, b: string) => setD((x) => (x ? reschedule(x, a, b, today, closeTouched) : x));
  const onRegClose = (day: string) => {
    setCloseTouched(true);
    up('schedule', { regClose: day, teamConfirm: day, squadDeadline: day, fixturesDate: day });
  };
  const onPick = (q: QuickServiceId) => {
    const nextPicked = picked.includes(q) ? picked.filter((x) => x !== q) : [...picked, q];
    setD((x) => (x ? { ...x, management: withQuick(x, nextPicked, venueName ?? '') } : x));
  };
  const onModel = (model: ManagementModel) =>
    setD((x) => {
      if (!x) return x;
      const m = { ...x.management, model, brief: model === 'mm_organised' ? (x.management.brief ?? { scope: '', budget: null, notes: '' }) : null };
      return { ...x, management: withQuick({ ...x, management: m }, selectedQuick(x), venueName ?? '') };
    });
  const onBrief = (scope: string) => up('management', { brief: { budget: null, notes: '', ...d.management.brief, scope } });
  const editOrganiser = () =>
    individual ? router.push({ pathname: '/organise/individual', params: { edit: '1' } }) : router.push({ pathname: '/organise/register', params: { id: who.orgId! } });

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <FlowHeader
        title={t?.basics.name && t.status !== 'draft' ? t.basics.name : 'New tournament'}
        sub="Draft · saved automatically"
        onBack={back}
        onSaveDraft={locked ? undefined : saveDraft}
      />
      <Progress step={step} onStep={locked ? undefined : goStep} />
      <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={[ks.body, styles.body, { paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
        {locked ? <InfoNote tone="amber">Mera Maidaan is reviewing this tournament. You can edit it again after the review.</InfoNote> : null}
        {t?.status === 'changes_required' && t.reviewNote ? <InfoNote tone="amber">{`Mera Maidaan asked for changes: ${t.reviewNote}`}</InfoNote> : null}
        {step === 1 ? (
          <>
            <Step1Accordion
              st={st1}
              errs={errs}
              shown={shown}
              open={open}
              done={done}
              fix={fix}
              flagged={flagged}
              onToggle={toggle}
              onDone={onDone}
              onCardY={(c, y) => (cardY.current[c] = y)}
              up={up}
              onSport={onSport}
              onFormat={onFormat}
              onTeams={onTeams}
              onFee={onFee}
              onDates={onDates}
              onRegClose={onRegClose}
              venues={venues}
              onChoose={(v) => setChoice({ id: v.id, name: v.name })}
              setManual={setManual}
              setManualOn={setManualOn}
            />
            <T size={13} w={700} color={fk.meta} align="center" accessibilityLiveRegion="polite">
              {sectionsLine(done, errs)}
            </T>
          </>
        ) : step === 2 ? (
          <Step2
            d={d}
            individual={individual}
            orgName={who.name}
            onEditOrganiser={editOrganiser}
            picked={picked}
            onPick={onPick}
            onModel={onModel}
            onBrief={onBrief}
            error={err2}
          />
        ) : (
          <Step3
            d={d}
            venueName={venueName ?? '—'}
            individual={individual}
            orgName={who.name}
            orgPlace={who.place}
            picked={picked}
            onEdit={(to, more) => {
              if (to === 1) {
                setOpen(more ? 'more' : 'basic');
                if (more) reveal('more');
              }
              goStep(to);
            }}
          />
        )}
      </ScrollView>
      {locked ? (
        <Footer label="Back to tournament" onNext={back} />
      ) : step === 1 ? (
        <CtaFooter label="Next: Management" a11yLabel="Next: Management, step 2 of 3" onPress={next} busy={busy === 'next'} />
      ) : (
        <Footer onBack={prev} label={step === 3 ? 'Submit for MM Verification' : 'Next: Review'} onNext={next} busy={busy === 'next' || busy === 'submit'} />
      )}
    </View>
  );
}

/** What autosave compares: the values and which cards are done. */
function snapshot(d: Draft, choice: VenueChoice, m: Step1Meta) {
  return JSON.stringify([d, choice?.id ?? null, m]);
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: fk.page },
  flex: { flex: 1 },
  pad: { padding: 18 },
  body: { gap: 14 },
});
