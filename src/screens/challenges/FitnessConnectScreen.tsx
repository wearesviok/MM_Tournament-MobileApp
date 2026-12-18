import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { ACTIVITIES, ACTIVITY_IDS, type Activity } from '@/fitness/model';
import { T } from '@/screens/onboarding/kit';
import { connectHealth, disconnectHealth, healthName, healthStatus, openHealthSettings } from '@/services/fitnessChallenges';
import type { HealthStatus } from '@/services/health/types';
import { ch } from '@/theme';
import { syncedAt } from './fitnessParts';
import { useFitnessData } from './FitnessScreen';
import { Btn, goBack, IconDot, Page, Pill, Row, Rows, Section, useRun } from './ui';

const WHY: Record<Activity, string> = { steps: 'For step goals', walk: 'For walking goals', run: 'For running goals', calories: 'For calorie goals', workout: 'For workout time goals' };
const STATUS: Record<HealthStatus, string> = {
  ready: '',
  needs_build: `${healthName} needs the installed Mera Maidaan app. It does not work in this preview.`,
  missing: 'Health Connect is not installed or needs an update.',
  unsupported: 'Health data can only be read on a phone.',
};

/** /challenge/fitness/connect: what may be read, chosen one by one, before the phone's own permission sheet. */
export function FitnessConnectScreen() {
  const { activity } = useLocalSearchParams<{ activity?: string }>();
  const { s } = useFitnessData();
  const { busy, run } = useRun();
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [pick, setPick] = useState<Activity[]>(() => [ACTIVITY_IDS.find((a) => a === activity) ?? 'steps']);
  useEffect(() => {
    let alive = true;
    healthStatus().then((x) => alive && setStatus(x));
    return () => {
      alive = false;
    };
  }, []);
  const on = s.connected.length > 0;
  const fresh = pick.filter((a) => !s.connected.includes(a));
  return (
    <Page
      title="Connect fitness data"
      sub="Choose what Mera Maidaan can read"
      onBack={() => goBack('/challenge/fitness')}
      footer={status === 'missing' ? <Btn flex label="Get Health Connect" onPress={openHealthSettings} /> : <Btn flex label={`Continue to ${healthName}`} disabled={status !== 'ready' || !fresh.length} busy={busy === 'connect'} onPress={() => run('connect', () => connectHealth(fresh), () => goBack('/challenge/fitness'), 'Connected. Your activity is synced.')} />}
    >
      <Rows>
        <Row left={<IconDot icon="heart-outline" />} title={healthName} sub={status && status !== 'ready' ? STATUS[status] : on && s.lastSync ? `Last synced ${syncedAt(s.lastSync)}` : 'Read only'} right={<Pill label={on ? 'Connected' : 'Not connected'} tone={on ? 'ok' : 'plain'} />} />
      </Rows>
      <Section title="Read only these">
        <Rows>
          {ACTIVITY_IDS.map((a) => {
            const has = s.connected.includes(a);
            return (
              <Row
                key={a}
                title={ACTIVITIES[a].label}
                sub={has ? 'Connected' : WHY[a]}
                right={<Switch value={has || pick.includes(a)} disabled={has} onValueChange={(v) => setPick((p) => (v ? [...p, a] : p.filter((x) => x !== a)))} accessibilityLabel={ACTIVITIES[a].label} trackColor={{ true: ch.navy, false: ch.dash }} thumbColor={has || pick.includes(a) ? ch.neon : ch.white} ios_backgroundColor={ch.dash} />}
              />
            );
          })}
        </Rows>
      </Section>
      <Section title="Good to know">
        <View style={st.list}>
          {[`We never write to ${healthName}.`, 'Other people see your challenge totals, not your health records.', `Synced activity is marked Verified. Activity you type in, here or in ${healthName}, does not count for rankings.`].map((x) => (
            <T key={x} size={15} w={500} color={ch.text}>
              {x}
            </T>
          ))}
        </View>
      </Section>
      {on && (
        <View style={st.list}>
          <Btn kind="grey" label={`Open ${healthName}`} onPress={openHealthSettings} />
          <Btn kind="danger" label="Stop syncing" onPress={disconnectHealth} />
        </View>
      )}
    </Page>
  );
}
const st = StyleSheet.create({ list: { gap: 10 } });
