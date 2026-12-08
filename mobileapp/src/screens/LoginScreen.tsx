import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { mobileApi } from '../api/mobileApi';

export const LoginScreen: React.FC<{
  onSuccess: () => void;
  onDemoMode: () => void;
}> = ({ onSuccess, onDemoMode }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await mobileApi.login(email.trim(), password);
      onSuccess();
    } catch (e: any) {
      setError(e?.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.brandRow}>
          <View style={styles.dot} />
          <Text style={styles.brand}>ION Engineer</Text>
        </View>
        <Text style={styles.subtitle}>
          Sign in with your IonFM account to sync your schedule, visits, and
          certificates.
        </Text>

        {error ? (
          <View style={styles.errBox}>
            <Feather name="alert-circle" size={15} color={COLORS.redInk} />
            <Text style={styles.errText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="engineer@ionfm.uk"
          placeholderTextColor={COLORS.faint}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
          placeholderTextColor={COLORS.faint}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, loading && { opacity: 0.7 }]}
          disabled={loading}
          onPress={handleLogin}
        >
          {loading ? (
            <ActivityIndicator color="#21360A" />
          ) : (
            <Text style={styles.primaryBtnText}>Sign in</Text>
          )}
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>or</Text>
          <View style={styles.divider} />
        </View>

        <TouchableOpacity style={styles.demoBtn} onPress={onDemoMode}>
          <Text style={styles.demoBtnText}>Continue in Offline Demo Mode</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
    backgroundColor: COLORS.ground,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 10,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.lime,
  },
  brand: { fontSize: 20, fontWeight: '800', color: COLORS.head },
  subtitle: { fontSize: 13, color: COLORS.muted, lineHeight: 19, marginBottom: 4 },
  errBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.redSoft,
    padding: 10,
    borderRadius: 10,
  },
  errText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: COLORS.redInk },
  label: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted, marginTop: 4 },
  input: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.head,
  },
  primaryBtn: {
    backgroundColor: COLORS.lime,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800', color: '#21360A' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.line },
  dividerText: { fontSize: 12, color: COLORS.muted },
  demoBtn: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  demoBtnText: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
});
