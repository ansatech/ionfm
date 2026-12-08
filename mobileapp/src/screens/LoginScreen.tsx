import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ION_LOGO_DATA_URI } from '../lib/logo';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, Card, FormField } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

export function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    if (!email.trim() || !password) {
      setError('Enter your work email and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <View style={styles.brandRow}>
          <Image
            source={{ uri: ION_LOGO_DATA_URI }}
            style={{ width: 92, height: 32, resizeMode: 'contain' }}
          />
          <View>
            <Text style={styles.title}>Engineer App</Text>
            <Text style={styles.subtitle}>Sign in to your field account</Text>
          </View>
        </View>

        <FormField
          label="Work Email"
          inputStyle={styles.loginInput}
          value={email}
          onChangeText={setEmail}
          placeholder="name@iongroup.co.uk"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />

        <FormField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          secureTextEntry={!showPw}
          autoComplete="current-password"
          onSubmitEditing={onSubmit}
          rightAccessory={
            <Pressable
              style={styles.eyeBtn}
              onPress={() => setShowPw((v) => !v)}
              accessibilityLabel={showPw ? 'Hide password' : 'Show password'}
            >
              <Ionicons
                name={showPw ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={COLORS.muted}
              />
            </Pressable>
          }
        />

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <AppButton label="Sign in" onPress={onSubmit} loading={busy} style={styles.submitBtn} />

        <Text style={styles.footerNote}>
          Accounts are provisioned by the ION Group office.
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.ground,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 18,
    padding: 22,
    gap: 14,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  logoBox: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: COLORS.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.head },
  subtitle: { fontSize: 12, color: COLORS.muted, marginTop: 1 },
  loginInput: { paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  eyeBtn: { paddingHorizontal: 12, paddingVertical: 10 },
  errorBox: {
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: '#F2C4C1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: { fontSize: 12, fontWeight: '600', color: COLORS.redInk },
  submitBtn: { marginTop: 2 },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 4,
  },
});
