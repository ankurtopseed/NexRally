import { WebView } from "react-native-webview";
import { isDrivePreview } from "@/lib/gallery";

export function DriveMedia({ url }: { url: string; title: string }) {
  return <WebView source={{uri:url}} style={{flex:1,backgroundColor:'#060D17'}} allowsFullscreenVideo
    originWhitelist={['*']}
    incognito sharedCookiesEnabled={false} allowFileAccess={false} mixedContentMode="never" javaScriptCanOpenWindowsAutomatically={false}
    onShouldStartLoadWithRequest={request => {
      if (isDrivePreview(request.url)) return true;
      if (request.isTopFrame) return false;
      try {const parsed=new URL(request.url);return parsed.protocol==='https:' && (parsed.hostname.endsWith('.googlevideo.com') || parsed.hostname.endsWith('.googleusercontent.com'));} catch{return false;}
    }} />;
}
