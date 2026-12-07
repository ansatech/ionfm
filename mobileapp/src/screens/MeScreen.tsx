import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, AvatarBadge, Card, ScreenContainer } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

export function MeScreen() {
  const { user, logout } = useAuth();
  const { clockEntry, engineerProfile, stockItems, jobs } = useAppState();
  const [openSec, setOpenSec] = useState<'quals' | 'kit' | 'stock' | null>('stock');

  if (!user) return null;

  const quals = engineerProfile?.qualsJson || [];
  const kit = engineerProfile?.kitJson || [];
  const completedToday = jobs.filter((j) => ['COMPLETED', 'REQINV', 'INVOICED'].includes(j.status)).length;

  return (
    <ScreenContainer contentStyle={styles.content}>
      <Card style={styles.profileCard}>
        <AvatarBadge initials={user.initials} color={user.avatarColor} size={46} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.sub}>
            {user.email} · {user.role}
          </Text>
          {engineerProfile?.vanReg && (
            <Text style={styles.sub}>
              Van: {engineerProfile.vanReg} {engineerProfile.vehicleModel ? `(${engineerProfile.vehicleModel})` : ''}
            </Text>
          )}
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={styles.secTitle}>Today's Summary</Text>
        <Text style={styles.muted}>
          Clocked on:{' '}
          {clockEntry?.clockedOnAt
            ? new Date(clockEntry.clockedOnAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
            : 'Not yet'}
        </Text>
        <Text style={styles.muted}>Completed jobs visible: {completedToday}</Text>
      </Card>

      {/* Expandable Licences & qualifications */}
      <Card style={styles.card}>
        <Pressable style={styles.accHead} onPress={() => setOpenSec(openSec === 'quals' ? null : 'quals')}>
          <Text style={styles.secTitle}>Licences & qualifications ({quals.length})</Text>
          <Ionicons name={openSec === 'quals' ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.muted} />
        </Pressable>
        {openSec === 'quals' &&
          (quals.length === 0 ? (
            <Text style={styles.muted}>No qualifications recorded.</Text>
          ) : (
            quals.map((q, i) => (
              <View key={i} style={styles.row}>
                <Text style={styles.rowTitle}>{q.name}</Text>
                <Text style={styles.muted}>{q.expires || 'No expiry'}</Text>
              </View>
            ))
          ))}
      </Card>

      {/* Expandable Van equipment */}
      <Card style={styles.card}>
        <Pressable style={styles.accHead} onPress={() => setOpenSec(openSec === 'kit' ? null : 'kit')}>
          <Text style={styles.secTitle}>Van equipment & calibration ({kit.length})</Text>
          <Ionicons name={openSec === 'kit' ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.muted} />
        </Pressable>
        {openSec === 'kit' &&
          (kit.length === 0 ? (
            <Text style={styles.muted}>No calibrated test equipment assigned.</Text>
          ) : (
            kit.map((k, i) => (
              <View key={i} style={styles.row}>
                <Text style={styles.rowTitle}>
                  {k.name} {k.serial ? `(${k.serial})` : ''}
                </Text>
                <Text style={styles.muted}>{k.calDue ? `Cal due ${k.calDue}` : 'OK'}</Text>
              </View>
            ))
          ))}
      </Card>

      {/* Expandable Van stock */}
      <Card style={styles.card}>
        <Pressable style={styles.accHead} onPress={() => setOpenSec(openSec === 'stock' ? null : 'stock')}>
          <Text style={styles.secTitle}>My van stock ({stockItems.length})</Text>
          <Ionicons name={openSec === 'stock' ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.muted} />
        </Pressable>
        {openSec === 'stock' &&
          (stockItems.length === 0 ? (
            <Text style={styles.muted}>No stock items on van.</Text>
          ) : (
            stockItems.map((s) => (
              <View key={s.id} style={styles.row}>
                <Text style={styles.rowTitle}>
                  {s.name} ({s.sku})
                </Text>
                <Text style={[styles.qtyBadge, s.qty <= s.minQty && styles.qtyLow]}>{s.qty} left</Text>
              </View>
            ))
          ))}
      </Card>

      <AppButton label="Sign Out" variant="secondary" onPress={logout} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 15, fontWeight: '800', color: COLORS.head },
  sub: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  card: { gap: 8 },
  accHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  muted: { fontSize: 12, color: COLORS.muted },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
    paddingTop: 6,
  },
  rowTitle: { fontSize: 12, fontWeight: '600', color: COLORS.head },
  qtyBadge: { fontSize: 11, fontWeight: '700', color: COLORS.limeInk },
  qtyLow: { color: COLORS.redInk },
});
