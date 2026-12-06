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

type Organisation = { id: number; name: string; can_manage: boolean };
type Tournament = { id: number; name: string; status: string; can_manage: boolean; pending_approvals: number; participants: { id: number; name: string }[]; stages: { id: number; position: number; status: string }[] };
type Performance = { participant_id: number; name: string; played: number; wins: number; losses: number; win_percentage: number; sets_won: number; sets_lost: number; points_scored: number; rank: number | null };
type Personal = { tournament_id: number; name: string; status: string; rows: Performance[] };

export default function MiniTournamentsScreen() {
  const { status, player } = useAuth();
  const { colors } = useTheme();
  const enabled = status === 'signedIn';
  const [orgId, setOrgId] = useState<number | null>(null);
  const [tournamentId, setTournamentId] = useState<number | null>(null);
  const orgs = useQuery({ queryKey: ['mini-organisations', player?.id], queryFn: () => authedRequest<Organisation[]>('/api/mini-tournaments/organisations'), enabled });
  const selected = orgs.data?.find(o => o.id === orgId) ?? orgs.data?.[0];
  const tournaments = useQuery({ queryKey: ['mini-tournaments', player?.id, selected?.id], queryFn: () => authedRequest<Tournament[]>(`/api/mini-tournaments?organisation_id=${selected!.id}`), enabled: enabled && !!selected });
  const tournament = tournaments.data?.find(t => t.id === tournamentId);
  const performance = useQuery({ queryKey: ['mini-performance', player?.id, tournament?.id], queryFn: () => authedRequest<Performance[]>(`/api/mini-tournaments/${tournament!.id}/performance`), enabled: enabled && !!tournament });
  const personal = useQuery({ queryKey: ['mini-personal', player?.id], queryFn: () => authedRequest<Personal[]>('/api/mini-tournaments/me/performance'), enabled });
  if (status === 'loading') return null;
  if (!enabled) return <Redirect href="/sign-in" />;
  const open = () => router.push({ pathname: '/workspace', params: { module: 'mini-tournaments', ...(selected ? { organisation: String(selected.id) } : {}) } });
  function rows(values: Performance[]) {
    return values.map(row => <View key={row.participant_id} style={{ borderTopWidth: 1, borderColor: colors.border, paddingVertical: 12, gap: 5 }}><Text style={{ color: colors.text, fontWeight: '800' }}>{row.rank ? `#${row.rank} · ` : ''}{row.name}</Text><Text style={{ color: colors.textMuted }}>Played {row.played} · Won {row.wins} · Lost {row.losses} · {row.win_percentage}%</Text><Text style={{ color: colors.accent }}>Sets {row.sets_won}–{row.sets_lost} · Points {row.points_scored}</Text></View>);
  }
  return <Screen scroll contentStyle={{ gap: 14 }}>
    <AppHeader name={player?.first_name} />
    <PageHeading title="Mini tournaments" subtitle="Compete, follow results and track your performance." />
    <ActionButton title="Open tournament workspace" onPress={open} />
    <Panel><Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 12 }}>My performance</Text>
      {personal.isLoading ? <StateMessage title="Loading performance…" /> : personal.isError ? <StateMessage title="Performance unavailable" detail={personal.error.message} onRetry={() => void personal.refetch()} /> : !personal.data?.length ? <StateMessage title="No tournament results yet" /> : personal.data.map(t => <View key={t.tournament_id}><Text style={{ color: colors.text, fontWeight: '700', marginVertical: 8 }}>{t.name} · {t.status}</Text>{rows(t.rows)}</View>)}
    </Panel>
    {orgs.isLoading ? <StateMessage title="Loading organisations…" /> : orgs.isError ? <StateMessage title="Organisations unavailable" detail={orgs.error.message} onRetry={() => void orgs.refetch()} /> : !selected ? <StateMessage title="No available organisations" /> : <>
      <Panel><Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 }}>Organisation</Text>{orgs.data?.map(o => <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: selected.id === o.id }} onPress={() => { setOrgId(o.id); setTournamentId(null); }} style={{ padding: 12, borderRadius: 9, backgroundColor: selected.id === o.id ? colors.accentSoft : colors.surface }}><Text style={{ color: selected.id === o.id ? colors.accent : colors.text }}>{o.name}</Text></Pressable>)}</Panel>
      {tournaments.isLoading ? <StateMessage title="Loading tournaments…" /> : tournaments.isError ? <StateMessage title="Tournaments unavailable" detail={tournaments.error.message} onRetry={() => void tournaments.refetch()} /> : !tournaments.data?.length ? <StateMessage title="No mini tournaments yet" /> : tournaments.data.map(t => <Panel key={t.id}><Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{t.name}</Text><Text style={{ color: colors.textMuted, marginVertical: 8 }}>{t.status} · {t.participants.length} entries · {t.stages.length} rounds</Text><ActionButton title={tournament?.id === t.id ? 'Hide performance' : 'View performance'} variant="secondary" onPress={() => setTournamentId(tournament?.id === t.id ? null : t.id)} />{tournament?.id === t.id && <View style={{ marginTop: 12 }}>{performance.isLoading ? <StateMessage title="Loading standings…" /> : performance.isError ? <StateMessage title="Standings unavailable" detail={performance.error.message} onRetry={() => void performance.refetch()} /> : rows(performance.data ?? [])}</View>}</Panel>)}
    </>}
  </Screen>;
}
