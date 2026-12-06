import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme';

export function Part6Screen({ jobId }: { jobId: number }) {
  const { user } = useAuth();
  const { jobs, updateJob, setSubScreen, showToast } = useAppState();
  const job = jobs.find((j) => j.id === jobId);

  const [certRef, setCertRef] = useState(job?.part6CertRef || `P6-${job?.jobNumber || ''}`);
  const [notes, setNotes] = useState(
    job?.part6Notes || 'System tested in accordance with BS 5839-1 Part 6.',
  );

  if (!job) return null;

  async function save() {
    await updateJob(job!.id, { part6CertRef: certRef.trim(), part6Notes: notes.trim() });
    showToast(`Part 6 (${certRef.trim()}) saved`);
    setSubScreen({ name: 'job', jobId: job!.id });
  }

  return (
    <ScreenContainer>
      <ScreenHeader
        subtitle={`Job #${job.jobNumber} · ${job.site?.name}`}
        title="Part 6 Sign-Off"
        onBack={() => setSubScreen({ name: 'job', jobId })}
      />

      <Card>
        <Text style={styles.meta}>Lead: {user?.name}</Text>

        <FormField label="Certificate Reference" value={certRef} onChangeText={setCertRef} />

        <FormField
          label="Inspection Declaration & Notes"
          inputStyle={styles.notesInput}
          multiline
          value={notes}
          onChangeText={setNotes}
        />
      </Card>

      <AppButton label="Save sign-off" icon="checkmark" onPress={save} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  meta: { fontSize: 12, fontWeight: '600', color: COLORS.limeInk },
  notesInput: { minHeight: 90, textAlignVertical: 'top' },
});
