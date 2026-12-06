import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ActionButton } from '@/components/ActionButton';
import { AppHeader } from '@/components/AppHeader';
import { PageHeading, Panel } from '@/components/Panel';
import { Screen } from '@/components/Screen';
import { StateMessage } from '@/components/StateMessage';
import { authedRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { canMatchDesk } from '@/lib/workspaces';

type Event = { id: number; name: string };
type Match = { id: number; category_name: string; round_name: string; participant_one: string | null; participant_two: string | null; phase: string; status:string; version:number; umpire_id:number|null; best_of:number; table_number: number | null; score_one: number | null; score_two: number | null; assignment_block?:string; excluded_umpire_ids?:number[]; board: { points:number[]; wins:number[]; games:number[][]; paused:boolean; finished:boolean; timeouts:number[] } | null };
type Umpire = {id:number;name:string|null;email:string;available:boolean;busy:boolean;reserved:boolean};
type Desk = { manage: boolean; approve: boolean; matches: Match[]; umpires:Umpire[] };

export default function MatchDeskScreen() {
  const {status,player}=useAuth();
  if(status==='loading')return null;
  if(status!=='signedIn'||!canMatchDesk(player))return <Redirect href="/(tabs)/profile"/>;
  return <Screen scroll contentStyle={{gap:14}}><AppHeader name={player?.first_name}/><PageHeading title="Match desk" subtitle="Tournament operations and live scoring."/><MatchDeskWorkspace/></Screen>;
}

export function MatchDeskWorkspace() {
  const { status, player } = useAuth();
  const { colors } = useTheme();
  const enabled = status === 'signedIn' && canMatchDesk(player);
  const [eventId, setEventId] = useState<number | null>(null);
  const [filter, setFilter] = useState('all');
  const events = useQuery({ queryKey: ['native-official-events', player?.id], queryFn: () => authedRequest<Event[]>('/api/officiating/events'), enabled });
  const selected = events.data?.find(e => e.id === eventId) ?? events.data?.[0];
  const desk = useQuery({ queryKey: ['native-official-desk', player?.id, selected?.id], queryFn: () => authedRequest<Desk>(`/api/officiating/events/${selected!.id}`), enabled: enabled && !!selected, refetchInterval: 10000 });
  if (status === 'loading') return null;
  if (!enabled) return <Redirect href="/(tabs)/profile" />;
  const matches = desk.data?.matches ?? [];
  const phases = ['all', ...new Set(matches.map(m => m.phase))];
  const shown = matches.filter(m => filter === 'all' || m.phase === filter);
  return <View style={{gap:14}}>
    {events.isLoading ? <StateMessage title="Loading tournaments…" /> : events.isError ? <StateMessage title="Unable to load tournaments" detail={events.error.message} onRetry={() => void events.refetch()} /> : !selected ? <StateMessage title="No assigned tournaments" detail="Assigned tournaments will appear here." /> : <>
      <Panel><Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 10 }}>Select tournament</Text>
        {events.data?.map(e => <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ selected: selected.id === e.id }} onPress={() => { setEventId(e.id); setFilter('all'); }} style={{ padding: 12, borderRadius: 10, backgroundColor: selected.id === e.id ? colors.accentSoft : colors.surface }}><Text style={{ color: selected.id === e.id ? colors.accent : colors.text }}>{e.name}</Text></Pressable>)}
      </Panel>
      {desk.isLoading ? <StateMessage title="Loading match desk…" /> : desk.isError ? <StateMessage title="Match desk unavailable" detail={desk.error.message} onRetry={() => void desk.refetch()} /> : <>
        <Panel><Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{matches.length} matches · {matches.filter(m => m.phase === 'live').length} live</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{phases.map(phase => <Pressable key={phase} accessibilityRole="button" accessibilityState={{ selected: phase === filter }} onPress={() => setFilter(phase)} style={{ padding: 10, borderRadius: 9, backgroundColor: filter === phase ? colors.accentSoft : colors.backgroundAlt }}><Text style={{ color: filter === phase ? colors.accent : colors.textMuted }}>{phase.replace(/_/g,' ')}</Text></Pressable>)}</View></Panel>
        {!shown.length && <StateMessage title="No matches in this view" />}
        {shown.map(m => <MatchCard key={m.id} match={m} desk={desk.data!} userId={Number(player?.id)} eventId={selected.id}/>)}
      </>}
    </>}
  </View>;
}

