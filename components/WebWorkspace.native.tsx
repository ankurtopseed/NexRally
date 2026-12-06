import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { isTrustedWebUrl, WEB_ORIGIN } from '@/lib/workspaces';
import { useTheme } from '@/lib/theme';
import { ActionButton } from './ActionButton';

export function WebWorkspace({ url }: { url: string }) {
  const { colors } = useTheme();
  const [attempt, setAttempt] = useState(0);
  return <View style={{ flex: 1, backgroundColor: colors.background }}>
    <WebView key={attempt} source={{ uri: url }} style={{ flex: 1, backgroundColor: colors.background }}
      originWhitelist={WEB_ORIGIN === 'https://www.ttcl.co.in' || WEB_ORIGIN === 'https://ttcl.co.in' ? ['https://www.ttcl.co.in','https://ttcl.co.in'] : [WEB_ORIGIN ?? 'https://www.ttcl.co.in']}
      incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} mixedContentMode="never"
      allowFileAccess={false} javaScriptCanOpenWindowsAutomatically={false}
      startInLoadingState renderLoading={() => <ActivityIndicator style={{ position: 'absolute', top: 24, alignSelf: 'center' }} color={colors.accent} />}
      onShouldStartLoadWithRequest={request => {
        if (isTrustedWebUrl(request.url)) return true;
        if (/^https:\/\//i.test(request.url)) Alert.alert('Open external link?', request.url, [
          { text: 'Cancel', style: 'cancel' }, { text: 'Open', onPress: () => { void Linking.openURL(request.url).catch(() => Alert.alert('Link unavailable')); } },
        ]);
        return false;
      }}
      renderError={() => <View style={{ padding: 16, gap: 12 }}><ActionButton title="Retry workspace" onPress={() => setAttempt(v => v + 1)} /></View>}
    />
  </View>;
}
