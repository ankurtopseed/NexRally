import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Expand, Film, Images, Play, X } from "lucide-react-native";
import { useMemo, useRef, useState, type ComponentRef } from "react";
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { GalleryVideo } from "@/components/GalleryVideo";
import { ZoomableGalleryPhoto } from "@/components/ZoomableGalleryPhoto";
import { useGalleryAlbums } from "@/lib/queries";
import { galleryIndex, gallerySelection, type GalleryFilter } from "@/lib/gallery";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import type { GalleryAlbum, GalleryMedia } from "@/lib/types";

const FILTERS: {value:GalleryFilter;label:string}[]=[{value:'all',label:'All media'},{value:'image',label:'Photos'},{value:'video',label:'Videos'}];

export default function GalleryScreen() {
  const s=useThemedStyles(createStyles);
  const {width}=useWindowDimensions();
  const query=useGalleryAlbums();
  const albums=useMemo(()=>query.data??[],[query.data]);
  const [albumKey,setAlbumKey]=useState<string|null>(null);
  const [filter,setFilter]=useState<GalleryFilter>('all');
  const [selectedKey,setSelectedKey]=useState<string|null>(null);
  const [viewer,setViewer]=useState(false);
  const [visibleCount,setVisibleCount]=useState(12);
  const scrollRef=useRef<ComponentRef<typeof ScrollView>>(null);
  const items=useMemo(()=>gallerySelection(albums,albumKey,filter),[albums,albumKey,filter]);
  const index=Math.max(0,items.findIndex(item=>item.key===selectedKey));
  const current=items[index];
  const selectedAlbum=albums.find(album=>album.key===albumKey);
  const available=Math.min(width,1240)-(width<380?28:width<768?40:64);
  const columns=width>=960?4:width>=640?3:2;
  const tileWidth=Math.floor((available-10*(columns-1))/columns);
  function select(position:number){const item=items[galleryIndex(items.length,position)];if(item)setSelectedKey(item.key);}
  function chooseAlbum(key:string|null){setAlbumKey(key);setSelectedKey(null);setVisibleCount(12);setViewer(false);}
  function chooseFilter(value:GalleryFilter){setFilter(value);setSelectedKey(null);setVisibleCount(12);setViewer(false);}
  function open(item:GalleryMedia){setSelectedKey(item.key);setViewer(true);}
  return <Screen scroll scrollRef={scrollRef} contentStyle={s.content}>
    <AppHeader />
    <View style={s.intro}><Eyebrow>TTCL GALLERY · BEYOND THE SCORE</Eyebrow><Text style={s.heading}>Every rally. <Text style={s.headingAccent}>Every moment.</Text></Text><Text style={s.subtitle}>The people, podiums and passion behind TTCL.</Text></View>
    {query.isLoading ? <Panel><Text style={s.muted}>Loading league moments…</Text></Panel> : query.isError ? <Panel><StateMessage title="Gallery unavailable" detail={query.error.message} onRetry={()=>void query.refetch()}/></Panel> : !albums.length ? <Panel><StateMessage title="No gallery moments yet" detail="Tournament photos and videos will appear here when shared."/></Panel> : <>
      <View style={s.albumBar}><View style={s.sectionHeader}><Text style={s.sectionTitle}>{selectedAlbum?.title??'All tournaments'}</Text><Text style={s.muted}>{albums.length} albums</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={s.albumChips}>
          <Chip label="All tournaments" active={albumKey===null} onPress={()=>chooseAlbum(null)}/>{albums.map(album=><Chip key={album.key} label={album.title} active={albumKey===album.key} onPress={()=>chooseAlbum(album.key)}/>)}
        </ScrollView>
      </View>
      <View style={s.filters} accessibilityRole="tablist">{FILTERS.map(({value,label})=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:filter===value}} onPress={()=>chooseFilter(value)} style={[s.filter,filter===value&&s.filterActive]}><Text style={[s.filterText,filter===value&&s.filterTextActive]}>{label}</Text></Pressable>)}</View>
      {current ? <>
        <CoverFlow items={items} index={index} width={available} onSelect={select} onOpen={()=>setViewer(true)}/>
        <View style={s.flowInfo}><View style={s.flowTitle}><Eyebrow>{current.kind==='video'?'VIDEO HIGHLIGHT':'FEATURED MOMENT'}</Eyebrow><Text numberOfLines={2} style={s.featureTitle}>{current.title}</Text></View><Text style={s.counter}>{String(index+1).padStart(2,'0')} / {String(items.length).padStart(2,'0')}</Text></View>
        <View style={s.flowActions}><NavArrow label="Previous media" direction="previous" disabled={index===0} onPress={()=>select(index-1)}/><Pressable accessibilityRole="button" onPress={()=>setViewer(true)} style={s.openViewer}>{current.kind==='video'?<Play size={18} color="#FFFFFF"/>:<Expand size={18} color="#FFFFFF"/>}<Text style={s.openViewerText}>{current.kind==='video'?'Play video':'View full screen'}</Text></Pressable><NavArrow label="Next media" direction="next" disabled={index===items.length-1} onPress={()=>select(index+1)}/></View>
        <View style={s.sectionHeader}><Text style={s.sectionTitle}>{selectedAlbum?'Album moments':'Browse moments'}</Text><Text style={s.muted}>{items.length} {filter==='video'?'videos':filter==='image'?'photos':'items'}</Text></View>
        <View style={s.grid}>{items.slice(0,visibleCount).map(item=><Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`Open ${item.title} ${item.kind==='video'?'video':'photo'}`} onPress={()=>open(item)} style={[s.tile,{width:tileWidth},item.key===current.key&&s.selectedTile]}><MediaThumbnail key={item.url} item={item}/>{item.kind==='video'&&<View style={s.videoTag}><Play color="#FFFFFF" size={12}/><Text style={s.videoText}>VIDEO</Text></View>}</Pressable>)}</View>
        {visibleCount<items.length&&<Pressable accessibilityRole="button" style={s.more} onPress={()=>setVisibleCount(count=>count+12)}><Text style={s.moreText}>Show more moments</Text></Pressable>}
      </> : <Panel><StateMessage title={`No ${filter==='video'?'videos':filter==='image'?'photos':'media'} in this album`} detail="Choose another album or media filter."/></Panel>}
      <View style={s.sectionHeader}><Text style={s.sectionTitle}>Tournament albums</Text><Text style={s.muted}>{albums.length} collections</Text></View>
      <View style={s.grid}>{albums.map(album=><AlbumCard key={album.key} album={album} width={tileWidth} selected={albumKey===album.key} onPress={()=>{chooseAlbum(album.key);chooseFilter('all');scrollRef.current?.scrollTo({y:0,animated:true});}}/>)}</View>
    </>}
    <Modal visible={viewer&&!!current} onRequestClose={()=>setViewer(false)} animationType="fade" presentationStyle="fullScreen">
      <SafeAreaView style={s.viewer} edges={['top','bottom','left','right']}>
        <View style={s.viewerHeader}><Pressable accessibilityRole="button" accessibilityLabel="Close gallery viewer" onPress={()=>setViewer(false)} style={s.viewerIcon}><X color="#FFFFFF" size={23}/></Pressable><View style={s.viewerHeading}><Text style={s.viewerTitle} numberOfLines={1}>{current?.title}</Text><Text style={s.viewerCounter}>{index+1} of {items.length}</Text></View><View style={{width:44}}/></View>
        {viewer&&current && (current.kind==='video'?<GalleryVideo key={current.key} url={current.url} title={current.title}/>:<ZoomableGalleryPhoto key={current.key} url={current.url} title={current.title} onPrevious={()=>select(index-1)} onNext={()=>select(index+1)}/>)}
        <View style={s.viewerFooter}><Pressable accessibilityRole="button" accessibilityLabel="Previous viewer item" disabled={index===0} onPress={()=>select(index-1)} style={[s.viewerNav,index===0&&s.disabled]}><ArrowLeft color="#FFFFFF" size={20}/><Text style={s.viewerText}>Previous</Text></Pressable><Text style={s.viewerCounter}>{current?.kind==='video'?'VIDEO':'PHOTO'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Next viewer item" disabled={index>=items.length-1} onPress={()=>select(index+1)} style={[s.viewerNav,index>=items.length-1&&s.disabled]}><Text style={s.viewerText}>Next</Text><ArrowRight color="#FFFFFF" size={20}/></Pressable></View>
      </SafeAreaView>
    </Modal>
  </Screen>;
}

