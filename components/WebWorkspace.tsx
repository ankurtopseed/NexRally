import { Linking, View } from 'react-native';
import { ActionButton } from './ActionButton';
import { StateMessage } from './StateMessage';

// Expo's browser build uses the existing website in a browser tab; native
// Android/iOS use the isolated in-app workspace component.
export function WebWorkspace({ url }: { url: string }) {
  return <View style={{ gap: 16, padding: 20 }}>
    <StateMessage title="Open TTCL workspace" detail="Continue in the full web workspace using your TTCL account." />
    <ActionButton title="Open workspace" onPress={() => { void Linking.openURL(url); }} />
  </View>;
}
