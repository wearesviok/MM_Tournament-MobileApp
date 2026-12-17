import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { T } from '@/screens/onboarding/kit';
import { fk } from '@/screens/organise/flowKit';

/** Common questions: tap one to read the answer. */
export function Faq() {
  const { dict } = useT();
  const F = dict.account.faq;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      <T size={12} w={800} color={fk.label} em={0.1} upper accessibilityRole="header" style={st.title}>
        {F.title}
      </T>
      <View style={st.card}>
        {F.items.map((x, i) => (
          <View key={x.q} style={i > 0 && st.line}>
            <Pressable onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" aria-expanded={open === i} style={st.q}>
              <T size={15} w={700} color={fk.navy} style={st.flex}>
                {x.q}
              </T>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={fk.label} />
            </Pressable>
            {open === i ? (
              <T size={14} w={500} color={fk.meta} lh={20} style={st.a}>
                {x.a}
              </T>
            ) : null}
          </View>
        ))}
      </View>
    </>
  );
}

const st = StyleSheet.create({
  title: { marginTop: 10 },
  card: { backgroundColor: fk.white, borderWidth: 1.5, borderColor: '#E3E8F2', borderRadius: 18, paddingHorizontal: 14 },
  line: { borderTopWidth: 1, borderTopColor: '#E3E8F2' },
  q: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  flex: { flex: 1 },
  a: { paddingBottom: 14 },
});
