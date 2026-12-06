import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { ArrowLeft, Check, ImagePlus } from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { ActionButton } from "@/components/ActionButton";
import { Brand } from "@/components/Brand";
import { FormField } from "@/components/FormField";
import { Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { useAuth } from "@/lib/auth";
import { goBackOrReplace } from "@/lib/navigation";
import { usePublicOrganisations } from "@/lib/queries";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";

const schema = z.object({
  first_name: z.string().trim().min(1, "First name is required."),
  last_name: z.string().trim().min(1, "Last name is required."),
  email: z.email("Enter a valid email address."),
  mobile_number: z.string().trim().max(24).refine((value) => {
    const digits = value.replace(/\D/g, "");
    return /^\+?[0-9 ()-]+$/.test(value) && digits.length >= 8 && digits.length <= 15;
  }, "Enter a valid mobile number."),
  password: z.string().min(3, "Use at least 3 characters.").max(128, "Password must be 128 characters or fewer."),
  confirm_password: z.string(),
  company_name: z.string().trim().min(1, "Company or business name is required.").max(180),
  organisation_id: z.string(),
  city: z.string().trim().min(1, "City is required."),
  state: z.string().trim().min(1, "State is required."),
  date_of_birth: z.string().optional(),
  gender: z.string().max(50).optional(),
  forehand_rubber: z.string().max(180).optional(),
  backhand_rubber: z.string().max(180).optional(),
  blade: z.string().max(180).optional(),
  accepted_terms: z.boolean().refine(Boolean, "Please accept the terms and privacy policy."),
}).refine((value) => value.password === value.confirm_password, {
  path: ["confirm_password"],
  message: "Passwords do not match.",
}).refine((value) => !value.date_of_birth || /^\d{4}-\d{2}-\d{2}$/.test(value.date_of_birth), {
  path: ["date_of_birth"],
  message: "Enter the date as YYYY-MM-DD.",
});
type FormData = z.infer<typeof schema>;

export default function SignUpScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { signUp } = useAuth();
  const organisations = usePublicOrganisations();
  const [serverError, setServerError] = useState<string | null>(null);
  const [registrationMessage, setRegistrationMessage] = useState<string | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const { control, handleSubmit, setValue, watch, formState: { isSubmitting, errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "", last_name: "", email: "", mobile_number: "", password: "",
      confirm_password: "", company_name: "", organisation_id: "", city: "", state: "",
      date_of_birth: "", gender: "", forehand_rubber: "", backhand_rubber: "", blade: "",
      accepted_terms: false,
    },
  });
  const accepted = watch("accepted_terms");

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    setRegistrationMessage(null);
    const { accepted_terms, ...payload } = values;
    try {
      const message = await signUp({
        ...Object.fromEntries(Object.entries(payload).map(([key, value]) => [
          key, key === "password" || key === "confirm_password" ? value : value.trim(),
        ])),
        accept_terms: String(accepted_terms),
      }, profilePhoto ?? undefined);
      setRegistrationMessage(message);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to create your account.");
    }
  });

  const chooseProfilePhoto = async () => {
    setPhotoError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoError("Allow photo library access to choose a profile photo. You can also skip this optional field.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.82,
    });
    if (result.canceled) return;
    const photo = result.assets[0];
    if (photo.fileSize && photo.fileSize > 5 * 1024 * 1024) {
      setPhotoError("Profile photos must be 5 MB or smaller.");
      return;
    }
    if (photo.mimeType && !["image/jpeg", "image/png", "image/webp"].includes(photo.mimeType)) {
      setPhotoError("Choose a JPG, PNG, or WebP profile photo.");
      return;
    }
    setProfilePhoto(photo);
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <Pressable style={styles.back} onPress={() => goBackOrReplace("/(tabs)/home")} accessibilityRole="button">
        <ArrowLeft size={18} color={colors.textMuted} />
        <Text style={styles.backText}>BACK</Text>
      </Pressable>
      <Brand />
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>JOIN THE LEAGUE</Text>
        <Text style={styles.title}>CREATE YOUR{"\n"}PLAYER PROFILE.</Text>
        <Text style={styles.subtitle}>A few details and you're in the game.</Text>
      </View>
      <Panel style={styles.form}>
        <View style={styles.row}>
          <View style={styles.half}><FormField control={control} name="first_name" label="FIRST NAME" placeholder="First name" autoCapitalize="words" autoComplete="given-name" /></View>
          <View style={styles.half}><FormField control={control} name="last_name" label="LAST NAME" placeholder="Last name" autoCapitalize="words" autoComplete="family-name" /></View>
        </View>
        <FormField control={control} name="email" label="EMAIL ADDRESS" placeholder="you@company.com" keyboardType="email-address" autoComplete="email" />
        <FormField control={control} name="mobile_number" label="MOBILE NUMBER" placeholder="+1 555 000 0000" keyboardType="phone-pad" autoComplete="tel" />
        <FormField control={control} name="password" label="PASSWORD" placeholder="At least 3 characters" secure autoComplete="new-password" />
        <FormField control={control} name="confirm_password" label="CONFIRM PASSWORD" placeholder="Re-enter your password" secure autoComplete="new-password" />
        <FormField control={control} name="company_name" label="COMPANY / BUSINESS" placeholder="Your company name" autoCapitalize="words" />
        <View style={styles.organisationPicker}>
          <Text style={styles.fieldLabel}>JOIN AN ACTIVE ORGANISATION (OPTIONAL)</Text>
          <ScrollView horizontal style={{flexGrow:0,flexShrink:0}} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.organisations}>
            {[{ id: "", name: "Join later" }, ...(organisations.data ?? [])].map((organisation) => {
              const selected = watch("organisation_id") === String(organisation.id);
              return (
                <Pressable
                  key={organisation.id || "later"}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setValue("organisation_id", String(organisation.id), { shouldValidate: true })}
                  style={[styles.organisationChoice, selected && styles.organisationChoiceSelected]}
                >
                  <Text style={[styles.organisationName, selected && styles.organisationNameSelected]}>{organisation.name}</Text>
                  {"city" in organisation ? <Text style={styles.organisationLocation}>{organisation.city}, {organisation.state}</Text> : null}
                </Pressable>
              );
            })}
          </ScrollView>
          {organisations.isLoading ? <Text style={styles.hint}>Loading active organisations…</Text> : null}
          {organisations.isError ? <Text accessibilityRole="alert" style={styles.error}>Active organisations could not be loaded: {organisations.error.message}. You can continue and join later.</Text> : null}
        </View>
        <View style={styles.row}>
          <View style={styles.half}><FormField control={control} name="city" label="CITY" placeholder="City" autoCapitalize="words" /></View>
          <View style={styles.half}><FormField control={control} name="state" label="STATE" placeholder="State" autoCapitalize="words" /></View>
        </View>
        <FormField control={control} name="date_of_birth" label="DATE OF BIRTH (OPTIONAL)" placeholder="YYYY-MM-DD" autoComplete="off" />
        <FormField control={control} name="gender" label="GENDER (OPTIONAL)" placeholder="Prefer not to say" autoCapitalize="words" />
        <FormField control={control} name="forehand_rubber" label="FOREHAND RUBBER (OPTIONAL)" placeholder="Equipment" autoCapitalize="words" />
        <FormField control={control} name="backhand_rubber" label="BACKHAND RUBBER (OPTIONAL)" placeholder="Equipment" autoCapitalize="words" />
        <FormField control={control} name="blade" label="BLADE (OPTIONAL)" placeholder="Equipment" autoCapitalize="words" />
        <Pressable style={styles.photoButton} onPress={() => void chooseProfilePhoto()} accessibilityRole="button">
          {profilePhoto ? <Image source={{ uri: profilePhoto.uri }} style={styles.photoPreview} contentFit="cover" /> : <ImagePlus size={19} color={colors.accent} />}
          <Text style={styles.photoText}>{profilePhoto?.fileName || "Add profile photo (optional, max 5 MB)"}</Text>
        </Pressable>
        {photoError ? <Text accessibilityRole="alert" style={styles.error}>{photoError}</Text> : null}
        <Pressable
          style={styles.terms}
          onPress={() => setValue("accepted_terms", !accepted, { shouldValidate: true })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted }}
        >
          <View style={[styles.checkbox, accepted && styles.checkboxActive]}>{accepted ? <Check size={13} color={colors.background} /> : null}</View>
          <Text style={styles.termsText}>I agree to the <Text style={styles.link}>Terms of Service</Text> and <Text style={styles.link}>Privacy Policy</Text>.</Text>
        </Pressable>
        {errors.accepted_terms?.message ? <Text style={styles.error}>{errors.accepted_terms.message}</Text> : null}
        {serverError ? <Text accessibilityRole="alert" style={styles.error}>{serverError}</Text> : null}
        {registrationMessage ? <Text accessibilityRole="alert" style={styles.success}>{registrationMessage}</Text> : null}
        <ActionButton title="CREATE ACCOUNT" onPress={() => void submit()} loading={isSubmitting} style={styles.submit} />
      </Panel>
      <Pressable style={styles.footer} onPress={() => router.push("/sign-in")} accessibilityRole="button">
        <Text style={styles.footerText}>ALREADY REGISTERED? <Text style={styles.link}>SIGN IN</Text></Text>
      </Pressable>
      <Pressable style={styles.footer} onPress={() => router.push("/organisation-package")} accessibilityRole="button">
        <Text style={styles.footerText}>REGISTERING YOUR COMPANY WITH TTCL? <Text style={styles.link}>GET THE ANNUAL ORGANISATION PACKAGE</Text></Text>
      </Pressable>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 40 },
  back: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 26, paddingVertical: 8, alignSelf: "flex-start" },
  backText: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.4, fontWeight: "800" },
  intro: { marginTop: 32, marginBottom: 22 },
  eyebrow: { color: colors.accent, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  title: { color: colors.text, fontSize: 30, lineHeight: 35, fontWeight: "900", marginTop: 10 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: 9 },
  form: { padding: 16 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  organisationPicker: { marginBottom: 15, gap: 8 },
  organisations: { gap: 8, paddingVertical: 2 },
  organisationChoice: { minWidth: 105, minHeight: 44, justifyContent: "center", paddingHorizontal: 11, paddingVertical: 7, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.inputBackground },
  organisationChoiceSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  organisationName: { color: colors.textMuted, fontSize: 12, fontWeight: "800" },
  organisationNameSelected: { color: colors.accentBright },
  organisationLocation: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  hint: { color: colors.textMuted, fontSize: 11 },
  photoButton: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: 13, paddingHorizontal: 12, marginBottom: 14 },
  photoPreview: { width: 36, height: 36, borderRadius: 18 },
  photoText: { color: colors.textMuted, fontSize: 12, flex: 1 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  fieldLabel: { color: colors.text, fontSize: 12, letterSpacing: 0.6, fontWeight: "800", marginTop: 2, marginBottom: 10 },
  choiceRow: { flexDirection: "row", gap: 9, marginBottom: 17 },
  categories: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 },
  choice: { minHeight: 40, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: colors.inputBackground },
  choiceSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  choiceText: { color: colors.textMuted, fontSize: 12, fontWeight: "800", letterSpacing: 0.7 },
  choiceTextSelected: { color: colors.accentBright },
  terms: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
  checkbox: { width: 21, height: 21, borderRadius: 6, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  termsText: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  link: { color: colors.accent, fontWeight: "800" },
  success: { color: colors.success, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  submit: { marginTop: 5 },
  footer: { alignItems: "center", marginTop: 25, paddingVertical: 12 },
  footerText: { color: colors.textMuted, fontSize: 12, letterSpacing: 1, fontWeight: "700" },
});
