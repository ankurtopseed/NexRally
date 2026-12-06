import { Image } from "expo-image";
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { router } from "expo-router";
import { useState } from "react";
import { ActionButton } from "@/components/ActionButton";
import { useReducedMotion } from "react-native-reanimated";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useGallery } from "@/lib/queries";
import { ThemeColors, useThemedStyles } from "@/lib/theme";

const gap = 10;

export default function GalleryScreen() {
  const styles = useThemedStyles(createStyles);
  const reduceMotion = useReducedMotion();
  const query = useGallery();
  const { width } = useWindowDimensions();
  const padding = width < 380 ? 28 : width < 768 ? 40 : 64;
  const columns = width >= 960 ? 3 : 2;
  const tileWidth = Math.floor((Math.min(width,1240) - padding - gap * (columns - 1)) / columns);
  const [index, setIndex] = useState<number | null>(null);
  const items = query.data ?? [];
  const current = index !== null ? items[index] : null;
  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <PageHeading title="Gallery" subtitle="Moments from the league, on and off the table." />
      <ActionButton title="FULL GALLERY & VIDEOS" variant="secondary" onPress={() => router.push({pathname:'/workspace',params:{module:'gallery'}})} />
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading league moments…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Gallery unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          query.data?.length ? (
            <View style={styles.grid}>
              {query.data.map((item, index) => (
                <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Open ${item.title ?? 'gallery photo'}`} onPress={() => setIndex(index)} style={[styles.tile, {width:tileWidth}, index % 3 === 0 && styles.tall]}>
                  <Image source={{ uri: item.image_url }} contentFit="cover" style={styles.image} transition={reduceMotion ? 0 : 180} />
                  {item.title || item.caption ? (
                    <View style={styles.caption}><Text numberOfLines={2} style={styles.captionText}>{item.title || item.caption}</Text></View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : <Panel><StateMessage title="No gallery moments yet" detail="League photos will appear here when they're shared." /></Panel>}
      <Modal visible={!!current} onRequestClose={() => setIndex(null)} animationType="fade">
        <View style={styles.viewer}>
          <ActionButton title="CLOSE" variant="secondary" onPress={() => setIndex(null)} />
          {!!current && <Image source={{uri:current.image_url}} contentFit="contain" style={{flex:1,width:'100%'}} accessibilityLabel={current.title ?? 'Gallery photo'} />}
          <Text style={styles.viewerCaption}>{(index ?? 0)+1} / {items.length} · {current?.title}</Text>
          <View style={{flexDirection:'row', gap:10,justifyContent:'space-between'}}><ActionButton title="PREVIOUS" disabled={index===null || index===0} onPress={() => setIndex(i => i===null ? null : i-1)} variant="secondary"/><ActionButton title="NEXT" disabled={index===null || index>=items.length-1} onPress={() => setIndex(i => i===null ? null : i+1)} variant="secondary"/></View>
        </View>
      </Modal>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap },
  tile: { height: 165, borderRadius: 17, overflow: "hidden", backgroundColor: colors.surface },
  tall: { height: 210 },
  image: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, width: "100%", height: "100%" },
  caption: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 10, paddingVertical: 9, backgroundColor: "#060D17CC" },
  captionText: { color: '#FFFFFF', fontSize: 12, fontWeight: "700" },
  viewer:{flex:1,backgroundColor:'#060D17',padding:18,paddingTop:50,paddingBottom:28,gap:12},
  viewerCaption:{color:'#FFFFFF',textAlign:'center'},
  muted: { color: colors.textMuted, fontSize: 12 },
});
