import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { Camera, LogOut, Pencil, Save, UserRound } from "lucide-react-native";
import QRCode from "react-native-qrcode-svg";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { Eyebrow, PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { useAuth } from "@/lib/auth";
import { authedRequest } from "@/lib/api";
import { formatRoleLabel } from "@/lib/format";
import { useMyRegistrations, useMyTickets, usePlayer, usePlayerQr } from "@/lib/queries";
import { MyRegistration, MyTicket } from "@/lib/registration";
import { radius, ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type ProfileDraft = {
  first_name?: string;
  last_name?: string;
  organization?: string;
  city?: string;
  state?: string;
  mobile_number?: string;
};

type PasswordDraft = {
  current: string;
  next: string;
  confirm: string;
};

export default function ProfileScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { status, signOut } = useAuth();
  const queryClient = useQueryClient();
  const query = usePlayer(status === "signedIn");
  const playerQrQuery = usePlayerQr(status === "signedIn" && query.data?.is_verified === true);
  const registrationsQuery = useMyRegistrations(status === "signedIn");
  const ticketsQuery = useMyTickets(status === "signedIn");
  const player = query.data;
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>({});
  const [passwordDraft, setPasswordDraft] = useState<PasswordDraft>({ current: "", next: "", confirm: "" });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);

  useEffect(() => {
    if (player) {
      setDraft({
        first_name: player.first_name ?? "",
        last_name: player.last_name ?? "",
        organization: player.organization ?? "",
        city: player.city ?? "",
        state: player.state ?? "",
        mobile_number: player.mobile_number ?? "",
      });
    }
  }, [player]);

  const saveMutation = useMutation({
    mutationFn: (data: ProfileDraft) => authedRequest("/api/players/me", {
      method: "PUT",
      body: JSON.stringify({
        first_name: data.first_name,
        last_name: data.last_name,
        mobile_number: data.mobile_number,
        organisation_name: data.organization,
        city: data.city,
        state: data.state,
        date_of_birth: player?.date_of_birth ?? null,
        gender: player?.gender ?? null,
        forehand_rubber: player?.forehand_rubber ?? null,
        backhand_rubber: player?.backhand_rubber ?? null,
        blade: player?.blade ?? null,
      }),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["player", "me"] });
      setEditing(false);
      setMessage("Profile updated.");
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (asset: ImagePicker.ImagePickerAsset) => {
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) throw new Error("Profile photos must be 5 MB or smaller.");
      const form = new FormData();
      if (Platform.OS === "web") {
        const response = await fetch(asset.uri);
        if (!response.ok) throw new Error("Unable to read the selected image.");
        const file = await response.blob();
        form.append("profile_photo", file, asset.fileName || "profile-photo.jpg");
      } else {
        form.append("profile_photo", { uri: asset.uri, name: asset.fileName || "profile-photo.jpg", type: asset.mimeType || "image/jpeg" } as unknown as Blob);
      }
      await authedRequest("/api/players/me/photo", { method: "POST", body: form });
      return asset.uri;
    },
    onSuccess: async (uri) => {
      setPhoto(uri);
      setMessage("Profile photo updated.");
      await queryClient.invalidateQueries({ queryKey: ["player", "me"] });
    },
  });
  const rotateQrMutation = useMutation({
    mutationFn: () => authedRequest<{ code: string }>("/api/players/me/qr/rotate", { method: "POST" }),
    onSuccess: async (qr) => {
      queryClient.setQueryData(["player-qr"], qr);
    },
  });
  const passwordMutation = useMutation({
    mutationFn: () => {
      if (passwordDraft.next.length < 3 || passwordDraft.next.length > 128) {
        throw new Error("Use a new password between 3 and 128 characters.");
      }
      if (passwordDraft.next !== passwordDraft.confirm) throw new Error("New passwords do not match.");
      return authedRequest("/api/auth/password", {
        method: "PUT",
        body: JSON.stringify({ current_password: passwordDraft.current, new_password: passwordDraft.next }),
      });
    },
    onSuccess: () => {
      setPasswordDraft({ current: "", next: "", confirm: "" });
      setPasswordError(null);
      setPasswordMessage("Password changed successfully.");
    },
    onError: (error) => {
      setPasswordMessage(null);
      setPasswordError(error instanceof Error ? error.message : "Unable to change your password.");
    },
  });

  const selectPhoto = async (source: "camera" | "library") => {
    setMessage(null);
    const permission = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setMessage(source === "camera"
        ? "Allow camera access in device settings to take a profile photo."
        : "Allow photo library access in device settings to choose a profile photo.");
      return;
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82,
    };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result.canceled) uploadMutation.mutate(result.assets[0]);
  };

  const choosePhoto = () => Alert.alert("Profile photo", "Choose how to add a profile photo.", [
    { text: "Take a photo", onPress: () => { void selectPhoto("camera"); } },
    { text: "Choose from library", onPress: () => { void selectPhoto("library"); } },
    { text: "Cancel", style: "cancel" },
  ]);
  const confirmQrRotation = () => {
    const rotate = () => rotateQrMutation.mutate();
    if (Platform.OS === "web") {
      if (globalThis.confirm("Replace your player QR? The current code will stop working.")) rotate();
      return;
    }
    Alert.alert("Replace player QR?", "The current code will stop working immediately.", [
      { text: "Cancel", style: "cancel" },
      { text: "Replace", style: "destructive", onPress: rotate },
    ]);
  };
  const doSignOut = () => {
    void signOut().catch((reason: unknown) => {
      const message = reason instanceof Error ? reason.message : "Please try again.";
      if (Platform.OS === "web") setMessage(message);
      else Alert.alert("Unable to sign out", message);
    });
  };
  const confirmSignOut = () => {
    if (Platform.OS === "web") {
      if (globalThis.confirm("Sign out?")) doSignOut();
      return;
    }
    Alert.alert("Sign out?", "You'll need to sign in again to access your league profile.", [
    { text: "Cancel", style: "cancel" },
    {
      text: "Sign out",
      style: "destructive",
      onPress: () => {
        doSignOut();
      },
    },
    ]);
  };
  const fullName = [player?.first_name, player?.last_name].filter(Boolean).join(" ") || player?.name || "TTCL Player";

  if (status !== "signedIn") {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader />
        <PageHeading title="Your profile" subtitle="Sign in to view and manage your player profile." />
        <Panel><ActionButton title="SIGN IN" onPress={() => router.push("/sign-in")} /></Panel>
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <PageHeading title="Your profile" subtitle="Your player identity, all in one place." />
      {query.isLoading ? <Panel><Text style={styles.muted}>Loading your player profile…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Profile unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          player ? (
            <>
              <Panel style={styles.profileCard}>
                <View style={styles.avatarWrap}>
                  {photo || player.profile_photo_url ? (
                    <Image source={{ uri: photo || player.profile_photo_url! }} style={styles.avatar} contentFit="cover" />
                  ) : <View style={styles.avatarFallback}><UserRound size={30} color={colors.accent} /></View>}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Change profile photo"
                    style={styles.camera}
                    onPress={choosePhoto}
                    disabled={uploadMutation.isPending}
                  >
                    <Camera size={14} color={colors.background} />
                  </Pressable>
                </View>
                <View style={styles.playerIdentity}>
                  <Eyebrow>
                    {player.role && player.role !== "user"
                      ? formatRoleLabel(player.role, player.custom_role?.name).toUpperCase()
                      : player.player_category?.toUpperCase() || "TTCL PLAYER"}
                  </Eyebrow>
                  <Text style={styles.fullName}>{fullName}</Text>
                  <Text style={styles.email}>{player.email || "Email not available"}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={editing ? "Save profile" : "Edit profile"} style={styles.editIcon} onPress={() => editing ? saveMutation.mutate(draft) : setEditing(true)}>
                  {editing ? <Save size={17} color={colors.accent} /> : <Pencil size={17} color={colors.accent} />}
                </Pressable>
              </Panel>
              {editing ? (
                <Panel style={styles.details}>
                  <Text style={styles.sectionTitle}>EDIT PLAYER DETAILS</Text>
                  {(["first_name", "last_name", "mobile_number", "city", "state"] as const).map((field) => (
                    <View key={field} style={styles.field}>
                      <Text style={styles.fieldLabel}>{field.replace("_", " ").toUpperCase()}</Text>
                      <TextInput
                        value={draft[field] ?? ""}
                        onChangeText={(text) => setDraft((current) => ({ ...current, [field]: text }))}
                        autoCapitalize="words"
                        style={styles.input}
                        placeholder="Not provided"
                        placeholderTextColor={colors.placeholder}
                      />
                    </View>
                  ))}
                  <View style={styles.field}>
                    <Text style={styles.fieldLabel}>ORGANISATION MEMBERSHIP</Text>
                    <Text style={styles.muted}>{player.organization || "No primary organisation"} · Manage memberships from Organisations.</Text>
                  </View>
                  {saveMutation.error ? <Text style={styles.error}>{saveMutation.error.message}</Text> : null}
                  <ActionButton title="SAVE CHANGES" onPress={() => saveMutation.mutate(draft)} loading={saveMutation.isPending} />
                </Panel>
              ) : (
                <Panel style={styles.details}>
                  <Text style={styles.sectionTitle}>PLAYER DETAILS</Text>
                  <Detail label="ORGANIZATION" value={player.organization} />
                  <Detail label="LOCATION" value={[player.city, player.state].filter(Boolean).join(", ")} />
                  <Detail label="MOBILE NUMBER" value={player.mobile_number} last />
                </Panel>
              )}
            </>
          ) : <Panel><StateMessage title="Profile details not found" detail="Sign in again or contact the league administrator." /></Panel>}
      {status === "signedIn" ? (
        <>
          <Panel style={styles.activity}>
            <Text style={styles.sectionTitle}>CHANGE PASSWORD</Text>
            <TextInput
              value={passwordDraft.current}
              onChangeText={(current) => { setPasswordDraft((draftValue) => ({ ...draftValue, current })); setPasswordError(null); }}
              secureTextEntry
              autoComplete="current-password"
              maxLength={128}
              style={styles.input}
              placeholder="Current password"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Current password"
            />
            <TextInput
              value={passwordDraft.next}
              onChangeText={(next) => { setPasswordDraft((draftValue) => ({ ...draftValue, next })); setPasswordError(null); }}
              secureTextEntry
              autoComplete="new-password"
              maxLength={128}
              style={styles.input}
              placeholder="New password"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="New password"
            />
            <TextInput
              value={passwordDraft.confirm}
              onChangeText={(confirm) => { setPasswordDraft((draftValue) => ({ ...draftValue, confirm })); setPasswordError(null); }}
              secureTextEntry
              autoComplete="new-password"
              maxLength={128}
              style={styles.input}
              placeholder="Confirm new password"
              placeholderTextColor={colors.placeholder}
              accessibilityLabel="Confirm new password"
            />
            {passwordError ? <Text accessibilityRole="alert" style={styles.error}>{passwordError}</Text> : null}
            {passwordMessage ? <Text accessibilityRole="status" style={styles.success}>{passwordMessage}</Text> : null}
            <ActionButton title="UPDATE PASSWORD" onPress={() => passwordMutation.mutate()} loading={passwordMutation.isPending} />
          </Panel>
          {player?.is_verified ? (
            <Panel style={styles.activity}>
              <Text style={styles.sectionTitle}>PLAYER ID QR</Text>
              <Text style={styles.muted}>Show this code to league staff when asked to identify your player profile.</Text>
              {playerQrQuery.isLoading ? <Text style={styles.muted}>Loading your secure QR…</Text> :
                playerQrQuery.isError ? <StateMessage title="Player QR unavailable" detail={playerQrQuery.error.message} onRetry={() => void playerQrQuery.refetch()} /> :
                  playerQrQuery.data ? <View style={styles.playerQr}>
                    <View style={styles.qrCode}><QRCode value={playerQrQuery.data.code} size={160} /></View>
                    <ActionButton title="REPLACE QR" onPress={confirmQrRotation} loading={rotateQrMutation.isPending} />
                    {rotateQrMutation.error ? <Text accessibilityRole="alert" style={styles.error}>{rotateQrMutation.error.message}</Text> : null}
                  </View> : null}
            </Panel>
          ) : null}
          <Panel style={styles.activity}>
            <Text style={styles.sectionTitle}>MY TOURNAMENTS</Text>
            <ActionButton title="MINI TOURNAMENT PERFORMANCE" variant="secondary" onPress={() => router.push("/(tabs)/mini-tournaments")} />
            {registrationsQuery.isLoading ? <Text style={styles.muted}>Loading registrations…</Text> :
              registrationsQuery.isError ? <StateMessage title="Registrations unavailable" detail={registrationsQuery.error.message} onRetry={() => void registrationsQuery.refetch()} /> :
                registrationsQuery.data?.length ? registrationsQuery.data.map((registration) => (
                  <RegistrationRow key={registration.id} registration={registration} />
                )) : <Text style={styles.muted}>Confirmed tournament registrations will appear here.</Text>}
          </Panel>
          <Panel style={styles.activity}>
            <Text style={styles.sectionTitle}>TICKETS & FOOD COUPONS</Text>
            {ticketsQuery.isLoading ? <Text style={styles.muted}>Loading tickets…</Text> :
              ticketsQuery.isError ? <StateMessage title="Tickets unavailable" detail={ticketsQuery.error.message} onRetry={() => void ticketsQuery.refetch()} /> :
                ticketsQuery.data?.length ? ticketsQuery.data.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />) :
                  <Text style={styles.muted}>Paid, confirmed attendee passes will appear here.</Text>}
          </Panel>
        </>
      ) : null}
      {message ? <Text style={message.startsWith("Profile") ? styles.success : styles.error}>{message}</Text> : null}
      {uploadMutation.error ? <Text style={styles.error}>{uploadMutation.error.message}</Text> : null}
      <Pressable style={styles.renewLink} onPress={() => router.push("/organisation-package")} accessibilityRole="button">
        <Text style={styles.renewLinkText}>REGISTER OR RENEW AN ORGANISATION</Text>
      </Pressable>
      <ActionButton title="PRIVACY POLICY" variant="quiet" onPress={() => router.push({ pathname: "/workspace", params: { module: "privacy" } })} />
      <ActionButton title="TERMS OF USE" variant="quiet" onPress={() => router.push({ pathname: "/workspace", params: { module: "terms" } })} />
      <Pressable style={styles.signOut} onPress={confirmSignOut} accessibilityRole="button">
        <LogOut size={17} color={colors.danger} />
        <Text style={styles.signOutText}>SIGN OUT</Text>
      </Pressable>
    </Screen>
  );
}

