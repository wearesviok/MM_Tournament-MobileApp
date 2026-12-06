import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Notice } from '@/components/ui/Notice';
import { LevelBars, skillLevel, type SkillLevel } from '@/components/ui/SkillLevel';
import { isApiError } from '@/api/errors';
import { catalogById } from '@/data/sportsCatalog';
import { useT } from '@/i18n';
import { CatalogGlyph, PressScale, T } from '@/screens/onboarding/kit';
import { SkillSheet } from '@/screens/onboarding/SkillSheet';
import {
  confirmPayment,
  createTeam,
  getMyTeams,
  getQuote,
  getTournament,
  myUpcoming,
  registerTournament,
  RegistrationNotConfirmedError,
  releaseRegistration,
  scheduleReminders,
  searchPartners,
  startPayment,
  type JoinTournamentItem,
  type PaymentOrder,
  type MyTeam,
  type Partner,
  type Quote,
  type RegisterInput,
} from '@/services/tournaments';
import { useJoin } from '@/state/join';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { fontFamily, jt } from '@/theme';
import { runCheckout } from './checkout';
import { dateSpan, dayLabel, inr } from './format';
import { LoadError } from './LoadError';
import { select } from './parts';
import { existingEntryFor, isAlreadyEntered, joinErrorMessage, pendingHoldFor, quoteMode, teamNameOk } from './registerLogic';
import { useTestCheckout } from './TestCheckoutSheet';
import { useResumePayment, type PendingHold } from './useResumePayment';

type Mode = RegisterInput['mode'];
type MCI = ComponentProps<typeof MaterialCommunityIcons>['name'];
const NEW = '__new__';

function Label({ children }: { children: string }) {
  return (
    <T size={13} w={800} em={0.16} color={jt.mute} style={styles.label}>
      {children}
    </T>
  );
}

function ModeCard({ icon, title, sub, on, disabled, onPress }: { icon: MCI; title: string; sub: string; on: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: on, disabled }}
      accessibilityLabel={`${title}. ${sub}`}
      style={[styles.mode, on && styles.modeOn, disabled && styles.dis40]}
    >
      <View style={[styles.modeIcon, on && styles.modeIconOn]}>
        <MaterialCommunityIcons name={icon} size={22} color={on ? jt.lime : jt.blue} />
      </View>
      <T size={16} w={900} color={jt.ink} style={styles.mt10} numberOfLines={1}>
        {title}
      </T>
      <T size={12} color={on ? jt.ink : jt.mute} numberOfLines={2}>
        {sub}
      </T>
      {on && (
        <View style={styles.tick}>
          <Ionicons name="checkmark" size={14} color={jt.lime} />
        </View>
      )}
    </Pressable>
  );
}

function Radio({ on }: { on: boolean }) {
  return <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>;
}

