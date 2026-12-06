import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { authedRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useMyOrganisationPackage } from "@/lib/queries";
import { OrganisationPackageOrder } from "@/lib/types";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type OrderDraft = { name: string; city: string; state: string };

export default function OrganisationPackageScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { status, player } = useAuth();
  const queryClient = useQueryClient();
  const query = useMyOrganisationPackage(status === "signedIn" && player?.is_verified === true);
  const [draft, setDraft] = useState<OrderDraft>({ name: player?.company_name ?? "", city: player?.city ?? "", state: player?.state ?? "" });
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const order = query.data;
  const createMutation = useMutation({
    mutationFn: () => {
      if (!draft.name.trim()) throw new Error("Enter an organisation or business name.");
      return authedRequest<OrganisationPackageOrder>("/api/organisations/package-orders", {
        method: "POST",
        body: JSON.stringify({ name: draft.name.trim(), city: draft.city.trim(), state: draft.state.trim() }),
      });
    },
    retry: false,
    onSuccess: async (created) => {
      setError(null);
      setNotice(null);
      queryClient.setQueryData(["organisation-package-order"], created);
      await queryClient.invalidateQueries({ queryKey: ["organisation-package-order"] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : "Unable to start an organisation package order."),
  });
  const paymentMutation = useMutation({
    mutationFn: () => {
      if (!order) throw new Error("No package order is available.");
      const cleanReference = reference.trim().toUpperCase();
      if (cleanReference.length < 6 || cleanReference.length > 80) {
        throw new Error("Enter a transaction reference between 6 and 80 characters.");
      }
      return authedRequest<{ submitted: boolean; awaiting_review: boolean; order_id: number }>("/api/organisations/package-orders/submit-payment", {
        method: "POST",
        body: JSON.stringify({ order_id: order.id, payment_reference: cleanReference }),
      });
    },
    retry: false,
    onSuccess: async () => {
      setError(null);
      setNotice("Payment reference submitted. The package is not active until TTCL verifies settlement.");
      setReference("");
      await queryClient.invalidateQueries({ queryKey: ["organisation-package-order"] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : "Unable to submit the payment reference."),
  });
  const openUpi = async () => {
    if (!order?.upi_uri) return;
    setError(null);
    try {
      await Linking.openURL(order.upi_uri);
    } catch {
      setError("No compatible UPI app opened. Scan the payment QR with another device or use a compatible UPI app.");
    }
  };
  const canApply = status === "signedIn" && player?.is_verified === true;
  const pendingWithReference = order?.status === "pending" && Boolean(order.payment_reference);

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <Pressable style={styles.back} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} accessibilityRole="button">
        <ArrowLeft size={15} color={colors.accent} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>
      <PageHeading title="Organisation package" subtitle="Apply for a TTCL organisation package and track its payment review." />
      {status === "signedOut" ? (
        <Panel style={styles.panel}>
          <Text style={styles.body}>Create a player account or sign in before purchasing the annual organisation package.</Text>
          <ActionButton title="SIGN IN" onPress={() => router.push("/sign-in")} />
          <ActionButton title="CREATE PLAYER ACCOUNT" variant="secondary" onPress={() => router.push("/sign-up")} />
        </Panel>
      ) : status === "signedIn" && !canApply ? (
        <Panel><Text style={styles.body}>Verify your email first. Verify your account before purchasing the organisation package.</Text></Panel>
      ) : null}
      {canApply && query.isLoading ? <Panel><Text style={styles.body}>Checking your package order…</Text></Panel> : null}
      {canApply && query.isError ? <Panel><StateMessage title="Package order unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> : null}
      {canApply && !query.isLoading && !query.isError && order?.status === "paid" ? (
        <Panel style={styles.panel}>
          <Text style={styles.statusPaid}>PACKAGE ACTIVE</Text>
          <Text style={styles.title}>{order.organisation_name}</Text>
          <Text style={styles.body}>{order.subscription_expires_at ? `Subscription expires ${new Date(order.subscription_expires_at).toLocaleDateString()}.` : "Your package payment has been confirmed."}</Text>
        </Panel>
      ) : null}
      {canApply && !query.isLoading && !query.isError && order?.status === "pending" ? (
        <Panel style={styles.panel}>
          <Text style={styles.statusPending}>{pendingWithReference ? "AWAITING TTCL PAYMENT REVIEW" : "PAYMENT REQUIRED"}</Text>
          <Text style={styles.title}>{order.organisation_name}</Text>
          <Text style={styles.body}>Server-calculated package amount: ₹{order.amount.toLocaleString("en-IN")}.</Text>
          {pendingWithReference ? (
            <Text style={styles.body}>Reference {order.payment_reference} was submitted. A submitted reference is not proof of settlement.</Text>
          ) : order.upi_uri ? (
            <>
              <View style={styles.qr}><QRCode value={order.upi_uri} size={180} /></View>
              <ActionButton title="OPEN UPI APP" onPress={() => void openUpi()} variant="secondary" />
              <Text style={styles.fieldLabel}>TRANSACTION REFERENCE</Text>
              <TextInput value={reference} onChangeText={setReference} autoCapitalize="characters" maxLength={80} style={styles.input} placeholder="UPI transaction ID" placeholderTextColor={colors.placeholder} accessibilityLabel="UPI transaction reference" />
              <ActionButton title="SUBMIT FOR REVIEW" onPress={() => paymentMutation.mutate()} loading={paymentMutation.isPending} disabled={reference.trim().length < 6} />
            </>
          ) : <Text style={styles.body}>UPI payments are not configured. Contact the league before making a payment.</Text>}
        </Panel>
      ) : null}
      {canApply && !query.isLoading && !query.isError && (!order || order.status === "rejected") ? (
        <Panel style={styles.panel}>
          <Text style={styles.body}>{order?.status === "rejected" ? "The previous package application was rejected. You may submit a new application." : "Create an order for a new organisation. Existing names are checked by TTCL before approval."}</Text>
          <Text style={styles.fieldLabel}>ORGANISATION / BUSINESS NAME</Text>
          <TextInput value={draft.name} onChangeText={(name) => setDraft((current) => ({ ...current, name }))} maxLength={180} style={styles.input} placeholder="Organisation name" placeholderTextColor={colors.placeholder} accessibilityLabel="Organisation or business name" />
          <Text style={styles.fieldLabel}>CITY</Text>
          <TextInput value={draft.city} onChangeText={(city) => setDraft((current) => ({ ...current, city }))} maxLength={120} style={styles.input} placeholder="City" placeholderTextColor={colors.placeholder} accessibilityLabel="City" />
          <Text style={styles.fieldLabel}>STATE</Text>
          <TextInput value={draft.state} onChangeText={(state) => setDraft((current) => ({ ...current, state }))} maxLength={120} style={styles.input} placeholder="State" placeholderTextColor={colors.placeholder} accessibilityLabel="State" />
          <ActionButton title="START PACKAGE ORDER" onPress={() => createMutation.mutate()} loading={createMutation.isPending} disabled={!draft.name.trim()} />
        </Panel>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {notice ? <Text accessibilityRole="status" style={styles.success}>{notice}</Text> : null}
      {order?.status === "rejected" ? <Pressable onPress={() => setNotice(null)} accessibilityRole="button"><Text style={styles.link}>Start a new order above</Text></Pressable> : null}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  back: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, alignSelf: "flex-start" },
  backText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  panel: { gap: 12, marginBottom: 12 },
  title: { color: colors.text, fontSize: 16, fontWeight: "800" },
  body: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  statusPaid: { color: colors.success, fontSize: 12, fontWeight: "900", letterSpacing: 1.1 },
  statusPending: { color: colors.warning, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  qr: { alignSelf: "center", backgroundColor: "#FFFFFF", padding: 12, borderRadius: 12 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.backgroundAlt },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginVertical: 8 },
  success: { color: colors.success, fontSize: 12, lineHeight: 18, marginVertical: 8 },
  link: { color: colors.accent, fontSize: 12, textAlign: "center", paddingVertical: 10 },
});
