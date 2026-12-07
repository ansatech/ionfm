import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function AssetDetailScreen({
  jobId,
  assetId,
  visitId,
}: {
  jobId: number;
  assetId: number;
  visitId?: number;
}) {
  const { jobs, setSubScreen } = useAppState();
  const job = jobs.find((j) => j.id === jobId);
  const ja = job?.jobAssets?.find((x) => x.id === assetId || x.assetId === assetId);

  if (!job || !ja) return null;
  const a = ja.asset;

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`${a.category} · ${a.assetTag}`}
        title={a.name}
        onBack={() => setSubScreen({ name: 'job', jobId, visitId })}
      />

      <Card style={styles.card}>
        <Row label="Manufacturer" value={a.manufacturer || '—'} />
        <Row label="Model" value={a.model || '—'} />
        <Row label="Serial Number" value={a.serialNumber || '—'} />
        <Row label="Location" value={a.location || '—'} />
        <Row label="Status" value={a.status} />
        <Row label="Condition" value={ja.condition || a.condition || '—'} />
        <Row
          label="Last Service"
          value={a.lastServiceAt ? new Date(a.lastServiceAt).toLocaleDateString('en-GB') : '—'}
        />
        <Row
          label="Next Due"
          value={a.nextServiceDue ? new Date(a.nextServiceDue).toLocaleDateString('en-GB') : '—'}
        />
      </Card>

      {ja.engineerNote && (
        <Card>
          <Text style={styles.noteTitle}>Engineer Note</Text>
          <Text style={styles.noteBody}>{ja.engineerNote}</Text>
        </Card>
      )}

      <AppButton
        label={ja.formStatus === 'TODO' ? 'Open Service Sheet' : `Edit Service Sheet (${ja.formStatus})`}
        onPress={() => setSubScreen({ name: 'form', jobId, assetId: ja.id, visitId })}
      />
    </ScreenContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowVal}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  card: { gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
    paddingBottom: 6,
  },
  rowLabel: { fontSize: 12, color: COLORS.muted },
  rowVal: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  noteTitle: { fontSize: 12, fontWeight: '700', color: COLORS.head, marginBottom: 4 },
  noteBody: { fontSize: 12, color: COLORS.ink },
});
