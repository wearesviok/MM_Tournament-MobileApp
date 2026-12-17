import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import { Pressable, StyleSheet, View } from 'react-native';
import { fill } from '@/account/format';
import type { TournamentEntry } from '@/account/lists';
import { useT } from '@/i18n';
import { useToast } from '@/state/toast';
import { ac } from '@/theme';
import { AT } from './AccountText';
import { Card, Divider, SectionHead } from './kit';

/** Certificates (PDF): the same list on My Tournaments and Achievements & Awards. */
export function Certificates({ entries }: { entries: TournamentEntry[] }) {
  const { dict } = useT();
  const T = dict.account.tournaments;
  const toast = useToast();
  return (
    <>
      <SectionHead title={T.certificates} />
      <Card>
        {entries.length === 0 ? (
          <AT size={14} color={ac.text2} style={st.pad}>
            {T.noCertificates}
          </AT>
        ) : (
          entries.map((e, i) => {
            const kind = T.kinds[e.certificate!.kind];
            return (
              <View key={e.id}>
                <Pressable
                  onPress={() => Linking.openURL(e.certificate!.url).catch(() => toast.show(dict.account.pageError))}
                  accessibilityRole="link"
                  accessibilityLabel={fill(T.download, { name: `${e.name}, ${kind}` })}
                  style={st.cert}
                >
                  <View style={st.certIcon}>
                    <Ionicons name="document-text-outline" size={20} color={ac.lime} />
                  </View>
                  <View style={st.flex}>
                    <AT size={15} w={700} numberOfLines={2}>
                      {e.name}
                    </AT>
                    <AT size={13} color={ac.text2}>
                      {fill(T.pdf, { kind })}
                    </AT>
                  </View>
                  <Ionicons name="download-outline" size={20} color={ac.navy} />
                </Pressable>
                {i < entries.length - 1 ? <Divider /> : null}
              </View>
            );
          })
        )}
      </Card>
    </>
  );
}

const st = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pad: { paddingVertical: 16 },
  cert: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  certIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: ac.navy, alignItems: 'center', justifyContent: 'center' },
});
