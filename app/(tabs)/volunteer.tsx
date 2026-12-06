import { CameraView, useCameraPermissions } from "expo-camera";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { authedRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useVolunteerEvents, VolunteerEvent } from "@/lib/queries";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

type ScanAction = "check-in" | "redeem-coupon";
type ScanResult = {
  attendee_name: string;
  company?: string | null;
  checked_in_at?: string;
  already_checked_in?: boolean;
  coupon_redeemed?: boolean;
  coupon_qr_code?: string | null;
  redeemed_at?: string;
};

export default function VolunteerScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { status, player } = useAuth();
  const queryClient = useQueryClient();
  const canVolunteer = player?.role === "volunteer" || player?.role === "super_admin";
  const eventsQuery = useVolunteerEvents(canVolunteer);
  const [selectedEvent, setSelectedEvent] = useState<VolunteerEvent | null>(null);
  const activeEvent = selectedEvent
    ? eventsQuery.data?.find((event) => event.id === selectedEvent.id) ?? selectedEvent
    : null;
  const canCheckIn = activeEvent?.status === "ongoing" && activeEvent.attendance_status === "OPEN";
  const [action, setAction] = useState<ScanAction>("check-in");
  const [code, setCode] = useState("");
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const scanMutation = useMutation({
    mutationFn: ({ scanCode, scanAction }: { scanCode: string; scanAction: ScanAction }) => {
      if (!selectedEvent) throw new Error("Choose an assigned tournament first.");
      return authedRequest<ScanResult>(
        `/api/volunteers/events/${selectedEvent.id}/${scanAction}`,
        { method: "POST", body: JSON.stringify({ code: scanCode }) },
      );
    },
    onSuccess: async (result, variables) => {
      setCode("");
      setResultMessage(variables.scanAction === "check-in"
        ? `${result.attendee_name} ${result.already_checked_in ? "was already checked in." : "checked in successfully."}`
        : `Food coupon redeemed for ${result.attendee_name}.`);
      await queryClient.invalidateQueries({ queryKey: ["volunteer-events"] });
    },
  });

  const startScanner = async () => {
    if (action === "check-in" && !canCheckIn) return;
    setScannerError(null);
    setResultMessage(null);
    if (!permission?.granted) {
      const requested = await requestPermission();
      if (!requested.granted) {
        setScannerError("Camera access is required to scan QR codes. You can use manual lookup below.");
        return;
      }
    }
    setScannerActive(true);
  };

  const scan = (scanCode: string) => {
    if (!activeEvent || !scanCode.trim() || scanMutation.isPending || (action === "check-in" && !canCheckIn)) return;
    setScannerActive(false);
    setScannerError(null);
    setResultMessage(null);
    scanMutation.mutate({ scanCode: scanCode.trim(), scanAction: action });
  };

  if (status === "loading") return null;
  // Web equivalent: /volunteer redirects non-volunteers to "/" (which lands
  // signed-in users on their profile).
  if (!canVolunteer) {
    return <Redirect href={status === "signedIn" ? "/(tabs)/profile" : "/(tabs)/home"} />;
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <PageHeading title="Volunteer check-in" subtitle="Scan paid attendee passes or food coupons for your assigned events." />
      {eventsQuery.isLoading ? <Panel><Text style={styles.muted}>Loading your assigned tournaments…</Text></Panel> :
        eventsQuery.isError ? <Panel><StateMessage title="Assigned tournaments unavailable" detail={eventsQuery.error.message} onRetry={() => void eventsQuery.refetch()} /></Panel> :
          eventsQuery.data?.length ? (
            <View style={styles.eventList}>
              {eventsQuery.data.map((event) => (
                <Pressable key={event.id} onPress={() => { setSelectedEvent(event); setResultMessage(null); setScannerActive(false); }} accessibilityRole="button" accessibilityState={{ selected: selectedEvent?.id === event.id }}>
                  <Panel style={selectedEvent?.id === event.id ? { ...styles.eventCard, ...styles.selectedEvent } : styles.eventCard}>
                    <Text style={styles.eventName}>{event.name}</Text>
                    <Text style={styles.muted}>{event.attendance_count} / {event.attendee_count} checked in · {event.attendance_status}</Text>
                  </Panel>
                </Pressable>
              ))}
            </View>
          ) : <Panel><StateMessage title="No assigned tournaments" detail="A league administrator must assign you to an event before check-in." /></Panel>}

      {activeEvent ? (
        <Panel style={styles.scannerPanel}>
          <Text style={styles.sectionTitle}>{activeEvent.name}</Text>
          <View style={styles.actionSwitch}>
            {(["check-in", "redeem-coupon"] as const).map((value) => (
              <Pressable key={value} onPress={() => { setAction(value); setScannerActive(false); setResultMessage(null); }} accessibilityRole="radio" accessibilityState={{ checked: action === value }} style={[styles.actionOption, action === value && styles.actionOptionSelected]}>
                <Text style={[styles.actionLabel, action === value && styles.actionLabelSelected]}>{value === "check-in" ? "ATTENDEE CHECK-IN" : "REDEEM FOOD COUPON"}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.muted}>{action === "check-in"
            ? "Only confirmed paid registrations are eligible. Repeat scans are reported without changing attendance."
            : "Scan the food-coupon QR or the attendee's TTCL player QR. Coupons can be redeemed only once."}</Text>
          {action === "check-in" && !canCheckIn ? <Text style={styles.warning}>Attendance is not open for this tournament. Check-in is available only while it is ongoing and attendance is open.</Text> : null}
          {scannerActive ? (
            <View style={styles.cameraFrame}>
              <CameraView
                style={styles.camera}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={({ data }) => scan(data)}
              />
              <Pressable style={styles.cancelScan} onPress={() => setScannerActive(false)} accessibilityRole="button">
                <Text style={styles.cancelText}>CLOSE SCANNER</Text>
              </Pressable>
            </View>
          ) : (
            <ActionButton title="SCAN QR CODE" onPress={() => void startScanner()} disabled={scanMutation.isPending || (action === "check-in" && !canCheckIn)} />
          )}
          {scannerError ? <Text accessibilityRole="alert" style={styles.error}>{scannerError}</Text> : null}
          <Text style={styles.fieldLabel}>{action === "check-in" ? "EMAIL, PHONE OR QR TEXT" : "FOOD COUPON QR TEXT"}</Text>
          <TextInput
            value={code}
            onChangeText={setCode}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
            placeholder={action === "check-in" ? "Attendee email, phone or scanned code" : "Paste scanned food-coupon code"}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={action === "check-in" ? "Attendee email, phone or QR code" : "Food coupon code"}
          />
          <ActionButton title={action === "check-in" ? "CHECK IN ATTENDEE" : "REDEEM COUPON"} onPress={() => scan(code)} loading={scanMutation.isPending} disabled={!code.trim() || (action === "check-in" && !canCheckIn)} />
          {scanMutation.error ? <Text accessibilityRole="alert" style={styles.error}>{scanMutation.error.message}</Text> : null}
          {resultMessage ? <Text accessibilityRole="status" style={styles.success}>{resultMessage}</Text> : null}
        </Panel>
      ) : null}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  eventList: { gap: 8, marginBottom: 14 },
  eventCard: { padding: 13, gap: 6 },
  selectedEvent: { borderColor: colors.accent },
  eventName: { color: colors.text, fontSize: 13, fontWeight: "800" },
  scannerPanel: { padding: 15, gap: 12 },
  sectionTitle: { color: colors.text, fontSize: 12, letterSpacing: 1, fontWeight: "900" },
  actionSwitch: { flexDirection: "row", gap: 8 },
  actionOption: { flex: 1, minHeight: 43, borderWidth: 1, borderColor: colors.border, borderRadius: 11, alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  actionOptionSelected: { borderColor: colors.accent, backgroundColor: colors.accentFaint },
  actionLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "900", textAlign: "center" },
  actionLabelSelected: { color: colors.accent },
  cameraFrame: { height: 280, borderRadius: 15, overflow: "hidden", backgroundColor: "#000" },
  camera: { flex: 1 },
  cancelScan: { position: "absolute", bottom: 10, alignSelf: "center", backgroundColor: "#060D17DD", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  cancelText: { color: colors.text, fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  fieldLabel: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.8, marginTop: 5 },
  input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, backgroundColor: colors.backgroundAlt },
  muted: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  warning: { color: colors.warning, fontSize: 12, lineHeight: 17 },
  success: { color: colors.success, fontSize: 12, lineHeight: 18, fontWeight: "700" },
});
