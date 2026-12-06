import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Image } from "expo-image";
import { MapPin } from "lucide-react-native";
import { Redirect, router } from "expo-router";
import { Alert, Platform, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { authedRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { usePlayer, usePublicOrganisations } from "@/lib/queries";
import { OrganisationOption } from "@/lib/types";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type MembershipAction = { organisationId: number; join: boolean };

export default function OrganisationsScreen() {
  const styles = useThemedStyles(createStyles);
  const { status } = useAuth();
  const queryClient = useQueryClient();
  const organisationsQuery = usePublicOrganisations();
  const playerQuery = usePlayer(status === "signedIn");
  const mutation = useMutation({
    mutationFn: ({ organisationId, join }: MembershipAction) => authedRequest(
      `/api/organisations/${join ? "join" : "leave"}`,
      { method: "POST", body: JSON.stringify({ organisation_id: organisationId }) },
    ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["player", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["public-organisations"] });
    },
  });
  const memberships = playerQuery.data?.organisations ?? [];
  const isVerifiedPlayer = status === "signedIn" && playerQuery.data?.is_verified === true;
  // Web equivalent: /organisations/join requires a signed-in account and a
  // verified email before memberships can change.
  if (status === "loading") return null;
  if (status !== "signedIn") return <Redirect href="/sign-in" />;
  const requestMembershipChange = (organisationId: number, join: boolean) => {
    if (join) {
      mutation.mutate({ organisationId, join });
      return;
    }
    const leave = () => mutation.mutate({ organisationId, join: false });
    if (Platform.OS === "web") {
      if (globalThis.confirm("Leave this organisation? This may affect access to private events.")) leave();
    } else {
      Alert.alert("Leave organisation?", "This may affect your eligibility for private events.", [
        { text: "Cancel", style: "cancel" },
        { text: "Leave", style: "destructive", onPress: leave },
      ]);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader />
      <PageHeading title="Join an organisation" subtitle="Join your company's organisation to become eligible for its tournaments." />
      {playerQuery.isError ? (
        <Panel><StateMessage title="Memberships unavailable" detail={playerQuery.error.message} onRetry={() => void playerQuery.refetch()} /></Panel>
      ) : !playerQuery.isLoading && !isVerifiedPlayer ? (
        <Panel style={styles.notice}>
          <Text style={styles.noticeText}>Verify your email first. Verify your account before joining an organisation.</Text>
        </Panel>
      ) : null}
      {mutation.isError ? <Text accessibilityRole="alert" style={styles.error}>{mutation.error.message}</Text> : null}
      {organisationsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading active organisations…</Text></Panel> :
        organisationsQuery.isError ? <Panel><StateMessage title="Organisations unavailable" detail={organisationsQuery.error.message} onRetry={() => void organisationsQuery.refetch()} /></Panel> :
          organisationsQuery.data?.length ? organisationsQuery.data.map((organisation) => (
            <OrganisationCard
              key={organisation.id}
              organisation={organisation}
              isMember={memberships.some((membership) => membership.id === organisation.id)}
              canManageMembership={isVerifiedPlayer}
              busy={mutation.isPending && mutation.variables?.organisationId === organisation.id}
              onMembershipChange={(join) => requestMembershipChange(organisation.id, join)}
            />
          )) : <Panel style={styles.notice}>
            <StateMessage title="No active organisations" detail="No active organisations are available yet. Register your company and buy the annual package to get started." />
            <ActionButton title="REGISTER AN ORGANISATION" onPress={() => router.push("/organisation-package")} />
          </Panel>}
    </Screen>
  );
}

function OrganisationCard({ organisation, isMember, canManageMembership, busy, onMembershipChange }: {
  organisation: OrganisationOption;
  isMember: boolean;
  canManageMembership: boolean;
  busy: boolean;
  onMembershipChange: (join: boolean) => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const location = [organisation.city, organisation.state].filter(Boolean).join(", ");
  return (
    <Panel style={styles.card}>
      <View style={styles.identity}>
        {organisation.logo_url ? (
          <Image source={{ uri: organisation.logo_url }} contentFit="cover" style={styles.logo} accessibilityLabel={`${organisation.name} logo`} />
        ) : <View style={[styles.logo, styles.logoFallback]}><Text style={styles.logoInitial}>{organisation.name.charAt(0).toUpperCase()}</Text></View>}
        <View style={styles.details}>
          <Text style={styles.name}>{organisation.name}</Text>
          {location ? <View style={styles.location}><MapPin size={12} color={colors.accent} /><Text style={styles.locationText}>{location}</Text></View> : null}
        </View>
      </View>
      {canManageMembership ? (
        <ActionButton
          title={isMember ? "LEAVE ORGANISATION" : "JOIN ORGANISATION"}
          onPress={() => onMembershipChange(!isMember)}
          loading={busy}
          style={isMember ? styles.leaveButton : undefined}
        />
      ) : isMember ? <Text style={styles.memberLabel}>ACTIVE MEMBER</Text> : null}
    </Panel>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  notice: { gap: 12, marginBottom: 12 },
  noticeText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  card: { padding: 14, marginBottom: 11, gap: 13 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 13, backgroundColor: colors.backgroundAlt },
  logoFallback: { alignItems: "center", justifyContent: "center" },
  logoInitial: { color: colors.accent, fontSize: 18, fontWeight: "900" },
  details: { flex: 1, gap: 6 },
  name: { color: colors.text, fontSize: 14, fontWeight: "800" },
  location: { flexDirection: "row", alignItems: "center", gap: 5 },
  locationText: { color: colors.textMuted, fontSize: 10 },
  memberLabel: { color: colors.success, fontSize: 12, fontWeight: "900", letterSpacing: 1, paddingVertical: 11 },
  leaveButton: { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
  muted: { color: colors.textMuted, fontSize: 12 },
});
