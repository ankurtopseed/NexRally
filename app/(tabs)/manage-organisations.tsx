import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Redirect, router } from "expo-router";
import { CalendarDays, MapPin, Trash2 } from "lucide-react-native";
import { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { authedRequest, getApiBaseUrl } from "@/lib/api";
import { BackendEvent, imageUrl, mapEvent } from "@/lib/backend";
import { useAuth } from "@/lib/auth";
import { formatDateLabel } from "@/lib/format";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { canManageOrganisations } from "@/lib/workspaces";

type OrganisationAdmin = { id: number; email: string };

type ManagedOrganisation = {
  id: number;
  name: string;
  city: string | null;
  state: string | null;
  logo_url: string | null;
  admins: OrganisationAdmin[];
  player_count: number;
};

export default function ManageOrganisationsScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { status, player } = useAuth();
  const queryClient = useQueryClient();
  const isOrganisationAdmin = status === "signedIn" && canManageOrganisations(player);
  const superAdmin = player?.role === 'super_admin';
  const organisationsQuery = useQuery({
    queryKey: ["managed-organisations"],
    queryFn: () => authedRequest<ManagedOrganisation[]>("/api/organisations/manage"),
    enabled: isOrganisationAdmin,
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const organisations = organisationsQuery.data ?? [];
  const selected = organisations.find((organisation) => organisation.id === selectedId) ?? organisations[0] ?? null;
  const eventsQuery = useQuery({
    queryKey: ["managed-organisation-events", selected?.id],
    queryFn: async () => (await authedRequest<BackendEvent[]>(`/api/organisations/${selected!.id}/events`)).map(event => mapEvent(event, getApiBaseUrl())),
    enabled: isOrganisationAdmin && selected !== null,
  });
  const [details, setDetails] = useState<{ id: number; name: string; city: string; state: string } | null>(null);
  const [adminEmail, setAdminEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const draft = details?.id === selected?.id ? details : selected
    ? { id: selected.id, name: selected.name, city: selected.city ?? "", state: selected.state ?? "" }
    : null;

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["managed-organisations"] });
  };
  const updateMutation = useMutation({
    mutationFn: () => {
      if (!selected || !draft?.name.trim()) throw new Error("Enter the organisation name.");
      const body = new FormData();
      body.append("name", draft.name.trim());
      body.append("city", draft.city.trim());
      body.append("state", draft.state.trim());
      return authedRequest<ManagedOrganisation>(`/api/organisations/${selected.id}`, { method: "PUT", body });
    },
    retry: false,
    onSuccess: async () => {
      setNotice("Organisation details updated.");
      setDetails(null);
      await refresh();
    },
  });
  const addAdminMutation = useMutation({
    mutationFn: () => {
      if (!selected) throw new Error("Select an organisation first.");
      const email = adminEmail.trim();
      if (!email) throw new Error("Enter the administrator's email.");
      return authedRequest<ManagedOrganisation>(`/api/organisations/${selected.id}/admins`, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
    },
    retry: false,
    onSuccess: async () => {
      setNotice("Organisation administrator assigned.");
      setAdminEmail("");
      await refresh();
    },
  });
  const removeAdminMutation = useMutation({
    mutationFn: (admin: OrganisationAdmin) => {
      if (!selected) throw new Error("Select an organisation first.");
      return authedRequest(`/api/organisations/${selected.id}/admins/${admin.id}`, { method: "DELETE" });
    },
    retry: false,
    onSuccess: async (_result, admin) => {
      setNotice(`${admin.email} removed as an organisation administrator.`);
      await refresh();
    },
  });

  if (status === "loading") return null;
  // Web equivalent: /admin/organisations requires sign-in, then redirects
  // accounts that are not organisation admins to "/".
  if (status !== "signedIn") return <Redirect href="/sign-in" />;
  if (!isOrganisationAdmin) return <Redirect href="/(tabs)/profile" />;

  const confirmAdminRemoval = (admin: OrganisationAdmin) => {
    const remove = () => removeAdminMutation.mutate(admin);
    if (Platform.OS === "web") {
      if (globalThis.confirm(`Remove ${admin.email} as an administrator of ${selected?.name}?`)) remove();
    } else {
      Alert.alert("Remove administrator?", `${admin.email} will lose management access to ${selected?.name}.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: remove },
      ]);
    }
  };
  const mutationError = updateMutation.error ?? addAdminMutation.error ?? removeAdminMutation.error;

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <PageHeading title="Organisations" subtitle="Manage your organisation's details, administrators and tournaments." />
      <ActionButton title="OPEN ORGANISATION WORKSPACE" onPress={() => router.push({ pathname: "/workspace", params: { module: "organisations" } })} />
      <ActionButton title="MINI TOURNAMENTS" variant="secondary" onPress={() => router.push("/(tabs)/mini-tournaments")} />
      {organisationsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading your organisations…</Text></Panel> :
        organisationsQuery.isError ? <Panel><StateMessage title="Organisations unavailable" detail={organisationsQuery.error.message} onRetry={() => void organisationsQuery.refetch()} /></Panel> :
          !organisations.length ? <Panel><StateMessage title="No organisations assigned" detail="You are not assigned as the administrator of any organisation yet." /></Panel> : (
            <>
              {organisations.length > 1 ? (
                <View style={styles.selector}>
                  {organisations.map((organisation) => (
                    <Pressable key={organisation.id} accessibilityRole="button"
                      onPress={() => { setSelectedId(organisation.id); setDetails(null); setNotice(null); }}
                      style={[styles.selectorItem, organisation.id === selected?.id && styles.selectorItemActive]}>
                      <Text style={[styles.selectorLabel, organisation.id === selected?.id && styles.selectorLabelActive]}>{organisation.name}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {selected ? (
                <>
                  <Panel style={styles.panel}>
                    <View style={styles.identity}>
                      {selected.logo_url ? (
                        <Image source={{ uri: imageUrl(selected.logo_url, getApiBaseUrl()) ?? undefined }} contentFit="cover" style={styles.logo} accessibilityLabel={`${selected.name} logo`} />
                      ) : <View style={[styles.logo, styles.logoFallback]}><Text style={styles.logoInitial}>{selected.name.charAt(0).toUpperCase()}</Text></View>}
                      <View style={styles.identityDetails}>
                        <Text style={styles.name}>{selected.name}</Text>
                        <Text style={styles.muted}>{selected.player_count} players</Text>
                      </View>
                    </View>
                    {superAdmin && <>
                    <Text style={styles.fieldLabel}>ORGANISATION NAME</Text>
                    <TextInput value={draft?.name ?? ""} onChangeText={(name) => setDetails({ ...(draft ?? { id: selected.id, city: "", state: "" }), name })} maxLength={180} style={styles.input} placeholder="Organisation name" placeholderTextColor={colors.placeholder} accessibilityLabel="Organisation name" />
                    <Text style={styles.fieldLabel}>CITY</Text>
                    <TextInput value={draft?.city ?? ""} onChangeText={(city) => setDetails({ ...(draft ?? { id: selected.id, name: "", state: "" }), city })} maxLength={120} style={styles.input} placeholder="City" placeholderTextColor={colors.placeholder} accessibilityLabel="City" />
                    <Text style={styles.fieldLabel}>STATE</Text>
                    <TextInput value={draft?.state ?? ""} onChangeText={(state) => setDetails({ ...(draft ?? { id: selected.id, name: "", city: "" }), state })} maxLength={120} style={styles.input} placeholder="State" placeholderTextColor={colors.placeholder} accessibilityLabel="State" />
                    <ActionButton title="SAVE DETAILS" onPress={() => updateMutation.mutate()} loading={updateMutation.isPending} disabled={!draft?.name.trim()} />
                    </>}
                  </Panel>
                  {superAdmin && <Panel style={styles.panel}>
                    <Eyebrow>ADMINISTRATORS</Eyebrow>
                    {selected.admins.map((admin) => (
                      <View key={admin.id} style={styles.adminRow}>
                        <Text style={styles.adminEmail}>{admin.email}</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${admin.email}`} onPress={() => confirmAdminRemoval(admin)} hitSlop={8}>
                          <Trash2 size={16} color={colors.danger} />
                        </Pressable>
                      </View>
                    ))}
                    <Text style={styles.fieldLabel}>ADD AN ADMINISTRATOR</Text>
                    <TextInput value={adminEmail} onChangeText={setAdminEmail} autoCapitalize="none" keyboardType="email-address" maxLength={254} style={styles.input} placeholder="admin@example.com" placeholderTextColor={colors.placeholder} accessibilityLabel="Administrator email" />
                    <ActionButton title="ASSIGN ADMINISTRATOR" onPress={() => addAdminMutation.mutate()} loading={addAdminMutation.isPending} disabled={!adminEmail.trim()} />
                  </Panel>}
                  <Panel style={styles.panel}>
                    <Eyebrow>TOURNAMENTS</Eyebrow>
                    {eventsQuery.isLoading ? <Text style={styles.muted}>Loading tournaments…</Text> :
                      eventsQuery.isError ? <StateMessage title="Tournaments unavailable" detail={eventsQuery.error.message} onRetry={() => void eventsQuery.refetch()} /> :
                        eventsQuery.data?.length ? eventsQuery.data.map((event) => (
                          <Pressable key={event.id} accessibilityRole="button" style={styles.eventRow} onPress={() => router.push(`/tournament/${event.id}`)}>
                            <Text style={styles.eventName}>{event.title}</Text>
                            <View style={styles.eventMeta}>
                              {event.start_date ? <View style={styles.eventMetaItem}><CalendarDays size={12} color={colors.accent} /><Text style={styles.muted}>{formatDateLabel(event.start_date)}</Text></View> : null}
                              {event.venue || event.location ? <View style={styles.eventMetaItem}><MapPin size={12} color={colors.accent} /><Text style={styles.muted}>{event.venue ?? event.location}</Text></View> : null}
                            </View>
                          </Pressable>
                        )) : <Text style={styles.muted}>No tournaments are assigned to this organisation yet. Use the organisation workspace to create a tournament.</Text>}
                  </Panel>
                </>
              ) : null}
            </>
          )}
      {mutationError ? <Text accessibilityRole="alert" style={styles.error}>{mutationError.message}</Text> : null}
      {notice ? <Text accessibilityRole="status" style={styles.success}>{notice}</Text> : null}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  panel: { gap: 12, marginBottom: 12 },
  selector: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  selectorItem: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.backgroundAlt },
  selectorItemActive: { borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
  selectorLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "700" },
  selectorLabelActive: { color: colors.accent },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityDetails: { flex: 1, gap: 4 },
  logo: { width: 48, height: 48, borderRadius: 13, backgroundColor: colors.backgroundAlt },
  logoFallback: { alignItems: "center", justifyContent: "center" },
  logoInitial: { color: colors.accent, fontSize: 18, fontWeight: "900" },
  name: { color: colors.text, fontSize: 15, fontWeight: "800" },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.backgroundAlt },
  adminRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 6 },
  adminEmail: { color: colors.text, fontSize: 12, flex: 1 },
  eventRow: { gap: 6, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  eventName: { color: colors.text, fontSize: 13, fontWeight: "700" },
  eventMeta: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  eventMetaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginVertical: 8 },
  success: { color: colors.success, fontSize: 12, lineHeight: 18, marginVertical: 8 },
});