function RegistrationRow({ registration }: { registration: MyRegistration }) {
  const styles = useThemedStyles(createStyles);
  const players = registration.members.map((member) =>
    `${member.name}${member.is_you ? " (you)" : ""}${member.is_captain ? " · captain" : ""}`,
  ).join(", ");
  return (
    <View style={styles.activityRow}>
      <Text style={styles.activityTitle}>{registration.event_name}</Text>
      <Text style={styles.muted}>{registration.category_name}{registration.team_name ? ` · ${registration.team_name}` : ""}</Text>
      {players ? <Text style={styles.muted}>{players}</Text> : null}
      {!registration.paid_by_you ? <Text style={styles.muted}>Paid by another team member</Text> : null}
    </View>
  );
}

function TicketCard({ ticket }: { ticket: MyTicket }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.ticketCard}>
      <Text style={styles.activityTitle}>{ticket.event_name}</Text>
      <Text style={styles.muted}>{ticket.name}</Text>
      <Text style={styles.ticketStatus}>
        {ticket.checked_in ? "CHECKED IN" : "NOT CHECKED IN"}
        {ticket.coupon_redeemed ? " · COUPON REDEEMED" : ""}
      </Text>
      <View style={styles.qrRow}>
        <TicketCode label="ATTENDEE PASS" value={ticket.ticket_qr_code} />
        {ticket.coupon_qr_code ? <TicketCode label="FOOD COUPON" value={ticket.coupon_qr_code} /> : null}
      </View>
    </View>
  );
}