function MatchCard({match:m,desk,userId,eventId}:{match:Match;desk:Desk;userId:number;eventId:number}) {
  const {colors}=useTheme();const client=useQueryClient();
  const [expanded,setExpanded]=useState(false);const [umpire,setUmpire]=useState<number|null>(null);const [best,setBest]=useState(m.best_of);const [table,setTable]=useState(String(m.table_number??''));const [reason,setReason]=useState('');
  const board=m.board;const operates=desk.approve||m.umpire_id===userId;
  const key=['native-official-desk',userId,eventId];
  const action=useMutation({mutationFn:({action,...body}:{action:string;[key:string]:unknown})=>authedRequest<Match>(`/api/officiating/matches/${m.id}/commands`,{method:'POST',body:JSON.stringify({version:m.version,action,...body})}),retry:false,onSuccess:async result=>{await client.cancelQueries({queryKey:key});client.setQueryData<Desk>(key,old=>old&&({...old,matches:old.matches.map(row=>row.id===result.id?{...row,...result}:row)}));await client.invalidateQueries({queryKey:key});},onError:()=>{void client.invalidateQueries({queryKey:key});}});
  const send=(name:string,body:Record<string,unknown>={})=>{if(!action.isPending)action.mutate({action:name,...body});};
  const eligible=(desk.umpires??[]).filter(u=>u.available&&(!u.busy&&!u.reserved||u.id===m.umpire_id)&&!m.excluded_umpire_ids?.includes(u.id));
  const label={color:colors.textMuted,fontSize:13};const title={color:colors.text,fontWeight:'800' as const,fontSize:16};
  return <Panel style={{gap:10}}><Text style={label}>{m.category_name} · {m.round_name} · {m.phase}</Text><Text style={title}>{m.participant_one??'TBD'} vs {m.participant_two??'TBD'}</Text><Text style={{color:colors.accent,fontSize:28,fontWeight:'900'}}>{board?.wins?.[0]??m.score_one??0} – {board?.wins?.[1]??m.score_two??0}</Text><Text style={label}>{m.table_number?`Table ${m.table_number}`:'Table not assigned'} · Best of {m.best_of}</Text>
    <ActionButton title={expanded?'Hide controls':'Match controls'} variant="secondary" onPress={()=>setExpanded(v=>!v)}/>
    {expanded&&<View style={{gap:10}}>
      {desk.manage&&m.status!=='completed'&&!m.assignment_block&&['scheduled','in_progress','assigned','live'].includes(m.phase)&&<><Text style={title}>Assign umpire</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{eligible.map(u=><Pressable key={u.id} accessibilityRole="button" accessibilityState={{selected:umpire===u.id}} onPress={()=>setUmpire(u.id)} style={{padding:12,borderRadius:8,backgroundColor:umpire===u.id?colors.accentSoft:colors.backgroundAlt}}><Text style={{color:colors.text}}>{u.name||u.email}</Text></Pressable>)}</View>{!eligible.length&&<Text style={label}>No eligible umpires available.</Text>}<View style={{flexDirection:'row',gap:8}}>{[3,5,7].map(n=><Pressable key={n} accessibilityRole="button" accessibilityState={{selected:best===n}} onPress={()=>setBest(n)} style={{padding:12,backgroundColor:best===n?colors.accentSoft:colors.backgroundAlt,borderRadius:8}}><Text style={{color:colors.text}}>Best of {n}</Text></Pressable>)}</View><TextInput accessibilityLabel="Table number" placeholder="Table number" placeholderTextColor={colors.placeholder} value={table} keyboardType="number-pad" onChangeText={setTable} style={{padding:12,borderColor:colors.border,borderWidth:1,color:colors.text,borderRadius:8}}/>{m.umpire_id!==null&&<TextInput accessibilityLabel="Reassignment reason" placeholder="Reassignment reason" placeholderTextColor={colors.placeholder} value={reason} onChangeText={setReason} style={{padding:12,borderColor:colors.border,borderWidth:1,color:colors.text,borderRadius:8}}/>}<ActionButton title="Assign umpire" loading={action.isPending} disabled={!umpire||!/^\d+$/.test(table)||Number(table)<1||Number(table)>999||(m.umpire_id!==null&&umpire!==m.umpire_id&&!reason.trim())} onPress={()=>send('assign',{umpire_id:umpire,best_of:best,table_number:Number(table),reason})}/></>}
      {m.assignment_block&&<Text style={{color:colors.warning}}>{m.assignment_block}</Text>}
      {operates&&m.phase==='assigned'&&<ActionButton title="Start live scoring" loading={action.isPending} onPress={()=>send('start')}/>}
      {operates&&m.phase==='live'&&board&&<><Text style={title}>Live points · {board.points.join(' – ')}</Text><View style={{flexDirection:'row',gap:10}}>{[1,2].map(side=><View key={side} style={{flex:1,gap:8}}><ActionButton title={`+1 · ${side===1?m.participant_one:m.participant_two}`} disabled={board.finished||board.paused||action.isPending} onPress={()=>send('point',{side})}/><ActionButton title="Timeout" variant="secondary" disabled={board.finished||board.paused||board.timeouts.includes(side)||action.isPending} onPress={()=>send('timeout',{side})}/></View>)}</View><Text style={label}>Games: {board.games.map(g=>g.join('–')).join(', ')||'None completed'}</Text>{board.paused?<ActionButton title="Resume play" loading={action.isPending} onPress={()=>send('resume')}/>:<ActionButton title="Undo last point" variant="secondary" disabled={action.isPending||(!board.games.length&&!board.points.some(Boolean))} onPress={()=>send('undo')}/>}<ActionButton title="Confirm official result" disabled={!board.finished||board.paused||action.isPending} onPress={()=>send('submit')}/></>}
      {desk.approve&&m.phase==='submitted'&&<ActionButton title="Approve result" loading={action.isPending} onPress={()=>send('approve')}/>}
      {action.error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{action.error.message}</Text>}
    </View>}
  </Panel>;
}