function Chip({label,active,onPress}:{label:string;active:boolean;onPress:()=>void}){const s=useThemedStyles(createStyles);return <Pressable accessibilityRole="button" accessibilityState={{selected:active}} onPress={onPress} style={[s.chip,active&&s.chipActive]}><Text style={[s.chipText,active&&s.filterTextActive]}>{label}</Text></Pressable>;}

function MediaThumbnail({item}:{item:GalleryMedia}){
  const [failed,setFailed]=useState(false);const s=useThemedStyles(createStyles);const {colors}=useTheme();
  if(item.kind==='video')return <View style={s.mediaPlaceholder}><Film size={27} color={colors.accent}/></View>;
  return failed?<View style={s.mediaPlaceholder}><Images size={27} color={colors.accent}/></View>:<Image source={{uri:item.url}} style={StyleSheet.absoluteFill} contentFit="cover" onError={()=>setFailed(true)}/>;
}

function CoverFlow({items,index,width,onSelect,onOpen}:{items:GalleryMedia[];index:number;width:number;onSelect:(n:number)=>void;onOpen:()=>void}){
  const s=useThemedStyles(createStyles);const reduced=useReducedMotion();
  const frame=Math.min(width,780),card=Math.round(frame*0.7),height=Math.min(380,Math.max(205,Math.round(card*0.96)));
  const swipe=useMemo(()=>PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dx)>18&&Math.abs(g.dx)>Math.abs(g.dy)*1.4,onPanResponderRelease:(_,g)=>{if(Math.abs(g.dx)>45)onSelect(index+(g.dx<0?1:-1));}}),[index,onSelect]);
  return <View style={[s.flowStage,{width:frame,height:height+24}]} {...swipe.panHandlers}>
    {[-1,1].map(offset=>{const item=items[index+offset];return item?<Pressable key={item.key} accessibilityRole="button" accessibilityLabel={offset<0?'Select previous cover':'Select next cover'} onPress={()=>onSelect(index+offset)} style={[s.sideCard,{width:card*0.77,height:height*0.8,top:height*0.1+12,left:offset<0?0:frame-card*0.77,transform:reduced?[]:[{perspective:850},{rotateY:offset<0?'22deg':'-22deg'}]}]}><MediaThumbnail key={item.url} item={item}/><View style={s.sideScrim}/></Pressable>:null;})}
    <Animated.View key={items[index].key} entering={reduced?undefined:FadeIn.duration(220)} style={[s.centerCard,{width:card,height,left:(frame-card)/2,top:12}]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open featured ${items[index].kind==='video'?'video':'photo'}`} onPress={onOpen} style={s.full}><MediaThumbnail item={items[index]}/><LinearGradient colors={['#00000005','#071322B5']} style={StyleSheet.absoluteFill}/><View style={s.coverBadge}>{items[index].kind==='video'?<Play size={15} color="#FFFFFF"/>:<Expand size={15} color="#FFFFFF"/>}</View></Pressable>
    </Animated.View>
  </View>;
}

function NavArrow({direction,label,disabled,onPress}:{direction:'previous'|'next';label:string;disabled:boolean;onPress:()=>void}){const s=useThemedStyles(createStyles);const{colors}=useTheme();const Icon=direction==='previous'?ChevronLeft:ChevronRight;return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[s.arrow,disabled&&s.disabled]}><Icon size={23} color={colors.text}/></Pressable>;}

function AlbumCard({album,width,selected,onPress}:{album:GalleryAlbum;width:number;selected:boolean;onPress:()=>void}){const s=useThemedStyles(createStyles);const cover=album.items.find(item=>item.kind==='image')??album.items[0];return <Pressable accessibilityRole="button" accessibilityLabel={`Open album ${album.title}`} accessibilityState={{selected}} onPress={onPress} style={[s.albumCard,{width},selected&&s.selectedTile]}><View style={s.albumCover}><MediaThumbnail key={cover.url} item={cover}/><LinearGradient colors={['#07132200','#071322CC']} style={StyleSheet.absoluteFill}/><View style={s.albumCount}><Images color="#FFFFFF" size={13}/><Text style={s.videoText}>{album.items.length}</Text></View></View><Text style={s.albumTitle} numberOfLines={2}>{album.title}</Text><Text style={s.albumCaption}>{album.items.filter(i=>i.kind==='image').length} photos · {album.items.filter(i=>i.kind==='video').length} videos</Text></Pressable>;}

const createStyles=(c:ThemeColors)=>StyleSheet.create({
  content:{paddingTop:12},intro:{gap:7,marginBottom:18},heading:{fontSize:30,lineHeight:35,fontWeight:'800',letterSpacing:-0.6,color:c.text},headingAccent:{color:c.accent},subtitle:{color:c.textMuted,fontSize:14,lineHeight:20},muted:{color:c.textMuted,fontSize:12},albumBar:{gap:4,marginBottom:12},albumChips:{gap:7,paddingVertical:2},chip:{minHeight:40,paddingHorizontal:13,borderWidth:1,borderColor:c.border,borderRadius:12,justifyContent:'center',backgroundColor:c.surface},chipActive:{backgroundColor:c.accentSoft,borderColor:c.accentBorder},chipText:{color:c.textMuted,fontSize:12,fontWeight:'700'},filters:{flexDirection:'row',gap:4,padding:4,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.backgroundAlt,marginBottom:8},filter:{flex:1,minHeight:40,borderRadius:10,alignItems:'center',justifyContent:'center'},filterActive:{backgroundColor:c.surfaceRaised},filterText:{color:c.textMuted,fontSize:13,fontWeight:'700'},filterTextActive:{color:c.accent,fontWeight:'800'},flowStage:{alignSelf:'center',position:'relative',overflow:'hidden'},sideCard:{position:'absolute',zIndex:1,borderRadius:18,overflow:'hidden',backgroundColor:c.surface,borderWidth:1,borderColor:c.border},sideScrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#06142366'},centerCard:{position:'absolute',zIndex:3,borderRadius:21,overflow:'hidden',backgroundColor:c.surface,borderWidth:1.5,borderColor:c.accentBorder,shadowColor:'#000',shadowOffset:{width:0,height:8},shadowOpacity:0.32,shadowRadius:12,elevation:8},full:{flex:1},mediaPlaceholder:{flex:1,backgroundColor:c.surfaceRaised,alignItems:'center',justifyContent:'center'},coverBadge:{position:'absolute',bottom:12,right:12,width:36,height:36,borderRadius:18,backgroundColor:'#071322C9',alignItems:'center',justifyContent:'center'},flowInfo:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginTop:2,marginBottom:10},flowTitle:{flex:1,minWidth:0,gap:4},featureTitle:{fontSize:22,fontWeight:'800',color:c.text},counter:{fontSize:13,fontWeight:'700',color:c.textMuted},flowActions:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:20},arrow:{width:48,height:48,borderRadius:15,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,alignItems:'center',justifyContent:'center'},disabled:{opacity:0.35},openViewer:{flex:1,minHeight:48,borderRadius:14,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,backgroundColor:'#D94726'},openViewerText:{color:'#FFFFFF',fontSize:14,fontWeight:'800'},sectionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:14,marginBottom:11},sectionTitle:{fontSize:17,fontWeight:'800',color:c.text,flexShrink:1},grid:{flexDirection:'row',flexWrap:'wrap',gap:10},tile:{height:116,borderRadius:12,overflow:'hidden',backgroundColor:c.surface,borderWidth:1,borderColor:c.border},selectedTile:{borderColor:c.accent,borderWidth:2},videoTag:{position:'absolute',bottom:7,left:7,backgroundColor:'#071322BB',flexDirection:'row',alignItems:'center',gap:4,padding:6,borderRadius:6},videoText:{color:'#FFFFFF',fontWeight:'800',fontSize:10},more:{alignSelf:'center',paddingHorizontal:18,minHeight:44,justifyContent:'center'},moreText:{color:c.accent,fontWeight:'700'},albumCard:{overflow:'hidden',borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,paddingBottom:10},albumCover:{height:106,overflow:'hidden'},albumCount:{position:'absolute',bottom:8,right:8,flexDirection:'row',gap:4,alignItems:'center',backgroundColor:'#071322BA',padding:5,borderRadius:6},albumTitle:{fontSize:14,fontWeight:'800',color:c.text,paddingHorizontal:10,marginTop:9},albumCaption:{fontSize:11,color:c.textMuted,paddingHorizontal:10,marginTop:4},viewer:{flex:1,backgroundColor:'#060D17',paddingHorizontal:12},viewerHeader:{flexDirection:'row',alignItems:'center',paddingVertical:10,gap:8},viewerHeading:{flex:1,alignItems:'center',minWidth:0},viewerTitle:{color:'#FFFFFF',fontSize:17,fontWeight:'800'},viewerCounter:{color:'#A9BFD3',fontSize:12,marginTop:3},viewerIcon:{width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:'#14263A',borderRadius:14},viewerFooter:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,paddingVertical:10},viewerNav:{minHeight:44,paddingHorizontal:10,flexDirection:'row',alignItems:'center',gap:6,borderRadius:12,backgroundColor:'#14263A'},viewerText:{color:'#FFFFFF',fontWeight:'700',fontSize:13}
});
