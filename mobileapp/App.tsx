import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ION_LOGO_DATA_URI } from './src/lib/logo';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AppStateProvider, useAppState } from './src/context/AppStateContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { AssetDetailScreen } from './src/screens/AssetDetailScreen';
import { ClientsScreen } from './src/screens/ClientsScreen';
import { JobScreen } from './src/screens/JobScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MaterialsScreen } from './src/screens/MaterialsScreen';
import { MeScreen } from './src/screens/MeScreen';
import { RaisePoScreen } from './src/screens/RaisePoScreen';
import { ScheduleScreen } from './src/screens/ScheduleScreen';
import { ServiceSheetScreen } from './src/screens/ServiceSheetScreen';
import { COLORS } from './src/theme';

function MobileShell() {
  const { user, loading, logout } = useAuth();
  const { tab, setTab, subScreen, setSubScreen, toast } = useAppState();

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={[styles.phoneFrame, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color={COLORS.limeDeep} />
        </View>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <View style={styles.phoneFrame}>
          <LoginScreen />
        </View>
      </SafeAreaView>
    );
  }

  function renderBody() {
    if (tab === 'cli') return <ClientsScreen />;
    if (tab === 'me') return <MeScreen />;
    if (subScreen.name === 'job') return <JobScreen jobId={subScreen.jobId} visitId={subScreen.visitId} />;
    if (subScreen.name === 'asset')
      return <AssetDetailScreen jobId={subScreen.jobId} assetId={subScreen.assetId} visitId={subScreen.visitId} />;
    if (subScreen.name === 'form')
      return <ServiceSheetScreen jobId={subScreen.jobId} assetId={subScreen.assetId} visitId={subScreen.visitId} />;
    if (subScreen.name === 'mat') return <MaterialsScreen jobId={subScreen.jobId} visitId={subScreen.visitId} />;
    if (subScreen.name === 'po') return <RaisePoScreen jobId={subScreen.jobId} visitId={subScreen.visitId} />;
    return <ScheduleScreen />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.phoneFrame}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <Image
              source={{ uri: ION_LOGO_DATA_URI }}
              style={{ width: 62, height: 22, resizeMode: 'contain' }}
            />
            <Text style={styles.brandTitle}>Engineer</Text>
          </View>

          <View style={styles.topRight}>
            <View style={styles.userBadge}>
              <View style={[styles.dot, { backgroundColor: user.avatarColor }]} />
              <Text style={styles.userText}>{user.name}</Text>
            </View>
            <Pressable style={styles.logoutBtn} onPress={logout} accessibilityLabel="Sign out">
              <Ionicons name="log-out-outline" size={17} color={COLORS.muted} />
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>{renderBody()}</View>

        {toast && (
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={15} color={COLORS.lime} />
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}

        <View style={styles.tabBar}>
          {(
            [
              { k: 'sched', icon: 'calendar-outline', label: 'Schedule' },
              { k: 'cli', icon: 'business-outline', label: 'Clients' },
              { k: 'me', icon: 'person-outline', label: 'Me' },
            ] as const
          ).map((t) => {
            const active = tab === t.k;
            return (
              <Pressable
                key={t.k}
                style={styles.tabBtn}
                onPress={() => {
                  setTab(t.k);
                  if (t.k === 'sched') setSubScreen({ name: 'none' });
                }}
              >
                <Ionicons
                  name={t.icon}
                  size={20}
                  color={active ? COLORS.limeDeep : COLORS.muted}
                />
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppStateProvider>
          <MobileShell />
        </AppStateProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#DDE1DA',
    alignItems: 'center',
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    backgroundColor: COLORS.ground,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.line,
  },
  topBar: {
    height: 54,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoBox: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: COLORS.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  brandTitle: { fontSize: 14, fontWeight: '700', color: COLORS.head },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  logoutBtn: { padding: 6, borderRadius: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  userText: { fontSize: 12, fontWeight: '600', color: COLORS.head },
  body: { flex: 1 },
  tabBar: {
    height: 58,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    flexDirection: 'row',
  },
  tabBtn: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 2 },
  tabLabel: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  tabLabelActive: { color: COLORS.limeInk, fontWeight: '700' },
  toast: {
    position: 'absolute',
    bottom: 70,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.head,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 99,
  },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '600' },
});
