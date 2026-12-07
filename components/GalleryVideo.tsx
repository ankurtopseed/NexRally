import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import { StyleSheet, Text, View } from "react-native";
import { isDrivePreview } from "@/lib/gallery";
import { DriveMedia } from "./DriveMedia";

export function GalleryVideo({url,title}:{url:string;title:string}) {
  return isDrivePreview(url) ? <DriveMedia url={url} title={title}/> : <DirectVideo key={url} url={url}/>;
}

function DirectVideo({url}:{url:string}) {
  const player=useVideoPlayer(url);
  const {status}=useEvent(player,'statusChange',{status:player.status});
  return <View style={{flex:1,width:'100%',justifyContent:'center'}}>
    {status==='error' ? <Text style={styles.error}>This video could not be played. Check your connection and reopen it.</Text> : <VideoView player={player} style={StyleSheet.absoluteFill} nativeControls contentFit="contain" fullscreenOptions={{enable:true}}/>}
  </View>;
}
const styles=StyleSheet.create({error:{color:'#FFFFFF',textAlign:'center',padding:24}});
