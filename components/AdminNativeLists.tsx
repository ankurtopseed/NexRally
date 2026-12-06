import { useMutation,useQuery,useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image } from 'expo-image';
import { Pressable,Text,TextInput,View } from 'react-native';
import { ActionButton } from './ActionButton';
import { Panel } from './Panel';
import { StateMessage } from './StateMessage';
import { authedRequest,getApiBaseUrl } from '@/lib/api';
import { imageUrl } from '@/lib/backend';
import { useTheme } from '@/lib/theme';
import { isEventScopedAdminModule,nativeAdminEndpoint } from '@/lib/adminNative';

type Row={id:number;name?:string;email?:string;first_name?:string;last_name?:string;role?:string;status?:string;starts_at?:string;venue?:string;city?:string;player_name?:string;category_name?:string;points?:number;season?:string;verified?:boolean;is_verified?:boolean;filename?:string;year?:number;count?:number;deleted_at?:string|null;kind?:string;active?:boolean;image_url?:string;url?:string;media_type?:string;checked_in_at?:string|null};
export function AdminNativeLists({module,superAdmin}:{module:string;superAdmin:boolean}){
  const {colors}=useTheme();const client=useQueryClient();const [eventId,setEventId]=useState<number|null>(null);const [search,setSearch]=useState('');
  const [email,setEmail]=useState('');const [city,setCity]=useState('');const [mobile,setMobile]=useState('');const [password,setPassword]=useState('');const [role,setRole]=useState('umpire');
  const scoped=isEventScopedAdminModule(module);
  const events=useQuery({queryKey:['native-admin-events'],queryFn:()=>authedRequest<Row[]>('/api/admin/events'),enabled:scoped});
  const selected=events.data?.find(e=>e.id===eventId)??events.data?.[0];
  const path=nativeAdminEndpoint(module,selected?.id);
  const query=useQuery({queryKey:['native-admin-module',path],queryFn:()=>authedRequest<Row[]|{attendees:Row[];registered:number;checked_in:number;pending:number;attendance_status:string}>(path),enabled:!!path});
  const action=useMutation({mutationFn:({url,method='POST',body}:{url:string;method?:string;body?:object})=>authedRequest(url,{method,...(body?{body:JSON.stringify(body)}:{})}),retry:false,onSuccess:()=>client.invalidateQueries({queryKey:['native-admin-module',path]})});
  const all=Array.isArray(query.data)?query.data:query.data?.attendees??[];
  const name=(r:Row)=>r.name||r.player_name||r.filename||[r.first_name,r.last_name].filter(Boolean).join(' ')||r.email||`Media #${r.id}`;
  const rows=all.filter(r=>`${name(r)} ${r.email??''} ${r.role??''}`.toLowerCase().includes(search.toLowerCase()));
  const body={color:colors.textMuted,fontSize:14};
  const field={minHeight:48,borderWidth:1,borderColor:colors.border,borderRadius:10,paddingHorizontal:14,color:colors.text,backgroundColor:colors.inputBackground};
  if(!path&&!scoped)return <StateMessage title="Native workflow unavailable" detail="This operation has not yet been migrated to NexRally."/>;
  return <View style={{gap:14}}>
    {scoped&&<Panel style={{gap:10}}><Text style={{color:colors.text,fontSize:18,fontWeight:'800'}}>Choose tournament</Text>{events.isLoading?<Text style={body}>Loading tournaments…</Text>:events.isError?<StateMessage title="Tournaments unavailable" detail={events.error.message} onRetry={()=>void events.refetch()}/>:!selected?<Text style={body}>No assigned tournaments.</Text>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{events.data?.map(e=><Pressable key={e.id} onPress={()=>{setEventId(e.id);setSearch('')}} accessibilityRole="button" accessibilityState={{selected:selected.id===e.id}} style={{padding:12,borderRadius:10,borderWidth:1,borderColor:selected.id===e.id?colors.accent:colors.border,backgroundColor:selected.id===e.id?colors.accentSoft:colors.backgroundAlt}}><Text style={{color:colors.text}}>{name(e)}</Text></Pressable>)}</View>}</Panel>}
    {!!path&&<>{(module==='officials'||(module==='volunteers'&&superAdmin))&&<Panel style={{gap:10}}><Text style={{color:colors.text,fontSize:18,fontWeight:'800'}}>Assign {module==='officials'?'official':'volunteer'}</Text><TextInput accessibilityLabel="Email address" placeholder="Email address" placeholderTextColor={colors.placeholder} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={field}/>{module==='officials'?<><View style={{flexDirection:'row',gap:8}}>{['umpire','match_referee'].map(v=><Pressable key={v} accessibilityRole="button" accessibilityState={{selected:role===v}} onPress={()=>setRole(v)} style={{padding:12,borderRadius:8,backgroundColor:role===v?colors.accentSoft:colors.backgroundAlt}}><Text style={{color:colors.text}}>{v.replace('_',' ')}</Text></Pressable>)}</View><TextInput accessibilityLabel="City" placeholder="City (new official)" placeholderTextColor={colors.placeholder} value={city} onChangeText={setCity} style={field}/><TextInput accessibilityLabel="Mobile number" placeholder="Mobile number (new official)" placeholderTextColor={colors.placeholder} value={mobile} onChangeText={setMobile} keyboardType="phone-pad" style={field}/></>:<TextInput accessibilityLabel="Temporary password" placeholder="Temporary password (new volunteer)" placeholderTextColor={colors.placeholder} value={password} onChangeText={setPassword} secureTextEntry style={field}/>}<ActionButton title="Assign to tournament" loading={action.isPending} disabled={!email.trim()} onPress={()=>action.mutate({url:module==='officials'?`${path}?role=${role}`:path,body:module==='officials'?{email:email.trim(),city:city.trim()||null,mobile_number:mobile.trim()||null}:{email:email.trim(),password:password||null}},{onSuccess:()=>{setEmail('');setCity('');setMobile('');setPassword('')}})}/></Panel>}
      <TextInput accessibilityLabel="Search records" placeholder="Search records" placeholderTextColor={colors.placeholder} value={search} onChangeText={setSearch} style={field}/>
      {query.isLoading?<StateMessage title="Loading records…"/>:query.isError?<StateMessage title="Records unavailable" detail={query.error.message} onRetry={()=>void query.refetch()}/>:<>
        {query.data&&!Array.isArray(query.data)&&<Panel style={{gap:10}}><Text style={{color:colors.text,fontSize:18,fontWeight:'800'}}>Attendance overview</Text><Text style={body}>{query.data.registered} registered · {query.data.checked_in} checked in · {query.data.pending} pending</Text><Text style={body}>{query.data.attendance_status}</Text>{(query.data.attendance_status==='OPEN'?['PAUSED']:['NOT_STARTED','PAUSED'].includes(query.data.attendance_status)?['OPEN']:[]).map(v=><ActionButton key={v} title={v==='OPEN'?'Open attendance':'Pause attendance'} variant="secondary" disabled={action.isPending} onPress={()=>action.mutate({url:`${path}/state`,method:'PUT',body:{status:v}})}/>)}</Panel>}
        <Text style={body}>{rows.length} records</Text>
        {!rows.length&&<StateMessage title="No matching records"/>}
        {rows.map(r=><Panel key={r.id} style={{gap:8}}>{(r.image_url||r.url)&&r.media_type!=='video'&&<Image source={{uri:imageUrl(r.image_url||r.url,getApiBaseUrl())??undefined}} style={{height:140,width:'100%',borderRadius:10}} contentFit="cover"/>}<Text style={{fontSize:17,fontWeight:'800',color:colors.text}}>{name(r)}</Text><Text style={body}>{[r.email,r.role,r.status,r.venue||r.city,r.category_name,r.season,r.year,r.kind,r.media_type].filter(Boolean).join(' · ')}</Text>{r.starts_at&&<Text style={body}>{new Date(r.starts_at).toLocaleDateString()}</Text>}{r.points!==undefined&&<Text style={{color:colors.accent,fontWeight:'800'}}>{r.points} pts · {r.verified?'Verified':'Pending verification'}</Text>}{r.count!==undefined&&<Text style={body}>{r.count} entries · {r.deleted_at?'Deleted':'Imported'}</Text>}{r.is_verified!==undefined&&<Text style={body}>{r.is_verified?'Verified':'Awaiting verification'}</Text>}{r.active!==undefined&&<Text style={body}>{r.active?'Active':'Hidden'}</Text>}{module==='attendance'&&<Text style={body}>{r.checked_in_at?'Checked in':'Pending'}</Text>}
          {module==='events'&&<ActionButton title="View tournament" variant="secondary" onPress={()=>router.push(`/tournament/${r.id}`)}/>}
          {module==='rankings'&&!r.verified&&superAdmin&&<ActionButton title="Verify ranking" disabled={action.isPending} onPress={()=>action.mutate({url:`/api/admin/rankings/${r.id}/verify`})}/>}
          {module==='manage-users'&&!r.is_verified&&superAdmin&&<ActionButton title="Verify account" disabled={action.isPending} onPress={()=>action.mutate({url:`/api/admin/users/${r.id}/verify`})}/>}
        </Panel>)}
      </>}
      {action.error&&<Text accessibilityRole="alert" style={{color:colors.danger}}>{action.error.message}</Text>}
      <Text style={body}>Additional editing and creation actions for this module are not yet available in the native app.</Text>
    </>}
  </View>;
}
