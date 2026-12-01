import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ActionButton } from "@/components/ActionButton";
import { AppHeader } from "@/components/AppHeader";
import { PageHeading, Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { StateMessage } from "@/components/StateMessage";
import { authedRequest, getApiBaseUrl } from "@/lib/api";
import { imageUrl } from "@/lib/backend";
import { useAuth } from "@/lib/auth";
import { Announcement } from "@/lib/types";
import { colors } from "@/lib/theme";

type Draft = {
  id?: number;
  title: string;
  event_date: string;
  event_time: string;
  venue: string;
  description: string;
  flyer_url?: string | null;
};

const blankDraft = (): Draft => ({ title: "", event_date: "", event_time: "", venue: "", description: "" });

export default function AdminAnnouncementsScreen() {
  const { player } = useAuth();
  const isSuperAdmin = player?.role === "super_admin";
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: () => authedRequest<Announcement[]>("/api/announcements/admin"),
    enabled: isSuperAdmin,
  });
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [flyer, setFlyer] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!draft.title.trim() || !draft.event_time.trim() || !draft.venue.trim()) {
        throw new Error("Title, event time and venue are required.");
      }
      const eventDate = new Date(`${draft.event_date}T00:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.event_date) || Number.isNaN(eventDate.getTime()) || eventDate.toISOString().slice(0, 10) !== draft.event_date) {
        throw new Error("Enter the event date as YYYY-MM-DD.");
      }
      if (!draft.id && !flyer) throw new Error("Choose a flyer image before creating an announcement.");
      if (flyer?.fileSize && flyer.fileSize > 5 * 1024 * 1024) throw new Error("Flyer images must be 5 MB or smaller.");
      const body = new FormData();
      body.append("title", draft.title.trim());
      body.append("event_date", draft.event_date.trim());
      body.append("event_time", draft.event_time.trim());
      body.append("venue", draft.venue.trim());
      body.append("description", draft.description.trim());
      if (flyer) {
        if (Platform.OS === "web") {
          const response = await fetch(flyer.uri);
          if (!response.ok) throw new Error("Unable to read the selected flyer.");
          body.append("flyer", await response.blob(), flyer.fileName || "announcement-flyer.jpg");
        } else {
          body.append("flyer", {
            uri: flyer.uri,
            name: flyer.fileName || "announcement-flyer.jpg",
            type: flyer.mimeType || "image/jpeg",
          } as unknown as Blob);
        }
      }
      const path = draft.id ? `/api/announcements/${draft.id}` : "/api/announcements";
      return authedRequest<Announcement>(path, { method: draft.id ? "PUT" : "POST", body });
    },
    retry: false,
    onSuccess: async () => {
      setDraft(blankDraft());
      setFlyer(null);
      setError(null);
      setNotice("Announcement saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (reason) => { setNotice(null); setError(reason instanceof Error ? reason.message : "Unable to save the announcement."); },
  });
  const publishMutation = useMutation({
    mutationFn: ({ id, publish }: { id: number; publish: boolean }) => authedRequest(
      `/api/announcements/${id}/${publish ? "publish" : "unpublish"}`,
      { method: "POST" },
    ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : "Unable to update announcement status."),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => authedRequest<void>(`/api/announcements/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setNotice("Announcement deleted.");
      await queryClient.invalidateQueries({ queryKey: ["admin-announcements"] });
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (reason) => setError(reason instanceof Error ? reason.message : "Unable to delete the announcement."),
  });

  const pickFlyer = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo library access in device settings to choose a flyer.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.88 });
    if (!result.canceled) {
      setError(null);
      setFlyer(result.assets[0]);
    }
  };
  const edit = (announcement: Announcement) => {
    setDraft({
      id: announcement.id,
      title: announcement.title,
      event_date: announcement.event_date,
      event_time: announcement.event_time,
      venue: announcement.venue,
      description: announcement.description ?? "",
      flyer_url: announcement.flyer_url,
    });
    setFlyer(null);
    setError(null);
    setNotice(null);
  };
  const remove = (id: number) => {
    const confirm = () => deleteMutation.mutate(id);
    if (Platform.OS === "web") {
      if (globalThis.confirm("Delete this announcement permanently?")) confirm();
    } else {
      Alert.alert("Delete announcement?", "This permanently removes the announcement.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: confirm },
      ]);
    }
  };

  if (!isSuperAdmin) {
    return (
      <Screen scroll contentStyle={styles.content}>
        <AppHeader />
        <PageHeading title="Announcement management" subtitle="Super administrator access is required." />
        <Panel><StateMessage title="Access restricted" detail="Sign in with a super administrator account to manage announcements." /></Panel>
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <AppHeader name={player?.first_name} />
      <PageHeading title="Announcement management" subtitle="Create, publish, update or remove league announcements." />
      <Panel style={styles.form}>
        <Text style={styles.formTitle}>{draft.id ? "EDIT ANNOUNCEMENT" : "NEW ANNOUNCEMENT"}</Text>
        <Field label="TITLE" value={draft.title} maxLength={200} onChange={(title) => setDraft((current) => ({ ...current, title }))} />
        <Field label="EVENT DATE (YYYY-MM-DD)" value={draft.event_date} maxLength={10} onChange={(event_date) => setDraft((current) => ({ ...current, event_date }))} />
        <Field label="EVENT TIME" value={draft.event_time} maxLength={40} onChange={(event_time) => setDraft((current) => ({ ...current, event_time }))} />
        <Field label="VENUE" value={draft.venue} maxLength={200} onChange={(venue) => setDraft((current) => ({ ...current, venue }))} />
        <Field label="DESCRIPTION (OPTIONAL)" value={draft.description} multiline onChange={(description) => setDraft((current) => ({ ...current, description }))} />
        {flyer || draft.flyer_url ? <Image source={{ uri: flyer?.uri ?? imageUrl(draft.flyer_url, getApiBaseUrl()) ?? undefined }} contentFit="cover" style={styles.flyer} accessibilityLabel="Announcement flyer preview" /> : null}
        <ActionButton title={flyer || draft.flyer_url ? "CHANGE FLYER" : "CHOOSE FLYER"} onPress={() => void pickFlyer()} variant="secondary" />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text accessibilityRole="status" style={styles.success}>{notice}</Text> : null}
        <ActionButton title={draft.id ? "SAVE CHANGES" : "CREATE ANNOUNCEMENT"} onPress={() => saveMutation.mutate()} loading={saveMutation.isPending} />
        {draft.id ? <ActionButton title="CANCEL EDIT" onPress={() => { setDraft(blankDraft()); setFlyer(null); setError(null); }} variant="quiet" /> : null}
      </Panel>
      {query.isLoading ? <Panel><Text style={styles.body}>Loading announcements…</Text></Panel> :
        query.isError ? <Panel><StateMessage title="Announcements unavailable" detail={query.error.message} onRetry={() => void query.refetch()} /></Panel> :
          query.data?.length ? query.data.map((announcement) => (
            <Panel key={announcement.id} style={styles.card}>
              <Text style={styles.cardTitle}>{announcement.title}</Text>
              <Text style={styles.body}>{announcement.event_date} · {announcement.event_time} · {announcement.venue}</Text>
              <Text style={announcement.published ? styles.published : styles.unpublished}>{announcement.published ? "PUBLISHED" : "DRAFT"}</Text>
              <View style={styles.actions}>
                <ActionButton title="EDIT" onPress={() => edit(announcement)} variant="secondary" style={styles.actionButton} />
                <ActionButton title={announcement.published ? "UNPUBLISH" : "PUBLISH"} onPress={() => publishMutation.mutate({ id: announcement.id, publish: !announcement.published })} loading={publishMutation.isPending && publishMutation.variables?.id === announcement.id} variant="secondary" style={styles.actionButton} />
                <Pressable onPress={() => remove(announcement.id)} accessibilityRole="button" style={styles.delete}><Text style={styles.deleteText}>DELETE</Text></Pressable>
              </View>
            </Panel>
          )) : <Panel><Text style={styles.body}>No announcements have been created.</Text></Panel>}
    </Screen>
  );
}

