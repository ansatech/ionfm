import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, Card, EmptyCard, ScreenContainer } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

function formatDayHeading(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}

function formatDuration(startIso?: string | null, endIso?: string | null): string {
  if (!startIso) return '0h 00m';
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  const mins = Math.max(0, Math.floor((end - start) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function openMaps(address?: string | null, postcode?: string | null) {
  const q = encodeURIComponent([address, postcode].filter(Boolean).join(', '));
  if (!q) return;
  const url = `https://www.google.com/maps/search/?api=1&query=${q}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
  else Linking.openURL(url).catch(() => {});
}

function callTel(phone?: string | null) {
  if (!phone) return;
  Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => {});
}

export function ScheduleScreen() {
  const { user } = useAuth();
  const {
    visits,
    jobs,
    selectedDate,
    shiftDate,
    setSelectedDate,
    clockEntry,
    clockOn,
    clockOff,
    loadingData,
    refreshAll,
    setSubScreen,
    jobScope,
    setJobScope,
  } = useAppState();

  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const isClockedOn = Boolean(clockEntry && !clockEntry.clockedOffAt);
  const isClockedOff = Boolean(clockEntry && clockEntry.clockedOffAt);
  const todayStr = new Date().toISOString().slice(0, 10);

  // Fallback for open jobs that have no JobVisit rows yet
  const visitJobIds = new Set(visits.map((v) => v.jobId));
  const fallbackJobs =
    selectedDate === todayStr
      ? jobs.filter((j) => ['NEW', 'ALLOCATED', 'PROGRESS', 'PARTS'].includes(j.status) && !visitJobIds.has(j.id))
      : [];

  return (
    <ScreenContainer
      contentStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loadingData} onRefresh={refreshAll} />}
    >
      {/* Clock on/off + live duration */}
      <Card style={styles.clockCard}>
        <View>
          <Text style={styles.clockTitle}>
            {isClockedOn
              ? `Clocked On · ${formatDuration(clockEntry?.clockedOnAt)}`
              : isClockedOff
                ? `Shift Complete · ${formatDuration(clockEntry?.clockedOnAt, clockEntry?.clockedOffAt)}`
                : 'Not Clocked On'}
          </Text>
          <Text style={styles.clockSub} key={tick}>
            {clockEntry?.clockedOnAt
              ? `Started ${new Date(clockEntry.clockedOnAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
              : 'Tap Clock On before starting travel'}
          </Text>
        </View>
        {!isClockedOff && (
          <AppButton
            label={isClockedOn ? 'Clock Off' : 'Clock On'}
            variant={isClockedOn ? 'secondary' : 'primary'}
            onPress={isClockedOn ? clockOff : clockOn}
          />
        )}
      </Card>

      {/* Date switcher */}
      <View style={styles.dayBar}>
        <Pressable style={styles.dayArrow} onPress={() => shiftDate(-1)}>
          <Ionicons name="chevron-back" size={18} color={COLORS.head} />
        </Pressable>
        <View style={styles.dayCenter}>
          <Text style={styles.dayLabel}>{formatDayHeading(selectedDate)}</Text>
          {selectedDate !== todayStr && (
            <Pressable onPress={() => setSelectedDate(todayStr)}>
              <Text style={styles.todayLink}>Jump to Today</Text>
            </Pressable>
          )}
        </View>
        <Pressable style={styles.dayArrow} onPress={() => shiftDate(1)}>
          <Ionicons name="chevron-forward" size={18} color={COLORS.head} />
        </Pressable>
      </View>

      {user?.engineerId && (
        <View style={styles.scopeRow}>
          {(['mine', 'all'] as const).map((sc) => (
            <Pressable
              key={sc}
              style={[styles.scopeChip, jobScope === sc && styles.scopeChipActive]}
              onPress={() => setJobScope(sc)}
            >
              <Text style={[styles.scopeText, jobScope === sc && styles.scopeTextActive]}>
                {sc === 'mine' ? 'My visits' : 'All team'}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Text style={styles.sectionTitle}>
        Visits ({visits.length + fallbackJobs.length})
      </Text>

      {visits.length === 0 && fallbackJobs.length === 0 ? (
        <EmptyCard message="No visits booked for this day." />
      ) : (
        <>
          {visits.map((v) => {
            const j = v.job;
            if (!j) return null;
            const coEngineers = (j.visits || [])
              .filter((other) => other.date === v.date && other.engineerId !== v.engineerId)
              .map((other) => other.engineer.name);
            const activeState = v.outcome === 'Travelling' || v.outcome === 'On site';

            return (
              <Card key={v.id} style={[styles.visitCard, activeState && styles.visitCardActive]}>
                <View style={styles.topRow}>
                  <Text style={styles.timeBadge}>
                    {v.startTime}–{v.endTime} · #{j.jobNumber}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      v.outcome === 'On site'
                        ? styles.pillLime
                        : v.outcome === 'Travelling'
                          ? styles.pillAmber
                          : styles.pillSoft,
                    ]}
                  >
                    <Text style={styles.statusText}>{v.outcome}</Text>
                  </View>
                </View>

                <Text style={styles.jobTitle}>{j.name}</Text>
                <Text style={styles.clientLine}>
                  {j.client.name} · {j.site.name}
                </Text>

                {j.site.address && (
                  <Text style={styles.addrLine}>
                    {j.site.address} {j.site.postcode ? `(${j.site.postcode})` : ''}
                  </Text>
                )}

                {coEngineers.length > 0 && (
                  <View style={styles.coRow}>
                    <Ionicons name="people-outline" size={13} color={COLORS.limeInk} />
                    <Text style={styles.coText}>With {coEngineers.join(', ')}</Text>
                  </View>
                )}

                {j.engineerNoteImportant && j.officeNotesForEngineer && (
                  <View style={styles.impBanner}>
                    <Ionicons name="warning" size={14} color={COLORS.amberInk} />
                    <Text style={styles.impText}>Important: {j.officeNotesForEngineer}</Text>
                  </View>
                )}

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {j.jobAssets?.length || 0} assets · {j.attachments?.length || 0} files
                  </Text>
                  {v.isReturn && <Text style={styles.returnTag}>Return visit</Text>}
                </View>

                <View style={styles.actionRow}>
                  {(j.site.address || j.site.postcode) && (
                    <AppButton
                      label="Navigate"
                      variant="secondary"
                      style={styles.smallBtn}
                      onPress={() => openMaps(j.site.address, j.site.postcode)}
                    />
                  )}
                  {j.site.contactPhone && (
                    <AppButton
                      label="Call site"
                      variant="secondary"
                      style={styles.smallBtn}
                      onPress={() => callTel(j.site.contactPhone)}
                    />
                  )}
                  <AppButton
                    label={activeState ? 'Continue job' : 'Open job'}
                    style={styles.openBtn}
                    onPress={() => setSubScreen({ name: 'job', jobId: j.id, visitId: v.id })}
                  />
                </View>
              </Card>
            );
          })}

          {fallbackJobs.map((j) => (
            <Card key={`fb-${j.id}`} style={styles.visitCard}>
              <View style={styles.topRow}>
                <Text style={styles.timeBadge}>Unbooked · #{j.jobNumber}</Text>
                <View style={[styles.statusPill, styles.pillSoft]}>
                  <Text style={styles.statusText}>{j.status}</Text>
                </View>
              </View>
              <Text style={styles.jobTitle}>{j.name}</Text>
              <Text style={styles.clientLine}>
                {j.client.name} · {j.site.name}
              </Text>
              <AppButton
                label="Open job"
                style={{ marginTop: 10 }}
                onPress={() => setSubScreen({ name: 'job', jobId: j.id })}
              />
            </Card>
          ))}
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 10 },
  clockCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  clockTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  clockSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  dayBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 8,
  },
  dayArrow: { padding: 6, borderRadius: 8, backgroundColor: COLORS.soft },
  dayCenter: { alignItems: 'center' },
  dayLabel: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  todayLink: { fontSize: 11, fontWeight: '700', color: COLORS.limeInk, marginTop: 2 },
  scopeRow: { flexDirection: 'row', gap: 8 },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
  },
  scopeChipActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  scopeText: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  scopeTextActive: { color: COLORS.limeInk, fontWeight: '700' },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase' },
  visitCard: { gap: 4, borderRadius: 18 },
  visitCardActive: { borderColor: COLORS.lime, borderWidth: 1.5 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeBadge: { fontSize: 12, fontWeight: '800', color: COLORS.head },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  pillLime: { backgroundColor: COLORS.limeSoft },
  pillAmber: { backgroundColor: COLORS.amberSoft },
  pillSoft: { backgroundColor: COLORS.soft },
  statusText: { fontSize: 10, fontWeight: '700', color: COLORS.head },
  jobTitle: { fontSize: 14, fontWeight: '700', color: COLORS.head, marginTop: 2 },
  clientLine: { fontSize: 12, color: COLORS.ink },
  addrLine: { fontSize: 11, color: COLORS.muted },
  coRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.limeSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  coText: { fontSize: 11, fontWeight: '600', color: COLORS.limeInk },
  impBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.amberSoft,
    padding: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  impText: { flex: 1, fontSize: 11, fontWeight: '600', color: COLORS.amberInk },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  metaText: { fontSize: 11, color: COLORS.muted },
  returnTag: { fontSize: 10, fontWeight: '700', color: COLORS.amberInk },
  actionRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  smallBtn: { paddingHorizontal: 10 },
  openBtn: { flex: 1 },
});
