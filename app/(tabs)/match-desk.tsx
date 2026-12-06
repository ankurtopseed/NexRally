import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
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
type Match = { id: number; category_name: string; round_name: string; participant_one: string | null; participant_two: string | null; phase: string; table_number: number | null; score_one: number | null; score_two: number | null; board: { points?: number[]; sets?: number[] } | null };
type Desk = { manage: boolean; approve: boolean; matches: Match[] };

export default function MatchDeskScreen() {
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
  const open = () => router.push({ pathname: '/workspace', params: { module: 'officials' } });
  return <Screen scroll contentStyle={{ gap: 14 }}>
    <AppHeader name={player?.first_name} />
    <PageHeading title="Match desk" subtitle="Tournament operations and live match overview." />
    <ActionButton title="Open scoring & match operations" onPress={open} />
    {events.isLoading ? <StateMessage title="Loading tournaments…" /> : events.isError ? <StateMessage title="Unable to load tournaments" detail={events.error.message} onRetry={() => void events.refetch()} /> : !selected ? <StateMessage title="No assigned tournaments" detail="Assigned tournaments will appear here." /> : <>
      <Panel><Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 10 }}>Select tournament</Text>
        {events.data?.map(e => <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ selected: selected.id === e.id }} onPress={() => { setEventId(e.id); setFilter('all'); }} style={{ padding: 12, borderRadius: 10, backgroundColor: selected.id === e.id ? colors.accentSoft : colors.surface }}><Text style={{ color: selected.id === e.id ? colors.accent : colors.text }}>{e.name}</Text></Pressable>)}
      </Panel>
      {desk.isLoading ? <StateMessage title="Loading match desk…" /> : desk.isError ? <StateMessage title="Match desk unavailable" detail={desk.error.message} onRetry={() => void desk.refetch()} /> : <>
        <Panel><Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{matches.length} matches · {matches.filter(m => m.phase === 'live').length} live</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{phases.map(phase => <Pressable key={phase} accessibilityRole="button" accessibilityState={{ selected: phase === filter }} onPress={() => setFilter(phase)} style={{ padding: 10, borderRadius: 9, backgroundColor: filter === phase ? colors.accentSoft : colors.backgroundAlt }}><Text style={{ color: filter === phase ? colors.accent : colors.textMuted }}>{phase.replace(/_/g,' ')}</Text></Pressable>)}</View></Panel>
        {!shown.length && <StateMessage title="No matches in this view" />}
        {shown.map(m => <Panel key={m.id}><Text style={{ color: colors.textMuted, fontSize: 12 }}>{m.category_name} · {m.round_name} · {m.phase}</Text><Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginTop: 8 }}>{m.participant_one ?? 'TBD'} vs {m.participant_two ?? 'TBD'}</Text><Text style={{ color: colors.accent, fontSize: 22, fontWeight: '900', marginVertical: 8 }}>{m.score_one ?? 0} – {m.score_two ?? 0}</Text><Text style={{ color: colors.textMuted }}>{m.table_number ? `Table ${m.table_number}` : 'Table not assigned'}</Text></Panel>)}
      </>}
    </>}
  </Screen>;
}