function TicketCode({ label, value }: { label: string; value: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.qrCode}>
      <QRCode value={value} size={132} />
      <Text style={styles.qrLabel}>{label}</Text>
    </View>
  );
}

function Detail({ label, value, last = false }: { label: string; value?: string | null; last?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.detailRow, !last && styles.detailBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || "Not provided"}</Text>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  profileCard: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, marginBottom: 12 },
  avatarWrap: { position: "relative" },
  avatar: { width: 65, height: 65, borderRadius: 33, backgroundColor: colors.backgroundAlt },
  avatarFallback: { width: 65, height: 65, borderRadius: 33, backgroundColor: colors.accentFaint, alignItems: "center", justifyContent: "center" },
  camera: { position: "absolute", bottom: -2, right: -3, width: 25, height: 25, borderRadius: 13, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.surface },
  playerIdentity: { flex: 1, gap: 4 },
  fullName: { color: colors.text, fontSize: 16, fontWeight: "800" },
  email: { color: colors.textMuted, fontSize: 10 },
  editIcon: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  details: { paddingHorizontal: 16, paddingVertical: 16 },
  activity: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 16 },
  activityRow: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 5 },
  activityTitle: { color: colors.text, fontSize: 13, fontWeight: "800" },
  ticketCard: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 7 },
  ticketStatus: { color: colors.accent, fontSize: 12, fontWeight: "900", letterSpacing: 0.8 },
  qrRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 14, marginTop: 8 },
  qrCode: { alignItems: "center", gap: 7, backgroundColor: "#FFFFFF", padding: 10, borderRadius: 12 },
  playerQr: { alignItems: "center", gap: 12, marginTop: 12 },
  qrLabel: { color: "#10243A", fontSize: 12, fontWeight: "900", letterSpacing: 0.7 },
  sectionTitle: { color: colors.text, fontSize: 12, fontWeight: "900", letterSpacing: 1.4, marginBottom: 5 },
  detailRow: { minHeight: 49, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  detailBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  detailLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 0.8, fontWeight: "800" },
  detailValue: { color: colors.text, fontSize: 12, fontWeight: "600", flexShrink: 1, textAlign: "right" },
  field: { marginVertical: 7 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8, marginBottom: 5 },
  input: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.backgroundAlt },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginVertical: 9 },
  success: { color: colors.success, fontSize: 12, marginTop: 12 },
  renewLink: { marginTop: 18, minHeight: 44, alignItems: "center", justifyContent: "center" },
  renewLinkText: { color: colors.accent, fontSize: 12, letterSpacing: 1.2, fontWeight: "800" },
  signOut: { marginTop: 22, minHeight: 50, borderRadius: radius.medium, borderWidth: 1, borderColor: colors.dangerBorder, backgroundColor: colors.dangerSoft, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9 },
  signOutText: { color: colors.danger, fontSize: 12, letterSpacing: 1.5, fontWeight: "900" },
  muted: { color: colors.textMuted, fontSize: 12 },
});
