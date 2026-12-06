import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AvatarBadge, Card, EmptyCard, ScreenContainer } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

function fmtHM(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function ScheduleScreen() {
  const { user } = useAuth();
  const {
    jobs,
    jobScope,
    setJobScope,
    clockEntry,
    clockOn,
    clockOff,
    loadingData,
    refreshAll,
    setSubScreen,
  } = useAppState();

  return (
    <ScreenContainer>
      <Card style={styles.clockCard}>
        <View style={styles.clockInfo}>
          <AvatarBadge initials={user?.initials || 'U'} color={user?.avatarColor} size={36} />
          <View style={styles.flex1}>
            <Text style={styles.engName}>{user?.name}</Text>
            <Text style={styles.engMeta}>
              {user?.role} · {user?.email}
            </Text>
          </View>
        </View>

        {!clockEntry ? (
          <Pressable style={styles.clockOnBtn} onPress={clockOn}>
            <Ionicons name="time-outline" size={14} color="#fff" />
            <Text style={styles.clockOnText}>Clock on</Text>
          </Pressable>
        ) : clockEntry.clockedOffAt ? (
          <View style={styles.clockPill}>
            <Text style={styles.clockPillText}>Off {fmtHM(clockEntry.clockedOffAt)}</Text>
          </View>
        ) : (
          <View style={[styles.clockPill, styles.clockPillOn]}>
            <Text style={styles.clockPillOnText}>On {fmtHM(clockEntry.clockedOnAt)}</Text>
            <Pressable onPress={clockOff}>
              <Text style={styles.clockOffLink}>Clock off</Text>
            </Pressable>
          </View>
        )}
      </Card>

      <Card style={styles.dateRow}>
        <Text style={styles.dateTitle}>Live Jobs ({jobs.length})</Text>
        <View style={styles.dateActions}>
          {user?.engineerId ? (
            <View style={styles.scopeGroup}>
              <Pressable
                style={[styles.scopeBtn, jobScope === 'mine' && styles.scopeBtnOn]}
                onPress={() => setJobScope('mine')}
              >
                <Text style={[styles.scopeText, jobScope === 'mine' && styles.scopeTextOn]}>
                  My Jobs
                </Text>
              </Pressable>
              <Pressable
                style={[styles.scopeBtn, jobScope === 'all' && styles.scopeBtnOn]}
                onPress={() => setJobScope('all')}
              >
                <Text style={[styles.scopeText, jobScope === 'all' && styles.scopeTextOn]}>
                  All Jobs
                </Text>
              </Pressable>
            </View>
          ) : null}
          <Pressable style={styles.refreshBtn} onPress={refreshAll}>
            {loadingData ? (
              <ActivityIndicator size="small" color={COLORS.limeDeep} />
            ) : (
              <Ionicons name="refresh-outline" size={16} color={COLORS.head} />
            )}
          </Pressable>
        </View>
      </Card>

      {jobs.length === 0 ? (
        <EmptyCard
          icon="briefcase-outline"
          title="No jobs in database"
          subtitle="Create jobs in the web portal (ionfm.ansatech.uk) and tap refresh to see them here."
        />
      ) : (
        jobs.map((j) => (
          <Card
            key={j.id}
            style={styles.visitCard}
            onPress={() => setSubScreen({ name: 'job', jobId: j.id })}
          >
            <View style={styles.visitTop}>
              <Text style={styles.timeSlot}>
                #{j.jobNumber} · {j.type}
              </Text>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{j.status}</Text>
              </View>
            </View>

            <Text style={styles.visitTitle}>{j.name}</Text>
            <Text style={styles.visitClient}>
              {j.client?.name} — {j.site?.name}
            </Text>
            {j.site?.address ? (
              <Text style={styles.visitAddr}>
                {j.site.address} {j.site.postcode || ''}
              </Text>
            ) : null}

            <View style={styles.visitTags}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>P{j.priority}</Text>
              </View>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{j.category}</Text>
              </View>
              {j.orderRef ? (
                <View style={styles.tag}>
                  <Text style={styles.tagText}>{j.orderRef}</Text>
                </View>
              ) : null}
            </View>
          </Card>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  clockCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  clockInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  engName: { fontSize: 14, fontWeight: '700', color: COLORS.head },
  engMeta: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  clockOnBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.lime,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  clockOnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  clockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.soft,
  },
  clockPillOn: { backgroundColor: COLORS.limeSoft, borderWidth: 1, borderColor: COLORS.limeLine },
  clockPillText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  clockPillOnText: { fontSize: 11, fontWeight: '700', color: COLORS.limeInk },
  clockOffLink: { fontSize: 11, fontWeight: '700', color: COLORS.redInk, textDecorationLine: 'underline' },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dateTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  dateActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  scopeGroup: {
    flexDirection: 'row',
    backgroundColor: COLORS.soft,
    borderRadius: 8,
    padding: 2,
    gap: 2,
  },
  scopeBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  scopeBtnOn: { backgroundColor: COLORS.card },
  scopeText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  scopeTextOn: { color: COLORS.limeInk, fontWeight: '700' },
  refreshBtn: { padding: 6, borderRadius: 8, backgroundColor: COLORS.soft },
  visitCard: { padding: 14, gap: 6 },
  visitTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeSlot: { fontSize: 12, fontWeight: '700', color: COLORS.limeInk },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: COLORS.soft },
  statusText: { fontSize: 11, fontWeight: '700', color: COLORS.head },
  visitTitle: { fontSize: 15, fontWeight: '700', color: COLORS.head },
  visitClient: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  visitAddr: { fontSize: 12, color: COLORS.muted },
  visitTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tag: { backgroundColor: COLORS.soft, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagText: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
});
