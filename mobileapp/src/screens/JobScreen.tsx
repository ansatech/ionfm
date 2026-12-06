import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SignaturePad } from '../components/SignaturePad';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function JobScreen({ jobId }: { jobId: number }) {
  const { jobs, loadJobDetail, updateJob, uploadAttachment, sendGpsPing, setSubScreen, showToast } =
    useAppState();
  const job = jobs.find((j) => j.id === jobId);

  const [outcome, setOutcome] = useState(job?.completionOutcome || '');
  const [customerName, setCustomerName] = useState(job?.customerName || '');
  const [engineerNotes, setEngineerNotes] = useState(job?.engineerNotes || '');
  const [customerSigned, setCustomerSigned] = useState(Boolean(job?.customerSigned));
  const [engineerSigned, setEngineerSigned] = useState(Boolean(job?.engineerSigned));
  const [customerSigData, setCustomerSigData] = useState<string | null>(null);
  const [engineerSigData, setEngineerSigData] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadJobDetail(jobId).then((loaded) => {
      setOutcome(loaded.completionOutcome || '');
      setCustomerName(loaded.customerName || '');
      setEngineerNotes(loaded.engineerNotes || '');
      setCustomerSigned(Boolean(loaded.customerSigned));
      setEngineerSigned(Boolean(loaded.engineerSigned));
    }).catch(() => {});
  }, [jobId]);

  if (!job) return null;

  const materials = job.materials || [];
  const pos = job.purchaseOrders || [];
  const attachments = job.attachments || [];

  async function setStatus(status: string, label: string) {
    await updateJob(job!.id, { status, subStatus: null });
    if (status === 'PROGRESS') sendGpsPing('job_start', job!.id);
    if (status === 'COMPLETED') sendGpsPing('job_complete', job!.id);
    showToast(label);
  }

  function handleWebPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !job) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      await uploadAttachment(job.id, {
        kind: 'photo',
        filename: file.name,
        mimeType: file.type || 'image/png',
        dataUrl: reader.result,
      });
      showToast(`Uploaded ${file.name}`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function saveSignOff() {
    if (!outcome) {
      showToast('Select a completion outcome first');
      return;
    }
    const nextStatus =
      outcome === 'Completed'
        ? 'COMPLETED'
        : outcome === 'Parts required' || outcome === 'Return visit' || outcome === 'No access'
          ? 'PARTS'
          : job!.status;
    if (customerSigData) {
      await uploadAttachment(job!.id, {
        kind: 'customer_sig',
        filename: `customer-sig-${job!.jobNumber}.svg`,
        mimeType: 'image/svg+xml',
        dataUrl: customerSigData,
      });
    }
    if (engineerSigData) {
      await uploadAttachment(job!.id, {
        kind: 'engineer_sig',
        filename: `engineer-sig-${job!.jobNumber}.svg`,
        mimeType: 'image/svg+xml',
        dataUrl: engineerSigData,
      });
    }
    await updateJob(job!.id, {
      status: nextStatus,
      subStatus: nextStatus === 'PARTS' ? outcome : null,
      completionOutcome: outcome,
      customerName: customerName.trim() || null,
      engineerNotes: engineerNotes.trim() || null,
      customerSigned,
      engineerSigned,
    });
    if (nextStatus === 'COMPLETED') sendGpsPing('job_complete', job!.id);
    showToast('Sign-off & signatures saved');
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`Job #${job.jobNumber} · ${job.orderRef || job.category}`}
        title={job.name}
        onBack={() => setSubScreen({ name: 'none' })}
      />

      <Card style={styles.wfCard}>
        <Text style={styles.secTitle}>Current Status: {job.status}</Text>
        <View style={styles.wfBtnRow}>
          {job.status === 'NEW' && (
            <AppButton
              label="Accept / Allocate"
              style={styles.wfBtn}
              onPress={() => setStatus('ALLOCATED', 'Marked Allocated')}
            />
          )}
          {(job.status === 'NEW' || job.status === 'ALLOCATED') && (
            <AppButton
              label="Start Job"
              style={styles.wfBtn}
              onPress={() => setStatus('PROGRESS', 'Job In Progress')}
            />
          )}
          {job.status === 'PROGRESS' && (
            <AppButton
              label="Mark Complete"
              variant="blue"
              style={styles.wfBtn}
              onPress={() => setStatus('COMPLETED', 'Job Completed')}
            />
          )}
        </View>
      </Card>

      <Card>
        <Text style={styles.secTitle}>Site & Access</Text>
        <Text style={styles.boldText}>{job.client?.name}</Text>
        <Text style={styles.subBold}>{job.site?.name}</Text>
        {job.site?.address ? (
          <Text style={styles.bodyText}>
            {job.site.address} {job.site.postcode || ''}
          </Text>
        ) : null}
        {job.site?.accessNotes ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteLabel}>Access notes:</Text>
            <Text style={styles.bodyText}>{job.site.accessNotes}</Text>
          </View>
        ) : null}
        {job.description ? <Text style={styles.bodyText}>{job.description}</Text> : null}
      </Card>

      <Card>
        <View style={styles.secHead}>
          <Text style={styles.secTitle}>Materials ({materials.length})</Text>
          <AppButton
            label="+ Add material"
            variant="small"
            onPress={() => setSubScreen({ name: 'mat', jobId: job.id })}
          />
        </View>
        {materials.length === 0 ? (
          <Text style={styles.emptySub}>No materials booked to this job yet.</Text>
        ) : (
          materials.map((m) => (
            <View key={m.id} style={styles.listRow}>
              <Text style={[styles.rowTitle, styles.flex1]}>
                {m.qty}× {m.name}
              </Text>
              <Text style={styles.rowSub}>£{(m.qty * m.unitPrice).toFixed(2)}</Text>
            </View>
          ))
        )}
      </Card>

      <Card>
        <View style={styles.secHead}>
          <Text style={styles.secTitle}>Purchase Orders ({pos.length})</Text>
          <AppButton
            label="+ Raise PO"
            variant="small"
            onPress={() => setSubScreen({ name: 'po', jobId: job.id })}
          />
        </View>
        {pos.length === 0 ? (
          <Text style={styles.emptySub}>No purchase orders raised.</Text>
        ) : (
          pos.map((p) => (
            <View key={p.id} style={styles.listRow}>
              <View style={styles.flex1}>
                <Text style={styles.rowTitle}>
                  {p.poNumber} · {p.supplier}
                </Text>
                <Text style={styles.rowSub}>
                  {p.qty}× {p.description}
                </Text>
              </View>
              <Text style={styles.rowTitle}>£{p.total.toFixed(2)}</Text>
            </View>
          ))
        )}
      </Card>

      <Card>
        <View style={styles.secHead}>
          <Text style={styles.secTitle}>Site Photos &amp; Signatures ({attachments.length})</Text>
          {Platform.OS === 'web' ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleWebPhotoChange}
              />
              <AppButton
                label="+ Add photo"
                variant="small"
                onPress={() => fileRef.current?.click()}
              />
            </>
          ) : null}
        </View>
        {attachments.length === 0 ? (
          <Text style={styles.emptySub}>No site photos or signatures uploaded yet.</Text>
        ) : (
          <View style={styles.photoGrid}>
            {attachments.map((att) => (
              <View key={att.id} style={styles.photoCard}>
                {Platform.OS === 'web' ? (
                  <img
                    src={att.dataUrl}
                    alt={att.filename}
                    style={{
                      width: '100%',
                      height: 64,
                      objectFit: 'contain',
                      backgroundColor: '#fff',
                      borderRadius: 4,
                    }}
                  />
                ) : (
                  <Image source={{ uri: att.dataUrl }} style={styles.photoThumb} resizeMode="contain" />
                )}
                <Text style={styles.photoLabel} numberOfLines={1}>
                  {att.kind === 'customer_sig'
                    ? 'Customer Sig'
                    : att.kind === 'engineer_sig'
                      ? 'Engineer Sig'
                      : att.filename}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card>
        <View style={styles.secHead}>
          <Text style={styles.secTitle}>Compliance</Text>
          <AppButton
            label={job.part6CertRef ? `Part 6: ${job.part6CertRef}` : 'Open Part 6'}
            variant="small"
            onPress={() => setSubScreen({ name: 'p6', jobId: job.id })}
          />
        </View>
      </Card>

      <Card>
        <Text style={styles.secTitle}>Completion Sign-Off</Text>
        <View style={styles.outcomeRow}>
          {(['Completed', 'Parts required', 'Return visit', 'No access'] as const).map((o) => {
            const on = outcome === o;
            return (
              <Pressable
                key={o}
                style={[styles.outcomeChip, on && styles.outcomeChipOn]}
                onPress={() => setOutcome(o)}
              >
                <Text style={[styles.outcomeText, on && styles.outcomeTextOn]}>{o}</Text>
              </Pressable>
            );
          })}
        </View>

        <FormField
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Customer / site contact name"
        />
        <FormField
          inputStyle={styles.notesInput}
          multiline
          value={engineerNotes}
          onChangeText={setEngineerNotes}
          placeholder="Work carried out / remedial notes..."
        />

        <SignaturePad
          label="Customer signature"
          signed={customerSigned}
          onSignedChange={setCustomerSigned}
          onSignatureData={setCustomerSigData}
        />
        <SignaturePad
          label="Engineer signature"
          signed={engineerSigned}
          onSignedChange={setEngineerSigned}
          onSignatureData={setEngineerSigData}
        />

        <AppButton label="Save sign-off" icon="checkmark-done" onPress={saveSignOff} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  flex1: { flex: 1 },
  wfCard: { padding: 12, gap: 10 },
  wfBtnRow: { flexDirection: 'row', gap: 8 },
  wfBtn: { flex: 1, paddingVertical: 11 },
  secHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  boldText: { fontSize: 14, fontWeight: '700', color: COLORS.head },
  subBold: { fontSize: 13, fontWeight: '600', color: COLORS.ink },
  bodyText: { fontSize: 12, color: COLORS.ink, lineHeight: 18 },
  noteBox: { backgroundColor: COLORS.soft, borderRadius: 8, padding: 8, gap: 2 },
  noteLabel: { fontSize: 11, fontWeight: '700', color: COLORS.head },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  rowTitle: { fontSize: 13, fontWeight: '600', color: COLORS.head },
  rowSub: { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  emptySub: { fontSize: 12, color: COLORS.muted },
  outcomeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  outcomeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
  },
  outcomeChipOn: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  outcomeText: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
  outcomeTextOn: { color: COLORS.limeInk, fontWeight: '700' },
  notesInput: { minHeight: 68, textAlignVertical: 'top' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoCard: {
    width: 100,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
    padding: 4,
    gap: 4,
  },
  photoThumb: { width: '100%', height: 64, backgroundColor: '#fff', borderRadius: 4 },
  photoLabel: { fontSize: 10, fontWeight: '600', color: COLORS.head },
});
