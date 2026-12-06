import { zodResolver } from "@hookform/resolvers/zod";
import { Href, router, useLocalSearchParams } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { z } from "zod";
import { ActionButton } from "@/components/ActionButton";
import { Brand } from "@/components/Brand";
import { FormField } from "@/components/FormField";
import { Panel } from "@/components/Panel";
import { Screen } from "@/components/Screen";
import { ThemeColors, useTheme, useThemedStyles } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { goBackOrReplace } from "@/lib/navigation";
import { apiRequest } from "@/lib/api";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});
type FormData = z.infer<typeof schema>;

export default function SignInScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { next, verify, reset } = useLocalSearchParams<{ next?: string | string[]; verify?: string | string[]; reset?: string | string[] }>();
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { control, handleSubmit, formState: { isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const verifyToken = Array.isArray(verify) ? verify[0] : verify;
  const resetToken = Array.isArray(reset) ? reset[0] : reset;

  const submit = handleSubmit(async ({ email, password }) => {
    setServerError(null);
    try {
      await signIn(email.trim(), password);
      const returnTo = Array.isArray(next) ? next[0] : next;
      const registrationRoute = /^\/tournament\/(\d+)\/register$/.exec(returnTo ?? "");
      const destination: Href = registrationRoute
        ? `/tournament/${registrationRoute[1]}/register` as Href
        : "/(tabs)/home";
      router.replace(destination);
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to sign in.");
    }
  });

  const verifyEmail = async () => {
    if (!verifyToken) return;
    setServerError(null);
    setActionMessage(null);
    setActionBusy(true);
    try {
      await apiRequest("/api/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ token: verifyToken }),
      });
      setActionMessage("Your email is verified. You can now sign in.");
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to verify this email link.");
    } finally {
      setActionBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!resetToken) return;
    setServerError(null);
    setActionMessage(null);
    if (newPassword.length < 3 || newPassword.length > 128) {
      setServerError("Use a password between 3 and 128 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setServerError("Passwords do not match.");
      return;
    }
    setActionBusy(true);
    try {
      await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token: resetToken, password: newPassword }),
      });
      setActionMessage("Password updated. Sign in with your new password.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to reset your password.");
    } finally {
      setActionBusy(false);
    }
  };

  const actionMode = Boolean(verifyToken || resetToken);
  return (
    <Screen scroll contentStyle={styles.content}>
      <Pressable style={styles.back} onPress={() => goBackOrReplace("/(tabs)/home")} accessibilityRole="button">
        <ArrowLeft size={18} color={colors.textMuted} />
        <Text style={styles.backText}>BACK</Text>
      </Pressable>
      <Brand />
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>{verifyToken ? "EMAIL VERIFICATION" : resetToken ? "ACCOUNT RECOVERY" : "PLAYER ACCESS"}</Text>
        <Text style={styles.title}>{verifyToken ? "VERIFY YOUR\nEMAIL." : resetToken ? "NEW\nPASSWORD." : <>WELCOME{"\n"}BACK.</>}</Text>
        <Text style={styles.subtitle}>{verifyToken ? "Verify your address to activate your account." : resetToken ? "Choose a new password for your TTCL account." : "Sign in to continue your journey."}</Text>
      </View>
      {actionMode ? (
        <Panel style={styles.form}>
          {verifyToken ? null : (
            <>
              <Text style={styles.fieldLabel}>NEW PASSWORD</Text>
              <TextInput value={newPassword} onChangeText={setNewPassword} secureTextEntry autoComplete="new-password" maxLength={128} style={styles.input} accessibilityLabel="New password" />
              <Text style={styles.fieldLabel}>CONFIRM PASSWORD</Text>
              <TextInput value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" style={styles.input} accessibilityLabel="Confirm new password" />
            </>
          )}
          {serverError ? <Text accessibilityRole="alert" style={styles.error}>{serverError}</Text> : null}
          {actionMessage ? <Text accessibilityRole="status" style={styles.success}>{actionMessage}</Text> : null}
          {!actionMessage ? (
            <ActionButton
              title={verifyToken ? "VERIFY EMAIL" : "UPDATE PASSWORD"}
              onPress={() => { void (verifyToken ? verifyEmail() : resetPassword()); }}
              loading={actionBusy}
              style={styles.submit}
            />
          ) : null}
          <Pressable style={styles.actionBack} onPress={() => router.replace("/sign-in")} accessibilityRole="button">
            <Text style={styles.forgotText}>BACK TO SIGN IN</Text>
          </Pressable>
        </Panel>
      ) : (
        <>
          <Panel style={styles.form}>
            <FormField control={control} name="email" label="EMAIL ADDRESS" placeholder="you@company.com" keyboardType="email-address" autoComplete="email" />
            <FormField control={control} name="password" label="PASSWORD" placeholder="Enter your password" secure autoComplete="current-password" />
            <Pressable style={styles.forgot} onPress={() => router.push("/forgot-password")} accessibilityRole="button">
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
            {serverError ? <Text accessibilityRole="alert" style={styles.error}>{serverError}</Text> : null}
            <ActionButton title="SIGN IN" onPress={() => void submit()} loading={isSubmitting} style={styles.submit} />
          </Panel>
          <View style={styles.footer}>
            <Text style={styles.footerLabel}>NEW TO TTCL?</Text>
            <Pressable onPress={() => router.push("/sign-up")} accessibilityRole="button">
              <Text style={styles.create}>CREATE ACCOUNT <Text style={styles.arrow}>↗</Text></Text>
            </Pressable>
          </View>
        </>
      )}
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  content: { paddingTop: 12, paddingBottom: 40 },
  back: { flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 26, paddingVertical: 8, alignSelf: "flex-start" },
  backText: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.4, fontWeight: "800" },
  intro: { marginTop: 52, marginBottom: 26 },
  eyebrow: { color: colors.accent, fontSize: 12, fontWeight: "800", letterSpacing: 2 },
  title: { color: colors.text, fontSize: 40, lineHeight: 44, fontWeight: "900", marginTop: 11 },
  subtitle: { color: colors.textMuted, fontSize: 14, marginTop: 10 },
  form: { padding: 18 },
  forgot: { alignSelf: "flex-end", marginTop: -4, marginBottom: 15, paddingVertical: 8 },
  forgotText: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  success: { color: colors.success, fontSize: 12, lineHeight: 18, marginBottom: 12 },
  fieldLabel: { color: colors.text, fontSize: 12, fontWeight: "800", letterSpacing: 0.8, marginBottom: 7 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, color: colors.text, marginBottom: 15 },
  actionBack: { alignSelf: "center", paddingVertical: 14 },
  submit: { marginTop: 4 },
  footer: { alignItems: "center", marginTop: 30, gap: 8 },
  footerLabel: { color: colors.textMuted, fontSize: 12, letterSpacing: 1.8, fontWeight: "700" },
  create: { color: colors.text, fontSize: 12, fontWeight: "900", letterSpacing: 1.2 },
  arrow: { color: colors.accent },
});
