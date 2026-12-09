import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T } from '@/components/T';
import { Btn, Field } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { C } from '@/lib/theme';

export default function SignIn() {
  const { signIn } = useAuth();
  const ins = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    if (!email.trim() || !password) {
      setErr('Enter your email and password');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      await signIn(email, password);
    } catch (e) {
      setErr((e as Error).message || 'Could not sign in');
      setBusy(false);
    }
  };

  return (
    <View style={s.ground}>
      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 440 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.wrap, { paddingTop: ins.top + 40, paddingBottom: ins.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <View style={s.brand}>
            <Image source={require('@/assets/images/ion-logo.png')} style={{ width: 132, height: 44 }} resizeMode="contain" accessibilityLabel="ION Group" />
            <T w={800} style={{ fontSize: 11, color: C.limeInk, letterSpacing: 1, marginTop: 6 }}>
              ENGINEER APP
            </T>
          </View>
          <View style={s.card}>
            <T w={800} style={{ fontSize: 22, color: C.head }}>
              Sign in
            </T>
            <T style={{ fontSize: 13, color: C.muted, marginTop: -4 }}>Use the email and password the office gave you.</T>
            <View style={{ gap: 4 }}>
              <T w={700} style={s.lab}>
                Email
              </T>
              <Field
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                textContentType="username"
                placeholder="name@company.co.uk"
                returnKeyType="next"
                accessibilityLabel="Email"
              />
            </View>
            <View style={{ gap: 4 }}>
              <T w={700} style={s.lab}>
                Password
              </T>
              <Field
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="password"
                textContentType="password"
                onSubmitEditing={go}
                returnKeyType="go"
                accessibilityLabel="Password"
              />
            </View>
            {err ? (
              <View style={s.err}>
                <T w={600} style={{ color: C.redInk, fontSize: 13 }}>
                  {err}
                </T>
              </View>
            ) : null}
            <Btn label="Sign in" kind="go" size="big" onPress={go} busy={busy} />
            <T style={{ fontSize: 12, color: C.muted, textAlign: 'center' }}>Forgotten your password? Ask the office to reset it.</T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  ground: { flex: 1, backgroundColor: C.ground, alignItems: 'center' },
  wrap: { paddingHorizontal: 18, gap: 18 },
  brand: { alignItems: 'center' },
  card: { backgroundColor: C.card, borderRadius: 24, padding: 20, gap: 14, borderWidth: 1, borderColor: C.line },
  lab: { fontSize: 12, color: C.muted },
  err: { backgroundColor: C.redSoft, borderColor: C.redLine, borderWidth: 1, borderRadius: 12, padding: 10 },
});
