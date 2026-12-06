import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, router } from "expo-router";
import QRCode from "react-native-qrcode-svg";
import { useState } from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useAuth } from "@/lib/auth";
import { authedRequest } from "@/lib/api";
import {
  fetchTournaments,
  useMyRegistrations,
  usePendingPayment,
} from "@/lib/queries";
import {
  calculateRegistrationTotal,
  parseCheckout,
  parsePaymentSubmission,
  PendingPayment,
  RegistrationCheckout,
} from "@/lib/registration";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { TournamentCategory } from "@/lib/types";

type PartnerDraft = { name: string; email: string; mobile_number: string };
type CategoryDraft = {
  team_name: string;
  captain_index: number;
  partners: PartnerDraft[];
};
type PaidCheckout = Extract<RegistrationCheckout, { confirmed: false }>;

const emptyPartner = (): PartnerDraft => ({ name: "", email: "", mobile_number: "" });
const inr = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

function validateSelection(
  categories: TournamentCategory[],
  selection: Record<number, CategoryDraft>,
  playerEmail: string,
): string | null {
  const chosen = categories.filter((category) => selection[category.id]);
  if (chosen.length === 0) return "Select at least one category.";
  if (chosen.length > 10) return "Select no more than 10 categories per order.";

  for (const category of chosen) {
    const choice = selection[category.id];
    if (category.team_size && !choice.team_name.trim()) {
      return `Enter a team name for ${category.name}.`;
    }
    if (choice.partners.length !== category.players_required - 1) {
      return `${category.name} requires ${category.players_required - 1} partner(s).`;
    }
    const emails = [playerEmail, ...choice.partners.map((partner) => partner.email.trim())]
      .map((email) => email.toLowerCase());
    if (emails.some((email) => !email) || emails.some((email) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      return `Enter a valid email address for each player in ${category.name}.`;
    }
    if (new Set(emails).size !== emails.length) {
      return `Each player in ${category.name} needs a different email address.`;
    }
    if (choice.partners.some((partner) => !partner.name.trim() || partner.mobile_number.replace(/\D/g, "").length < 8)) {
      return `Enter each partner's name and a valid mobile number for ${category.name}.`;
    }
    if (choice.captain_index < 0 || choice.captain_index >= category.players_required) {
      return `Choose a captain for ${category.name}.`;
    }
  }
  return null;
}

export default function RegisterTournamentScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, player } = useAuth();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Record<number, CategoryDraft>>({});
  const [checkout, setCheckout] = useState<PaidCheckout | null>(null);
  const [completed, setCompleted] = useState(false);
  const [submittedPayment, setSubmittedPayment] = useState<PendingPayment | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [upiError, setUpiError] = useState<string | null>(null);

  const eventQuery = useQuery({
    queryKey: ["tournaments", id],
    queryFn: async () => (await fetchTournaments()).find((event) => String(event.id) === id),
    enabled: Boolean(id),
  });
  const eventDetails = eventQuery.data;
  const myRegistrations = useMyRegistrations(status === "signedIn");
  const pendingQuery = usePendingPayment(id || "", status === "signedIn" && Boolean(id));
  const pendingPayment = submittedPayment ?? pendingQuery.data ?? null;

  const categories = eventDetails?.categories ?? [];
  const total = calculateRegistrationTotal(
    categories.filter((category) => Boolean(selected[category.id])),
    eventDetails?.day_min_fees ?? {},
  );

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (!eventDetails) throw new Error("Tournament details are not available.");
      const validationError = validateSelection(categories, selected, player?.email ?? "");
      if (validationError) throw new Error(validationError);
      const result = await authedRequest<unknown>(`/api/registrations/checkout/${eventDetails.id}`, {
        method: "POST",
        body: JSON.stringify({
          categories: categories
            .filter((category) => Boolean(selected[category.id]))
            .map((category) => {
              const choice = selected[category.id];
              return {
                category_id: category.id,
                team_name: choice.team_name.trim() || null,
                captain_index: choice.captain_index,
                partners: choice.partners.map((partner) => ({
                  name: partner.name.trim(),
                  email: partner.email.trim(),
                  mobile_number: partner.mobile_number.trim(),
                })),
              };
            }),
        }),
      });
      return parseCheckout(result);
    },
    retry: false,
    onSuccess: async (result) => {
      setFormError(null);
      if (result.confirmed) {
        setCompleted(true);
        await queryClient.invalidateQueries({ queryKey: ["my-registrations"] });
        await queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
        return;
      }
      setCheckout(result);
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : "Unable to start registration."),
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      if (!checkout) throw new Error("Payment details are no longer available.");
      const reference = paymentReference.trim();
      if (reference.length < 6 || reference.length > 80) {
        throw new Error("Enter a transaction reference between 6 and 80 characters.");
      }
      const result = parsePaymentSubmission(await authedRequest<unknown>("/api/registrations/submit-payment", {
        method: "POST",
        body: JSON.stringify({ registration_id: checkout.registration_id, payment_reference: reference }),
      }));
      if (result.registration_id !== checkout.registration_id) {
        throw new Error("The server returned a different registration. Refresh its status before continuing.");
      }
      return { registration_id: result.registration_id, amount: checkout.amount, payment_reference: reference.toUpperCase(), awaiting_review: true as const };
    },
    retry: false,
    onSuccess: async (pending) => {
      setFormError(null);
      setSubmittedPayment(pending);
      setCheckout(null);
      await queryClient.invalidateQueries({ queryKey: ["pending-payment", id] });
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : "Unable to submit the payment reference."),
  });

  const updateCategory = (categoryId: number, patch: Partial<CategoryDraft>) => {
    setSelected((current) => ({ ...current, [categoryId]: { ...current[categoryId], ...patch } }));
  };

  const toggleCategory = (category: TournamentCategory) => {
    setFormError(null);
    if (!selected[category.id] && Object.keys(selected).length >= 10) {
      setFormError("Select no more than 10 categories per order.");
      return;
    }
    setSelected((current) => {
      if (current[category.id]) {
        const next = { ...current };
        delete next[category.id];
        return next;
      }
      return {
        ...current,
        [category.id]: {
          team_name: "",
          captain_index: 0,
          partners: Array.from({ length: Math.max(category.players_required - 1, 0) }, emptyPartner),
        },
      };
    });
  };

  const updatePartner = (categoryId: number, partnerIndex: number, patch: Partial<PartnerDraft>) => {
    const partners = selected[categoryId].partners.map((partner, index) =>
      index === partnerIndex ? { ...partner, ...patch } : partner,
    );
    updateCategory(categoryId, { partners });
  };

  const openUpi = async () => {
    if (!checkout) return;
    setUpiError(null);
    try {
      await Linking.openURL(checkout.upi_uri);
    } catch {
      setUpiError("No compatible UPI app opened. Scan the QR code with another device, or use a UPI app that supports this payment link.");
    }
  };

  if (status === "loading") {
    return <Screen contentStyle={styles.content}><AppHeader /><Panel><Text style={styles.muted}>Checking your account…</Text></Panel></Screen>;
  }

  if (status !== "signedIn") {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader />
        <PageHeading title="Register for a tournament" subtitle="Sign in with a verified player account to continue." />
        <Panel><ActionButton title="SIGN IN" onPress={() => router.push(`/sign-in?next=${encodeURIComponent(`/tournament/${id}/register`)}`)} /></Panel>
      </Screen>
    );
  }

  if (eventQuery.isLoading) {
    return <Screen scroll contentStyle={styles.content}><AppHeader /><Panel><Text style={styles.muted}>Loading tournament…</Text></Panel></Screen>;
  }

  if (eventQuery.isError) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader />
        <Panel><StateMessage title="Tournament details unavailable" detail={eventQuery.error.message} onRetry={() => void eventQuery.refetch()} /></Panel>
      </Screen>
    );
  }

  if (!eventDetails) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader />
        <PageHeading title="Tournament registration" />
        <Panel><StateMessage title="Tournament details unavailable" detail="Return to the event list and open the tournament again." /></Panel>
      </Screen>
    );
  }

  if (pendingPayment) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader name={player?.first_name} />
        <PageHeading title="Payment submitted for review" subtitle="Your registration is not confirmed until TTCL verifies settlement." />
        <Panel style={styles.resultCard}>
          <Eyebrow>AWAITING ADMIN REVIEW</Eyebrow>
          <Text style={styles.resultText}>Registration TTCL-{pendingPayment.registration_id}</Text>
          <Text style={styles.body}>{inr(pendingPayment.amount)} · UPI reference {pendingPayment.payment_reference}</Text>
          <Text style={styles.notice}>A submitted reference or successful UPI app return is not proof of payment.</Text>
        </Panel>
        <ActionButton title="BACK TO EVENT" variant="secondary" onPress={() => router.replace(`/tournament/${id}`)} />
      </Screen>
    );
  }

  if (completed) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader name={player?.first_name} />
        <PageHeading title="You're registered" subtitle="Your free registration was confirmed by the server." />
        <Panel style={styles.resultCard}>
          <Eyebrow>REGISTRATION CONFIRMED</Eyebrow>
          <Text style={styles.body}>Your registration will appear in your profile and event records.</Text>
        </Panel>
        <ActionButton title="VIEW EVENTS" variant="secondary" onPress={() => router.replace("/(tabs)/tournaments")} />
      </Screen>
    );
  }

  if (checkout) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader name={player?.first_name} />
        <PageHeading title={checkout.event_name} subtitle="Complete payment in your UPI app, then submit the transaction reference." />
        <Panel style={styles.paymentCard}>
          <Text style={styles.amount}>{inr(checkout.amount)}</Text>
          <Text style={styles.body}>Pay to {checkout.merchant_vpa}</Text>
          <View style={styles.qrContainer}>
            <QRCode value={checkout.upi_uri} size={220} />
          </View>
          <ActionButton title="OPEN UPI APP" onPress={() => void openUpi()} />
          <Text style={styles.notice}>The app returning to TTCL does not confirm payment. The administrator verifies settlement separately.</Text>
          {upiError ? <Text accessibilityRole="alert" style={styles.error}>{upiError}</Text> : null}
        </Panel>
        <Panel style={styles.formCard}>
          <Eyebrow>UPI TRANSACTION REFERENCE / UTR</Eyebrow>
          <TextInput
            value={paymentReference}
            onChangeText={setPaymentReference}
            style={styles.input}
            placeholder="Enter the reference from your UPI app"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={80}
            accessibilityLabel="UPI transaction reference"
          />
          {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}
          <ActionButton
            title="SUBMIT PAYMENT REFERENCE"
            onPress={() => paymentMutation.mutate()}
            loading={paymentMutation.isPending}
            disabled={paymentReference.trim().length < 6}
          />
        </Panel>
        <ActionButton title="BACK TO CATEGORY SELECTION" variant="quiet" onPress={() => { setCheckout(null); setFormError(null); }} />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <PageHeading title={eventDetails?.title ?? "Tournament registration"} subtitle="Choose categories and enter every partner's details." />
      {myRegistrations.isLoading || pendingQuery.isLoading ? (
        <Panel><Text style={styles.muted}>Checking existing registrations…</Text></Panel>
      ) : myRegistrations.isError || pendingQuery.isError ? (
        <Panel>
          <StateMessage
            title="Registration status unavailable"
            detail={(myRegistrations.error ?? pendingQuery.error)?.message ?? "Refresh to check your current registration."}
            onRetry={() => { void myRegistrations.refetch(); void pendingQuery.refetch(); }}
          />
        </Panel>
      ) : eventDetails?.registration_status !== "upcoming" ? (
        <Panel><StateMessage title="Registration is closed" detail="Only upcoming tournaments accept registrations." /></Panel>
      ) : (
        <>
          {(eventDetails.categories ?? []).length === 0 ? (
            <Panel><StateMessage title="No categories are available" detail="This tournament does not have any categories open for registration." /></Panel>
          ) : [...(eventDetails.categories ?? [])]
            .sort((first, second) => first.day - second.day || first.id - second.id)
            .map((category, index, list) => {
              const choice = selected[category.id];
              const existing = myRegistrations.data?.find((registration) => registration.category_id === category.id);
              const minimum = eventDetails.day_min_fees?.[String(category.day)] ?? 0;
              const startsDay = index === 0 || list[index - 1].day !== category.day;
              return (
                <View key={category.id}>
                  {startsDay ? (
                    <View style={styles.dayHeading}>
                      <Eyebrow>DAY {category.day}</Eyebrow>
                      {minimum > 0 ? <Text style={styles.minimumNote}>First selected category: {inr(minimum)} minimum</Text> : null}
                    </View>
                  ) : null}
                  <Panel style={styles.categoryCard}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: Boolean(choice), disabled: Boolean(existing) }}
                      disabled={Boolean(existing)}
                      onPress={() => toggleCategory(category)}
                      style={styles.categoryHeader}
                    >
                      <View style={[styles.checkbox, choice && styles.checkboxSelected]}>
                        {choice ? <Text style={styles.checkmark}>✓</Text> : null}
                      </View>
                      <View style={styles.categoryCopy}>
                        <Text style={styles.categoryTitle}>{category.name}</Text>
                        <Text style={styles.categoryMeta}>{category.players_required > 1 ? `${category.players_required} players · ` : ""}{category.entry_fee ? inr(category.entry_fee) : "Free"}</Text>
                      </View>
                      {existing ? <Text style={styles.registered}>REGISTERED</Text> : null}
                    </Pressable>
                    {existing ? (
                      <Text style={styles.body}>{existing.team_name ? `${existing.team_name} · ` : ""}{existing.members.map((member) => `${member.name}${member.is_you ? " (you)" : ""}${member.is_captain ? " · captain" : ""}`).join(", ")}</Text>
                    ) : null}
                    {choice ? (
                      <View style={styles.categoryForm}>
                        {category.team_size ? (
                          <Field label="TEAM NAME" value={choice.team_name} onChangeText={(text) => updateCategory(category.id, { team_name: text })} />
                        ) : null}
                        {category.players_required > 1 ? (
                          <View style={styles.captainGroup}>
                            <Text style={styles.fieldLabel}>TEAM CAPTAIN</Text>
                            <CaptainChoice label={`Me — ${[player?.first_name, player?.last_name].filter(Boolean).join(" ")}`} selected={choice.captain_index === 0} onPress={() => updateCategory(category.id, { captain_index: 0 })} />
                            {choice.partners.map((partner, partnerIndex) => (
                              <CaptainChoice key={partnerIndex} label={partner.name.trim() || `Player ${partnerIndex + 2}`} selected={choice.captain_index === partnerIndex + 1} onPress={() => updateCategory(category.id, { captain_index: partnerIndex + 1 })} />
                            ))}
                          </View>
                        ) : null}
                        {choice.partners.map((partner, partnerIndex) => (
                          <View key={partnerIndex} style={styles.partner}>
                            <Text style={styles.partnerTitle}>PLAYER {partnerIndex + 2}</Text>
                            <Field label="NAME" value={partner.name} onChangeText={(text) => updatePartner(category.id, partnerIndex, { name: text })} autoCapitalize="words" />
                            <Field label="EMAIL" value={partner.email} onChangeText={(text) => updatePartner(category.id, partnerIndex, { email: text })} keyboardType="email-address" />
                            <Field label="MOBILE NUMBER" value={partner.mobile_number} onChangeText={(text) => updatePartner(category.id, partnerIndex, { mobile_number: text })} keyboardType="phone-pad" />
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </Panel>
                </View>
              );
            })}
          <Panel style={styles.totalCard}>
            <View style={styles.totalRow}><Text style={styles.body}>Estimated total</Text><Text style={styles.total}>{total ? inr(total) : "Free"}</Text></View>
            <Text style={styles.notice}>The server-calculated fee is authoritative. UPI payment remains pending until independently verified.</Text>
          </Panel>
          {formError ? <Text accessibilityRole="alert" style={styles.error}>{formError}</Text> : null}
          <ActionButton
            title={total ? "PROCEED TO UPI PAYMENT" : "CONFIRM FREE REGISTRATION"}
            onPress={() => { setFormError(null); checkoutMutation.mutate(); }}
            loading={checkoutMutation.isPending}
          />
        </>
      )}
    </Screen>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType = "default",
  autoCapitalize = "none",
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        style={styles.input}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        autoCorrect={false}
        accessibilityLabel={label}
      />
    </View>
  );
}

function CaptainChoice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={styles.captainChoice}>
      <View style={[styles.radio, selected && styles.radioSelected]} />
      <Text style={styles.captainLabel}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 38 },
  muted: { color: colors.textMuted, fontSize: 13 },
  body: { color: colors.textMuted, fontSize: 12, lineHeight: 19 },
  categoryCard: { gap: 12, marginBottom: 10, padding: 14 },
  categoryHeader: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 11 },
  checkbox: { width: 23, height: 23, borderRadius: 7, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  checkboxSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkmark: { color: colors.background, fontWeight: "900", fontSize: 14 },
  categoryCopy: { flex: 1, gap: 3 },
  categoryTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  categoryMeta: { color: colors.textMuted, fontSize: 11 },
  registered: { color: colors.success, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  dayHeading: { marginTop: 10, marginBottom: 9, gap: 5 },
  minimumNote: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
  categoryForm: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 6 },
  partner: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: 4, paddingTop: 12, gap: 4 },
  partnerTitle: { color: colors.accent, fontSize: 12, fontWeight: "900", letterSpacing: 1.2, marginBottom: 3 },
  field: { gap: 6, marginBottom: 8 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8 },
  input: { minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.backgroundAlt },
  captainGroup: { gap: 8, marginBottom: 8 },
  captainChoice: { minHeight: 38, flexDirection: "row", alignItems: "center", gap: 9 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: colors.textMuted },
  radioSelected: { borderWidth: 5, borderColor: colors.accent },
  captainLabel: { flex: 1, color: colors.text, fontSize: 11 },
  totalCard: { marginTop: 5, marginBottom: 14, gap: 9 },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  total: { color: colors.text, fontSize: 20, fontWeight: "900" },
  notice: { color: colors.warning, fontSize: 12, lineHeight: 17, marginTop: 6 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  resultCard: { gap: 10, marginBottom: 16 },
  resultText: { color: colors.text, fontSize: 18, fontWeight: "800" },
  paymentCard: { alignItems: "center", gap: 12, marginBottom: 12 },
  amount: { color: colors.text, fontSize: 30, fontWeight: "900" },
  qrContainer: { backgroundColor: "#FFFFFF", padding: 12, borderRadius: 12 },
  formCard: { gap: 12, marginBottom: 12 },
});
