import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppDock, useTabBarSpace } from '@/components/ui/TabBar';
import { useT } from '@/i18n';
import { OrganiserAccounts } from '@/screens/organise/OrganiserAccounts';
import { SubHeader } from '@/screens/squad/kit';
import { ac } from '@/theme';

/** My Account › Organiser accounts (also where the old `/profile?section=organisers` link lands). */
export function OrganisersScreen() {
  const { t } = useT();
  const dockSpace = useTabBarSpace();
  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <SubHeader title={t('account.rows.organisers')} onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />
      <ScrollView contentContainerStyle={[st.body, { paddingBottom: dockSpace }]}>
        <OrganiserAccounts />
      </ScrollView>
      <AppDock />
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: ac.white },
  body: { paddingHorizontal: 14, paddingTop: 8 },
});
