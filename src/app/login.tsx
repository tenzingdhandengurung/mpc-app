// Screen 1: Log in. Members can't sign up here; the front desk creates accounts.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, MeltdownWordmark, PrimaryButton } from '../components/ui';
import { useStore } from '../data/store';
import { colors, fonts } from '../theme';

export default function Login() {
  const { me, login, resetPassword } = useStore();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [focus, setFocus] = useState<'email' | 'password' | null>(null);

  if (me) return <Redirect href="/" />;

  const submit = async () => {
    if (busy) return;
    setInfo(null);
    if (!email.trim() || !password) {
      setError('Enter the email and password from your welcome email.');
      return;
    }
    setBusy(true);
    const r = await login(email, password);
    setBusy(false);
    if (!r.ok) setError(r.message);
    else router.replace('/');
  };

  const forgot = async () => {
    setError(null);
    if (!email.trim()) {
      setInfo('Enter your email above, then tap "Forgot password?" again.');
      return;
    }
    const r = await resetPassword(email);
    if (r.ok) setInfo(r.message ?? null);
    else setError(r.message);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center' }}>
            <MeltdownWordmark width={300} subtitle />
          </View>

          <Text accessibilityRole="header" style={styles.h1}>
            BOOK.{'\n'}SHOW UP.{'\n'}<Text style={{ color: colors.gold }}>EARN.</Text>
          </Text>
          <Text style={styles.lead}>Members only. Your login was sent to your email by our front desk.</Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text nativeID="emailLabel" style={styles.label}>EMAIL</Text>
              <TextInput
                accessibilityLabelledBy="emailLabel"
                accessibilityLabel="Email"
                value={email}
                onChangeText={(t) => { setEmail(t); setError(null); }}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="username"
                returnKeyType="next"
                onFocus={() => setFocus('email')}
                onBlur={() => setFocus(null)}
                placeholder="you@example.com"
                placeholderTextColor={colors.placeholder}
                style={[styles.input, focus === 'email' && styles.inputFocus]}
              />
            </View>
            <View style={styles.field}>
              <Text nativeID="pwLabel" style={styles.label}>PASSWORD</Text>
              <TextInput
                accessibilityLabelledBy="pwLabel"
                accessibilityLabel="Password"
                value={password}
                onChangeText={(t) => { setPassword(t); setError(null); }}
                secureTextEntry
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                onFocus={() => setFocus('password')}
                onBlur={() => setFocus(null)}
                style={[styles.input, focus === 'password' && styles.inputFocus]}
              />
            </View>
            {error && <Banner text={error} tone="error" />}
            {info && <Banner text={info} />}
            <PrimaryButton label="LOG IN" onPress={submit} loading={busy} style={{ marginTop: 8 }} />
          </View>

          <Pressable accessibilityRole="button" onPress={forgot} style={styles.forgot} hitSlop={8}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </Pressable>

          <View style={{ flex: 1 }} />
          <Text style={styles.foot}>Not a member yet? Visit the front desk to join.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1, paddingTop: 52, paddingHorizontal: 28, paddingBottom: 24 },
  h1: { marginTop: 64, fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: 0.5, color: colors.text },
  lead: { marginTop: 12, fontFamily: fonts.body, fontSize: 14, lineHeight: 21, color: colors.muted },
  form: { marginTop: 28, gap: 14 },
  field: { gap: 6 },
  label: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 1, color: colors.muted },
  input: {
    height: 52, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card,
    color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 15,
  },
  inputFocus: { borderColor: colors.gold },
  forgot: { marginTop: 18, alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  forgotText: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.gold },
  foot: { marginTop: 24, textAlign: 'center', fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.dim },
});