function Field({ label, value, onChange, multiline = false, maxLength }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} multiline={multiline} maxLength={maxLength} style={[styles.input, multiline && styles.multiline]} accessibilityLabel={label} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 35 },
  form: { padding: 15, gap: 12, marginBottom: 14 },
  formTitle: { color: colors.text, fontSize: 11, letterSpacing: 1.2, fontWeight: "900" },
  field: { gap: 6 },
  fieldLabel: { color: colors.textMuted, fontSize: 8, letterSpacing: 1, fontWeight: "800" },
  input: { minHeight: 43, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 11, color: colors.text, backgroundColor: colors.backgroundAlt },
  multiline: { minHeight: 90, textAlignVertical: "top", paddingVertical: 10 },
  flyer: { width: "100%", height: 190, borderRadius: 12, backgroundColor: colors.backgroundAlt },
  card: { padding: 14, gap: 9, marginBottom: 10 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  body: { color: colors.textMuted, fontSize: 11, lineHeight: 17 },
  published: { color: colors.success, fontSize: 8, letterSpacing: 1, fontWeight: "900" },
  unpublished: { color: colors.warning, fontSize: 8, letterSpacing: 1, fontWeight: "900" },
  actions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 },
  actionButton: { minHeight: 39, paddingHorizontal: 10 },
  delete: { minHeight: 39, justifyContent: "center", paddingHorizontal: 8 },
  deleteText: { color: colors.danger, fontSize: 8, letterSpacing: 0.8, fontWeight: "900" },
  error: { color: colors.danger, fontSize: 11, lineHeight: 17 },
  success: { color: colors.success, fontSize: 11, lineHeight: 17 },
});