/** Register: mode → player / team / partner → payment summary → agree → pay. */
export function RegisterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const j = useJoin();
  const toast = useToast();
  const testCheckout = useTestCheckout();
  const resumer = useResumePayment();
  const { t: tr } = useT();
  const { user, updateSkills, area } = useSession();
  const [t, setT] = useState<JoinTournamentItem | null | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadTry, setLoadTry] = useState(0);
  const [teamsFailed, setTeamsFailed] = useState(false);
  const [teamsTry, setTeamsTry] = useState(0);
  const [quoteFailed, setQuoteFailed] = useState(false);
  const [quoteTry, setQuoteTry] = useState(0);
  /** The unpaid hold this screen created whose checkout didn't finish: the next Pay resumes it (never a 409). */
  const held = useRef<PendingHold | null>(null);
  const [mode, setMode] = useState<Mode | null>(null);
  const [teams, setTeams] = useState<MyTeam[] | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newTeam, setNewTeam] = useState<(MyTeam & { inviteLink: string }) | null>(null);
  const [partnerQ, setPartnerQ] = useState('');
  const [partners, setPartners] = useState<Partner[]>([]);
  const [partner, setPartner] = useState<Partner | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<null | 'rules' | 'refund' | 'level'>(null);

  useEffect(() => {
    let alive = true;
    getTournament(id, j.centre)
      .then((r) => {
        if (!alive) return;
        setT(r);
        // Preselect the first mode the tournament takes: team / solo / singles (never `solo` for singles+doubles).
        if (r) setMode((m) => quoteMode(r.entryMode, m));
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [id, j.centre, loadTry]);
  const sportId = t?.sport;
  useEffect(() => {
    if (!sportId) return;
    let alive = true;
    getMyTeams(sportId)
      .then((r) => {
        if (alive) setTeams(r);
      })
      .catch(() => {
        if (alive) setTeamsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [sportId, teamsTry]);
  // A new mode (or a Retry) starts a fresh quote: clear the old total while it loads.
  const quoteKey = t ? `${t.id}:${quoteMode(t.entryMode, mode)}:${quoteTry}` : '';
  const [lastQuoteKey, setLastQuoteKey] = useState(quoteKey);
  if (lastQuoteKey !== quoteKey) {
    setLastQuoteKey(quoteKey);
    setQuote(null);
    setQuoteFailed(false);
  }
  useEffect(() => {
    if (!t) return;
    let alive = true; // a slower, older quote (singles → doubles) must not overwrite the newer one
    getQuote(t, quoteMode(t.entryMode, mode))
      .then((q) => {
        if (alive) setQuote(q);
      })
      .catch(() => {
        if (alive) setQuoteFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [t, mode, quoteTry]);
  useEffect(() => {
    if (mode !== 'doubles') return;
    let alive = true;
    const h = setTimeout(() => searchPartners(partnerQ).then((r) => alive && setPartners(r)), 200);
    return () => {
      alive = false;
      clearTimeout(h);
    };
  }, [partnerQ, mode]);

  const sport = t ? catalogById(t.sport) : undefined;
  const myLevel = useMemo(() => user?.skills?.find((s) => s.sport === t?.sport)?.level, [user, t]);
  const initials = (user?.name ?? 'You')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  const phone = user?.phone ? `+91 ${user.phone.slice(0, 5)} ${user.phone.slice(5)}` : '+91 •••••';

  if (t === undefined && loadFailed)
    return (
      <LoadError
        text={tr('join.tournamentError')}
        onRetry={() => {
          setLoadFailed(false);
          setLoadTry((n) => n + 1);
        }}
      />
    );
  if (t === null) return <LoadError text={tr('join.notAvailable')} />;
  if (!t)
    return (
      <View style={[styles.loading, { paddingTop: insets.top }]}>
        <ActivityIndicator color={jt.blue} />
      </View>
    );

  const isTeam = mode === 'team';
  const solo = mode === 'solo' || mode === 'singles';
  const pickedTeam = teamId === NEW ? null : teams?.find((x) => x.id === teamId);
  const teamOk = isTeam && ((teamId === NEW && teamNameOk(newName)) || !!pickedTeam);
  const valid = !!mode && !!quote && agree && (solo || teamOk || (mode === 'doubles' && !!partner));
  const working = busy || resumer.busyId !== null;
  const lastDay = dayLabel(t.startDate);

  const ensureNewTeam = async () => {
    if (newTeam && newTeam.name === newName.trim()) return newTeam;
    const created = await createTeam({ name: newName.trim(), sport: t.sport, area });
    setNewTeam(created);
    return created;
  };
  const inviteText = (link: string) => `Join my team "${newName.trim()}" for ${t.name} on Mera Maidaan: ${link}`;
  const whatsapp = async () => {
    if (!teamNameOk(newName)) return toast.show(newName.trim() ? tr('join.teamNameShort') : 'Add a team name first');
    try {
      const tm = await ensureNewTeam();
      Linking.openURL(`whatsapp://send?text=${encodeURIComponent(inviteText(tm.inviteLink))}`).catch(() =>
        Linking.openURL(`https://wa.me/?text=${encodeURIComponent(inviteText(tm.inviteLink))}`),
      );
    } catch (e) {
      toast.show(joinErrorMessage(e));
    }
  };
  const copyLink = async () => {
    if (!teamNameOk(newName)) return toast.show(newName.trim() ? tr('join.teamNameShort') : 'Add a team name first');
    try {
      const tm = await ensureNewTeam();
      await Clipboard.setStringAsync(tm.inviteLink);
      toast.show('Invite link copied');
    } catch (e) {
      toast.show(joinErrorMessage(e));
    }
  };

  /** Finish paying for an existing hold, then show the ticket. */
  const resumeHold = async (hold: PendingHold) => {
    toast.show(tr('join.resumingHold'));
    const reg = await resumer.resume({ ...hold, tournament: t });
    if (!reg) return;
    held.current = null;
    scheduleReminders(t).catch(() => {});
    router.replace({ pathname: '/registered/[id]', params: { id: reg.registrationId } });
  };

  /** 409 "already registered": an unpaid hold is resumed; a firm entry opens its ticket with the server's message. */
  const onAlreadyEntered = async (e: unknown) => {
    const list = await myUpcoming(j.centre).catch(() => j.upcoming);
    const hold = pendingHoldFor(list, t.id);
    if (hold) return resumeHold(hold);
    const existing = existingEntryFor(list, t.id);
    toast.show(joinErrorMessage(e));
    j.bump();
    if (existing) router.replace({ pathname: '/registered/[id]', params: { id: existing.registrationId, ticket: '1' } });
  };

  const pay = async () => {
    if (!valid || working || !mode) return;
    // A hold from an earlier attempt (this screen's, or one listed in My Tournaments): pay for it, don't register again.
    const hold = held.current ?? pendingHoldFor(j.upcoming, t.id);
    if (hold) return resumeHold(hold);
    setBusy(true);
    try {
      let tid = pickedTeam?.id;
      if (isTeam && teamId === NEW) tid = (await ensureNewTeam()).id;
      const res = await runCheckout(
        { tournamentId: t.id, mode: quoteMode(t.entryMode, mode), teamId: tid, partnerId: partner?.id },
        {
          register: async (input) => {
            const r = await registerTournament(input);
            if (r.paymentOrder) held.current = { registrationId: r.registrationId, paymentOrder: r.paymentOrder };
            return r;
          },
          // The backend's test gateway gets an in-app sheet; anything else goes to the provider checkout.
          pay: (order: PaymentOrder) => (order.provider === 'test' ? testCheckout.open(order) : startPayment(order)),
          confirm: confirmPayment,
          release: async (rid) => {
            held.current = null;
            await releaseRegistration(rid);
          },
        },
      );
      if (res.kind === 'confirmed') held.current = null;
      if (res.kind === 'cancelled') return; // stay, no error
      if (res.kind === 'failed') {
        toast.show("Payment failed. You weren't charged.");
        return;
      }
      if (res.kind === 'slot-taken') {
        toast.show('Sorry, this filled up');
        j.bump();
        if (router.canGoBack()) router.back();
        else router.replace({ pathname: '/tournament/[id]', params: { id: t.id } });
        return;
      }
      if (res.kind === 'waitlisted') {
        j.bump();
        router.replace({ pathname: '/registered/[id]', params: { id: res.registrationId } });
        return;
      }
      const reg = res.registration;
      // Optimistic: badge, list card, detail bar and slots update straight away; the refetch confirms.
      j.addUpcoming({ ...reg, tournament: { ...t, slotsFilled: Math.min(t.slotsTotal, t.slotsFilled + 1) }, partnerInvite: false });
      j.bump();
      scheduleReminders(t).catch(() => {});
      router.replace({ pathname: '/registered/[id]', params: { id: reg.registrationId } });
    } catch (e) {
      if (isAlreadyEntered(e)) {
        await onAlreadyEntered(e);
        return;
      }
      if (isApiError(e, 'HOLD_EXPIRED') || e instanceof RegistrationNotConfirmedError) held.current = null;
      toast.show(joinErrorMessage(e)); // the server's own words: closed, partner already entered, payment failed…
      j.bump(); // an unfinished hold now shows in My Tournaments as "Payment pending — Pay now"
    } finally {
      setBusy(false);
    }
  };

  const modeOptions =
    t.entryMode === 'both'
      ? [
          { id: 'singles' as Mode, icon: 'account-outline' as MCI, title: 'Singles', sub: 'Just you' },
          { id: 'doubles' as Mode, icon: 'account-multiple-outline' as MCI, title: 'Doubles', sub: 'You + a partner' },
        ]
      : [
          { id: 'solo' as Mode, icon: 'account-outline' as MCI, title: 'Solo', sub: t.entryMode === 'team' ? 'Not for this event' : 'Just you', disabled: t.entryMode === 'team' },
          {
            id: 'team' as Mode,
            icon: 'account-group-outline' as MCI,
            title: 'Team',
            sub: t.entryMode === 'solo' ? 'Not for this event' : `${t.squadMin}–${t.squadMax} players`,
            disabled: t.entryMode === 'solo',
          },
        ];

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 10, paddingBottom: 140 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.head}>
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={styles.back}>
              <Ionicons name="chevron-back" size={22} color={jt.ink} />
            </Pressable>
            <T size={22} w={900} color={jt.deep} accessibilityRole="header">
              Register
            </T>
          </View>

          <View style={styles.mini}>
            <View style={styles.miniIcon}>{sport && <CatalogGlyph icon={sport.icon} size={24} color={jt.deep} />}</View>
            <View style={styles.flex}>
              <T size={14.5} w={900} color={jt.white} numberOfLines={1}>
                {t.name}
              </T>
              <T size={12} color={jt.white70} numberOfLines={1}>
                {dateSpan(t)} · {t.venue.name}
              </T>
            </View>
          </View>

          <Label>HOW ARE YOU PLAYING?</Label>
          <View style={styles.modes} accessibilityRole="radiogroup">
            {modeOptions.map((o) => (
              <ModeCard
                key={o.id}
                icon={o.icon}
                title={o.title}
                sub={o.sub}
                on={mode === o.id}
                disabled={'disabled' in o ? o.disabled : false}
                onPress={() => {
                  select();
                  setMode(o.id);
                }}
              />
            ))}
          </View>

          {solo && (
            <>
              <Label>PLAYER</Label>
              <View style={styles.card}>
                <View style={styles.player}>
                  <View style={styles.pAvatar}>
                    <T size={16} w={900} color={jt.deep}>
                      {initials}
                    </T>
                  </View>
                  <View style={styles.flex}>
                    <T size={15.5} w={900} color={jt.ink} numberOfLines={1}>
                      {user?.name ?? 'You'}
                    </T>
                    <T size={12.5} color={jt.mute} numberOfLines={1}>
                      {phone} · Passport verified
                    </T>
                  </View>
                </View>
                {myLevel ? (
                  <View style={styles.levelPill} accessibilityLabel={`${sport?.name} level: ${skillLevel(myLevel).label}`}>
                    <LevelBars filled={skillLevel(myLevel).bars} color={jt.ink} scale={0.8} />
                    <T size={12.5} w={800} color={jt.ink}>
                      {sport?.name} · {skillLevel(myLevel).label}
                    </T>
                  </View>
                ) : (
                  <Pressable onPress={() => setSheet('level')} accessibilityRole="button" hitSlop={8} style={styles.addLevel}>
                    <Ionicons name="add-circle-outline" size={18} color={jt.blue} />
                    <T size={13.5} w={800} color={jt.blue}>
                      Add your {sport?.name.toLowerCase()} level
                    </T>
                  </Pressable>
                )}
              </View>
            </>
          )}

          {isTeam && (
            <>
              <Label>CHOOSE YOUR TEAM</Label>
              <View style={styles.teams} accessibilityRole="radiogroup">
                {teams === null &&
                  (teamsFailed ? (
                    <Notice
                      tone="error"
                      text={tr('join.teamsError')}
                      action={tr('common.retry')}
                      onAction={() => {
                        setTeamsFailed(false);
                        setTeamsTry((n) => n + 1);
                      }}
                      style={styles.inlineNotice}
                    />
                  ) : (
                    <ActivityIndicator color={jt.blue} />
                  ))}
                {teams?.map((tm) => {
                  const on = teamId === tm.id;
                  const short = t.squadMin - tm.players;
                  return (
                    <Pressable
                      key={tm.id}
                      onPress={() => {
                        select();
                        setTeamId(tm.id);
                      }}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      style={[styles.teamCard, on && styles.teamOn]}
                    >
                      <View style={[styles.teamSq, { backgroundColor: tm.color }]}>
                        <T size={14} w={900} color={jt.white}>
                          {tm.initials}
                        </T>
                      </View>
                      <View style={styles.flex}>
                        <T size={15} w={900} color={jt.ink} numberOfLines={1}>
                          {tm.name}
                        </T>
                        <T size={12.5} color={jt.mute}>
                          {tm.players} players{short > 0 ? '' : ' · Ready'}
                        </T>
                        {short > 0 && (
                          <T size={12} w={700} color={jt.danger} style={styles.mt2}>
                            Needs {short} more player{short > 1 ? 's' : ''} — invite after paying
                          </T>
                        )}
                      </View>
                      <Radio on={on} />
                    </Pressable>
                  );
                })}
                {teamId === NEW ? (
                  <View style={styles.newTeam}>
                    <T size={11} w={800} em={0.16} color={jt.mute}>
                      TEAM NAME
                    </T>
                    <TextInput
                      value={newName}
                      onChangeText={setNewName}
                      placeholder="e.g. Kakkanad Warriors"
                      placeholderTextColor={jt.dash}
                      autoFocus
                      maxLength={32}
                      accessibilityLabel="Team name"
                      style={styles.nameInput}
                    />
                    <View style={styles.inviteRow}>
                      <Pressable onPress={whatsapp} accessibilityRole="button" accessibilityLabel="Invite on WhatsApp" style={styles.inviteBtn}>
                        <MaterialCommunityIcons name="whatsapp" size={18} color={jt.blue} />
                        <T size={13.5} w={800} color={jt.blue}>
                          WhatsApp
                        </T>
                      </Pressable>
                      <Pressable onPress={copyLink} accessibilityRole="button" accessibilityLabel="Copy invite link" style={styles.inviteBtn}>
                        <MaterialCommunityIcons name="link-variant" size={18} color={jt.blue} />
                        <T size={13.5} w={800} color={jt.blue}>
                          Copy link
                        </T>
                      </Pressable>
                    </View>
                    <T size={12} color={jt.mute} lh={17}>
                      Add at least {t.squadMin} players before {lastDay}. You&apos;ll be the captain.
                    </T>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => {
                      select();
                      setTeamId(NEW);
                    }}
                    accessibilityRole="button"
                    style={styles.createBtn}
                  >
                    <T size={14.5} w={800} color={jt.blue}>
                      + Create a new team
                    </T>
                  </Pressable>
                )}
              </View>
            </>
          )}

          {mode === 'doubles' && (
            <>
              <Label>YOUR PARTNER</Label>
              <View style={styles.card}>
                <View style={styles.pSearch}>
                  <Ionicons name="search" size={18} color={jt.mute} />
                  <TextInput
                    value={partnerQ}
                    onChangeText={setPartnerQ}
                    placeholder="Search by name or mobile"
                    placeholderTextColor={jt.mute}
                    accessibilityLabel="Search partner"
                    style={styles.pInput}
                  />
                </View>
                <View accessibilityRole="radiogroup">
                  {partners.map((p) => {
                    const on = partner?.id === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          select();
                          setPartner(p);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        style={styles.partner}
                      >
                        <View style={styles.pSmall}>
                          <T size={12} w={900} color={jt.deep}>
                            {p.initials}
                          </T>
                        </View>
                        <View style={styles.flex}>
                          <T size={14.5} w={800} color={jt.ink}>
                            {p.name}
                          </T>
                          <T size={12} color={jt.mute}>
                            {p.detail}
                          </T>
                        </View>
                        <Radio on={on} />
                      </Pressable>
                    );
                  })}
                  {partners.length === 0 && (
                    <T size={13} color={jt.mute} style={styles.mt8}>
                      No players found.
                    </T>
                  )}
                </View>
                {partner && (
                  <T size={12.5} w={700} color={jt.blue}>
                    {partner.name.split(' ')[0]} gets an invite to confirm. Your spot is held for 24 hrs.
                  </T>
                )}
              </View>
            </>
          )}

          <Label>PAYMENT SUMMARY</Label>
          {quoteFailed ? (
            <Notice
              tone="error"
              text={tr('join.quoteError')}
              action={tr('common.retry')}
              onAction={() => setQuoteTry((n) => n + 1)}
              style={styles.inlineNotice}
            />
          ) : !quote ? (
            <View style={styles.card}>
              <ActivityIndicator color={jt.blue} />
            </View>
          ) : (
            <View style={styles.card}>
              {quote.lines.map((l) => (
                <View key={l.label} style={styles.line}>
                  <T size={14} color={jt.mute}>
                    {l.label}
                  </T>
                  <T size={14} w={700} color={jt.ink}>
                    {inr(l.amount)}
                  </T>
                </View>
              ))}
              <View style={styles.divider} />
              <View style={styles.line}>
                <T size={16} w={900} color={jt.ink}>
                  Total
                </T>
                <T size={20} w={900} color={jt.ink}>
                  {inr(quote.total)}
                </T>
              </View>
            </View>
          )}

          <View style={styles.agree}>
            <Pressable
              onPress={() => setAgree((a) => !a)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agree }}
              accessibilityLabel="I agree to the tournament rules and the refund policy"
              hitSlop={11}
              style={[styles.box, agree && styles.boxOn]}
            >
              {agree && <Ionicons name="checkmark" size={15} color={jt.lime} />}
            </Pressable>
            <T size={13} color={jt.ink} lh={19} style={styles.flex}>
              I agree to the{' '}
              <T size={13} w={800} color={jt.blue} onPress={() => setSheet('rules')} accessibilityRole="link">
                tournament rules
              </T>{' '}
              and the{' '}
              <T size={13} w={800} color={jt.blue} onPress={() => setSheet('refund')} accessibilityRole="link">
                refund policy
              </T>{' '}
              (full refund up to 48 hrs before start)
            </T>
          </View>
        </ScrollView>

        <View style={[styles.sticky, { paddingBottom: insets.bottom + 16 }]}>
          <Svg style={styles.fade} width="100%" height={36} pointerEvents="none">
            <Defs>
              <LinearGradient id="cfade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={jt.cool} stopOpacity={0} />
                <Stop offset="1" stopColor={jt.cool} stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={36} fill="url(#cfade)" />
          </Svg>
          <View>
            <T size={10.5} w={800} em={0.14} color={jt.mute}>
              TOTAL
            </T>
            <T size={22} w={900} color={jt.ink}>
              {quote ? inr(quote.total) : '—'}
            </T>
          </View>
          <PressScale
            scale={0.97}
            onPress={pay}
            disabled={!valid || working}
            accessibilityRole="button"
            accessibilityLabel={working ? 'Processing' : valid && quote ? `Pay ${inr(quote.total)}` : 'Pay and register'}
            accessibilityState={{ busy: working }}
            wrapStyle={styles.flex}
            style={styles.cta}
          >
            {working && <ActivityIndicator color={jt.lime} size="small" />}
            <T size={15} w={900} color={jt.lime} em={0.06} numberOfLines={1}>
              {working ? 'PROCESSING…' : valid && quote ? `PAY ${inr(quote.total)}` : 'PAY & REGISTER'}
            </T>
          </PressScale>
        </View>
      </KeyboardAvoidingView>

      <BottomSheet visible={sheet === 'rules'} onClose={() => setSheet(null)} title="Tournament rules">
        <View style={styles.sheetBody}>
          {t.rules.map((r) => (
            <T key={r} size={14} color={jt.ink} lh={20}>
              • {r}
            </T>
          ))}
        </View>
      </BottomSheet>
      <BottomSheet visible={sheet === 'refund'} onClose={() => setSheet(null)} title="Refund policy">
        <View style={styles.sheetBody}>
          <T size={14} color={jt.ink} lh={20}>
            • Full refund if you cancel up to 48 hours before the start.
          </T>
          <T size={14} color={jt.ink} lh={20}>
            • Within 48 hours: no refund, but you can transfer your spot to another player or team.
          </T>
          <T size={14} color={jt.ink} lh={20}>
            • If the organiser cancels, you get a full refund automatically.
          </T>
        </View>
      </BottomSheet>
      {testCheckout.sheet}
      {resumer.sheet}
      <SkillSheet
        sport={sheet === 'level' && sport ? sport : null}
        onConfirm={(level: SkillLevel) => {
          const label = `${sport?.name} · ${skillLevel(level).label}`;
          if (user) {
            updateSkills([...(user.skills ?? []).filter((s) => s.sport !== t.sport), { sport: t.sport, level }])
              .then(() => toast.show(label))
              .catch(() => toast.show("Couldn't save your level. Try again."));
          } else toast.show(label);
          setSheet(null);
        }}
        onRemove={() => setSheet(null)}
        onClose={() => setSheet(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: jt.cool },
  loading: { flex: 1, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  mt2: { marginTop: 2 },
  mt8: { marginTop: 8 },
  mt10: { marginTop: 10 },
  dis40: { opacity: 0.4 },
  scroll: { paddingHorizontal: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center' },
  mini: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.blue, borderRadius: 18, padding: 12, marginTop: 18 },
  miniIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 24, marginBottom: 10 },
  modes: { flexDirection: 'row', gap: 10 },
  mode: { flex: 1, backgroundColor: jt.white, borderWidth: 2, borderColor: jt.line, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 14 },
  modeOn: { backgroundColor: jt.lime, borderColor: jt.lime },
  modeIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: jt.cool, alignItems: 'center', justifyContent: 'center' },
  modeIconOn: { backgroundColor: jt.deep },
  tick: { position: 'absolute', top: 10, right: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: jt.deep, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: jt.white, borderRadius: 20, padding: 16, gap: 12 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: jt.lime, alignItems: 'center', justifyContent: 'center' },
  levelPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, height: 32, borderRadius: 16, backgroundColor: jt.lime, paddingHorizontal: 12 },
  addLevel: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  teams: { gap: 10 },
  teamCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: jt.white, borderWidth: 2, borderColor: jt.line, borderRadius: 20, padding: 14 },
  teamOn: { borderColor: jt.blue },
  teamSq: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: jt.dash, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: jt.blue, backgroundColor: jt.blue },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: jt.white },
  createBtn: { height: 56, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: jt.dashBlue, alignItems: 'center', justifyContent: 'center' },
  newTeam: { backgroundColor: jt.white, borderWidth: 2, borderColor: jt.blue, borderRadius: 20, padding: 16, gap: 10 },
  nameInput: { fontFamily: fontFamily.bodyHeavy, fontSize: 18, color: jt.ink, borderBottomWidth: 2, borderBottomColor: jt.line, paddingVertical: 6, outlineWidth: 0 },
  inviteRow: { flexDirection: 'row', gap: 10 },
  inviteBtn: { flex: 1, height: 44, borderRadius: 22, backgroundColor: jt.cool, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, borderRadius: 23, backgroundColor: jt.cool, paddingHorizontal: 14 },
  pInput: { flex: 1, minWidth: 0, fontFamily: fontFamily.bodySemiBold, fontSize: 14.5, color: jt.ink, outlineWidth: 0 },
  partner: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  pSmall: { width: 36, height: 36, borderRadius: 18, backgroundColor: jt.paleLime, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  divider: { height: 1, backgroundColor: jt.line },
  agree: { flexDirection: 'row', gap: 12, marginTop: 20, alignItems: 'flex-start' },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: jt.dash, backgroundColor: jt.white, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: jt.blue, borderColor: jt.blue },
  sticky: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: jt.cool,
  },
  fade: { position: 'absolute', left: 0, right: 0, top: -36 },
  cta: { height: 60, borderRadius: 30, backgroundColor: jt.deep, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  sheetBody: { gap: 10, paddingBottom: 8 },
  inlineNotice: { marginHorizontal: 0 },
});
