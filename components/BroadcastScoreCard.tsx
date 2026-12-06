import { Pressable,StyleSheet,Text,View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { broadcastScore,type BroadcastMatch } from '@/lib/broadcast';

export function BroadcastScoreCard({match,onPress,selected=false}:{match:BroadcastMatch;onPress?:()=>void;selected?:boolean}){
  const {live,active,wins,points,label}=broadcastScore(match);
  const names=[match.participant_one??'TBD',match.participant_two??'TBD'];
  const card=<LinearGradient colors={['#14314C','#0A1C30','#081625']} style={[styles.card,selected&&styles.selected]}>
    <View style={styles.head}><View style={styles.table}><Text style={styles.tableText}>{match.table_number?`Table ${match.table_number}`:'Unassigned'}</Text></View><View style={[styles.badge,{borderColor:live?'#27866C':'#46647F'}]}><View style={[styles.dot,{backgroundColor:live?'#40E5A0':'#9FB4C9'}]}/><Text style={[styles.badgeText,{color:live?'#66F3B7':'#D2E3F4'}]}>{label}</Text></View></View>
    <Text style={styles.category}>{match.category_name} · {match.round_name}</Text>
    <View style={styles.players}>{names.map((name,i)=><View key={i} style={styles.player}><View style={styles.avatar}><Text style={styles.initial}>{name.split(/\s+/).slice(0,2).map(s=>s[0]??'').join('').toUpperCase()}</Text></View><Text style={styles.name} numberOfLines={2}>{name}</Text><Text style={styles.score}>{points?.[i]??'–'}</Text></View>)}</View>
    <View style={styles.footer}><Text style={styles.meta}>{active?'Current game':'Match score'} · Best of {match.best_of}</Text><Text style={styles.sets}>SETS {wins[0]??'–'} – {wins[1]??'–'}</Text></View>
    {!!match.board?.games.length&&<View style={styles.games}>{match.board.games.map((game,i)=><View key={i} style={styles.game}><Text style={styles.gameLabel}>G{i+1}</Text><Text style={styles.gameScore}>{game.join('–')}</Text></View>)}</View>}
  </LinearGradient>;
  return onPress?<Pressable accessibilityRole="button" accessibilityLabel={`View ${match.table_number?`table ${match.table_number}`:'match'} ${names.join(' versus ')}`} accessibilityState={{selected}} onPress={onPress}>{card}</Pressable>:card;
}
const styles=StyleSheet.create({
  card:{borderWidth:1,borderColor:'#345E79',borderRadius:15,padding:14,gap:10},selected:{borderColor:'#38E0FF',borderWidth:2,padding:13},head:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:6},table:{paddingHorizontal:9,paddingVertical:5,borderRadius:6,backgroundColor:'#1B405D'},tableText:{color:'#E8F4FF',fontSize:13,fontWeight:'800'},badge:{flexDirection:'row',alignItems:'center',gap:5,borderWidth:1,borderRadius:5,paddingHorizontal:7,paddingVertical:4,backgroundColor:'#0C2636'},dot:{width:7,height:7,borderRadius:4},badgeText:{fontSize:10,fontWeight:'900'},category:{fontSize:12,color:'#AEC5DA'},players:{gap:8},player:{flexDirection:'row',alignItems:'center',gap:9},avatar:{width:36,height:36,borderRadius:18,backgroundColor:'#17445F',borderWidth:1,borderColor:'#34728F',alignItems:'center',justifyContent:'center'},initial:{color:'#E5F6FF',fontWeight:'800',fontSize:13},name:{flex:1,minWidth:0,color:'#F2F7FC',fontSize:16,fontWeight:'700'},score:{color:'#49E1FF',fontSize:32,fontWeight:'900',fontVariant:['tabular-nums']},footer:{borderTopWidth:1,borderColor:'#284A65',paddingTop:10,flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:5},meta:{color:'#ABC3D9',fontSize:12},sets:{color:'#FFFFFF',fontSize:12,fontWeight:'800'},games:{flexDirection:'row',flexWrap:'wrap',gap:6},game:{padding:7,backgroundColor:'#142C45',borderRadius:6,minWidth:44,alignItems:'center'},gameLabel:{color:'#9FB6CE',fontSize:10},gameScore:{color:'#EAF7FF',fontSize:13,fontWeight:'800'}
});
