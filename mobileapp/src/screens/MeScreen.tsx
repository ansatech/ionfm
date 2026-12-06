import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton, AvatarBadge, Card, ScreenContainer } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { COLORS } from '../theme';

interface SessionRow {
  id: string;
  ipAddress?: string | null;
  createdAt: string;
  revokedAt?: string | null;
  isCurrent: boolean;
}

export function MeScreen() {
  const { user, logout } = useAuth();
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  useEffect(() => {
    api<SessionRow[]>('/auth/sessions')
      .then((rows) => setSessions(rows.filter((r) => !r.revokedAt)))
      .catch(() => {});
  }, []);

  return (
    <ScreenContainer>
      <Card style={styles.profileCard}>
        <AvatarBadge initials={user?.initials || 'U'} color={user?.avatarColor} size={48} />
        <View style={styles.flex1}>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.meta}>{user?.email}</Text>
          <Text style={styles.meta}>Role: {user?.role}</Text>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.accTitle}>Active DB Sessions ({sessions.length})</Text>
        {sessions.length === 0 ? (
          <Text style={styles.rowSub}>No active sessions found.</Text>
        ) : (
          sessions.map((s) => (
            <View key={s.id} style={styles.row}>
              <View style={styles.flex1}>
                <Text style={styles.rowTitle}>
                  {s.isCurrent ? 'Current session' : 'Previous session'}
                </Text>
                <Text style={styles.rowSub}>
                  IP {s.ipAddress || 'unknown'} · {new Date(s.createdAt).toLocaleString('en-GB')}
                </Text>
              </View>
              {s.isCurrent && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Active</Text>
                </View>
              )}
            </View>
          ))
        )}
      </Card>

      <AppButton label="Sign out" variant="danger" icon="log-out-outline" onPress={logout} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  name: { fontSize: 16, fontWeight: '700', color: COLORS.head },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  card: { padding: 12 },
  accTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  rowTitle: { fontSize: 13, fontWeight: '600', color: COLORS.head },
  rowSub: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: COLORS.limeSoft },
  badgeText: { fontSize: 11, fontWeight: '700', color: COLORS.limeInk },
});
