import { Redirect, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton } from '@/components/ActionButton';
import { StateMessage } from '@/components/StateMessage';
import { WebWorkspace } from '@/components/WebWorkspace';
import { useAuth } from '@/lib/auth';
import { goBackOrReplace } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';
import { WEB_ORIGIN, workspacePath } from '@/lib/workspaces';

export default function WorkspaceScreen() {
  const { module, organisation } = useLocalSearchParams<{ module: string; organisation?: string }>();
  const { status, player } = useAuth();
  const { colors } = useTheme();
  if (status === 'loading') return null;
  const path = workspacePath(typeof module === 'string' ? module : '', status === 'signedIn' ? player : null, organisation);
  if (!path) return <Redirect href="/(tabs)/profile" />;
  if(typeof module==='string'&&module.startsWith('admin:'))return <Redirect href={{pathname:'/(tabs)/dashboard',params:{module:module.slice(6)}}}/>;
  if(module==='officials')return <Redirect href="/(tabs)/match-desk"/>;
  return <SafeAreaView edges={['top','left','right','bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={{ paddingHorizontal: 14, paddingVertical: 8, gap: 6, borderBottomWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', flex: 1 }}>TTCL workspace</Text>
        <ActionButton title="Close" variant="secondary" onPress={() => goBackOrReplace('/(tabs)/profile')} />
      </View>
      <Text style={{ color: colors.textMuted, fontSize: 12 }}>Web workspace uses its own TTCL sign-in. Sign in with the same account to continue.</Text>
    </View>
    {WEB_ORIGIN ? <WebWorkspace url={`${WEB_ORIGIN}${path}`} /> : <StateMessage title="Workspace not configured" detail="Set EXPO_PUBLIC_WEB_BASE_URL to the matching HTTPS UAT website before opening web workflows." />}
  </SafeAreaView>;
}
