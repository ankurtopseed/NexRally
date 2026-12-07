import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Minus, Plus, RotateCcw, ImageOff } from "lucide-react-native";

export function ZoomableGalleryPhoto({url,title,onPrevious,onNext}:{url:string;title:string;onPrevious:()=>void;onNext:()=>void}) {
  const scale=useSharedValue(1),startScale=useSharedValue(1),x=useSharedValue(0),y=useSharedValue(0),startX=useSharedValue(0),startY=useSharedValue(0),w=useSharedValue(0),h=useSharedValue(0);
  const [failed,setFailed]=useState(false);
  const clamp=(value:number,min:number,max:number)=>{ 'worklet';return Math.max(min,Math.min(value,max)); };
  const pinch=Gesture.Pinch().onStart(()=>{startScale.value=scale.value;}).onUpdate(e=>{scale.value=clamp(startScale.value*e.scale,1,4);}).onEnd(()=>{if(scale.value<=1){scale.value=1;x.value=0;y.value=0;}else{x.value=clamp(x.value,-w.value*(scale.value-1)/2,w.value*(scale.value-1)/2);y.value=clamp(y.value,-h.value*(scale.value-1)/2,h.value*(scale.value-1)/2);}});
  const pan=Gesture.Pan().maxPointers(1).onStart(()=>{startX.value=x.value;startY.value=y.value;}).onUpdate(e=>{if(scale.value>1){x.value=clamp(startX.value+e.translationX,-w.value*(scale.value-1)/2,w.value*(scale.value-1)/2);y.value=clamp(startY.value+e.translationY,-h.value*(scale.value-1)/2,h.value*(scale.value-1)/2);}}).onEnd(e=>{if(scale.value<=1 && Math.abs(e.translationX)>55 && Math.abs(e.translationX)>Math.abs(e.translationY)*1.4){runOnJS(e.translationX<0?onNext:onPrevious)();}});
  const doubleTap=Gesture.Tap().numberOfTaps(2).onEnd(()=>{scale.value=withTiming(scale.value>1?1:2);x.value=withTiming(0);y.value=withTiming(0);});
  const animated=useAnimatedStyle(()=>({transform:[{translateX:x.value},{translateY:y.value},{scale:scale.value}]}));
  function zoom(by:number){scale.value=withTiming(Math.max(1,Math.min(4,scale.value+by)));x.value=withTiming(0);y.value=withTiming(0);}
  function reset(){scale.value=withTiming(1);x.value=withTiming(0);y.value=withTiming(0);}
  return <GestureHandlerRootView style={{flex:1,width:'100%'}}>
    <View style={styles.photoArea} onLayout={e=>{w.value=e.nativeEvent.layout.width;h.value=e.nativeEvent.layout.height;}}>
      <GestureDetector gesture={Gesture.Simultaneous(pinch,pan,doubleTap)}><Animated.View style={[styles.photo,animated]}>
        {failed ? <View style={styles.placeholder}><ImageOff size={36} color="#92A6BA"/><Text style={styles.hint}>Photo unavailable</Text></View> : <Image source={{uri:url}} contentFit="contain" style={StyleSheet.absoluteFill} accessibilityLabel={title} onError={()=>setFailed(true)}/>}
      </Animated.View></GestureDetector>
    </View>
    <View style={styles.controls}><Text style={styles.hint}>Pinch or double tap to zoom</Text><View style={styles.buttons}>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom out" onPress={()=>zoom(-0.5)} style={styles.button}><Minus size={20} color="#FFFFFF"/></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Reset zoom" onPress={reset} style={styles.button}><RotateCcw size={18} color="#FFFFFF"/></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Zoom in" onPress={()=>zoom(0.5)} style={styles.button}><Plus size={20} color="#FFFFFF"/></Pressable>
    </View></View>
  </GestureHandlerRootView>;
}
const styles=StyleSheet.create({photoArea:{flex:1,overflow:'hidden',width:'100%'},photo:{flex:1,width:'100%'},placeholder:{flex:1,alignItems:'center',justifyContent:'center',gap:10},controls:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:8,paddingVertical:6},hint:{color:'#A9BFD3',fontSize:12},buttons:{flexDirection:'row',gap:6},button:{width:44,height:44,borderRadius:12,backgroundColor:'#14263A',alignItems:'center',justifyContent:'center'}});
