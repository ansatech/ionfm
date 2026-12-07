import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SignaturePad } from '../components/SignaturePad';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

const OUTCOMES = [
  'Complete',
  'End of day',
  'Parts required',
  'Quote required',
  'Follow-up required',
  'No access',
] as const;

export function JobScreen({ jobId, visitId }: { jobId: number; visitId?: number }) {
  const {
    jobs,
    visits,
    clockEntry,
    loadJobDetail,
    updateVisit,
    receivePo,
    uploadAttachment,
    sendGpsPing,
    setSubScreen,
    showToast,
  } = useAppState();
  const job = jobs.find((j) => j.id === jobId);
  const visit =
    (visitId ? job?.visits?.find((v) => v.id === visitId) || visits.find((v) => v.id === visitId) : null) ||
    job?.visits?.[0];

  const [workCarriedOut, setWorkCarriedOut] = useState(visit?.workCarriedOut || job?.engineerNotes || '');
  const [officeOnlyNote, setOfficeOnlyNote] = useState(visit?.officeOnlyNote || '');
  const [outcome, setOutcome] = useState(
    OUTCOMES.includes((visit?.outcome || '') as (typeof OUTCOMES)[number]) ? visit!.outcome : '',
  );
  const [partsNeeded, setPartsNeeded] = useState(visit?.partsNeeded || '');
  const [customerName, setCustomerName] = useState(visit?.customerName || job?.customerName || '');
  const [customerPos, setCustomerPos] = useState(visit?.customerPosition || '');
  const [customerSigData, setCustomerSigData] = useState<string | null>(null);
  const [engineerSigData, setEngineerSigData] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [noPhotoPrompt, setNoPhotoPrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadJobDetail(jobId)
      .then((loaded) => {
        const v = (visitId ? loaded.visits?.find((x) => x.id === visitId) : null) || loaded.visits?.[0];
        if (v) {
          setWorkCarriedOut(v.workCarriedOut || loaded.engineerNotes || '');
          setOfficeOnlyNote(v.officeOnlyNote || '');
          setPartsNeeded(v.partsNeeded || '');
          setCustomerName(v.customerName || loaded.customerName || '');
          setCustomerPos(v.customerPosition || '');
          if (OUTCOMES.includes(v.outcome as (typeof OUTCOMES)[number])) setOutcome(v.outcome);
        }
      })
      .catch(() => {});
  }, [jobId, visitId]);

  if (!job) return null;

  const isClockedOn = Boolean(clockEntry && !clockEntry.clockedOffAt);
  const isFinished =
    Boolean(visit && !['Booked', 'Travelling', 'On site'].includes(visit.outcome)) ||
    ['COMPLETED', 'REQINV', 'INVOICED'].includes(job.status);
  const isOnSite = visit ? visit.outcome === 'On site' : job.status === 'PROGRESS';
  const isTravelling = visit?.outcome === 'Travelling';
  const unlocked = isOnSite || isFinished;

  const coEngineers = (job.visits || [])
    .filter((v) => v.date === visit?.date && v.id !== visit?.id)
    .map((v) => v.engineer.name);

  const siteHistoryJobs = jobs.filter((j) => j.site.id === job.site.id && j.id !== job.id);
  const jobAssets = job.jobAssets || [];
  const costLines = job.costLines || [];
  const materials = job.materials || [];
  const pos = job.purchaseOrders || [];
  const attachments = job.attachments || [];
  const photos = attachments.filter((a) => a.kind === 'photo');

  async function handleTravel() {
    if (!isClockedOn) {
      showToast('Clock on first before starting travel');
      return;
    }
    if (!visit) {
      showToast('No visit booked on this job');
      return;
    }
    await updateVisit(job!.id, visit.id, { action: 'start-travel' });
    sendGpsPing('start_travel', job!.id);
    showToast('Travel started');
  }

  async function handleArrive() {
    if (!isClockedOn) {
      showToast('Clock on first before arriving on site');
      return;
    }
    if (!visit) {
      showToast('No visit booked on this job');
      return;
    }
    await updateVisit(job!.id, visit.id, { action: 'arrive' });
    sendGpsPing('arrive_site', job!.id);
    showToast('Arrived on site — job unlocked');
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

  async function submitFinish(skipPhotoCheck = false) {
    if (!workCarriedOut.trim()) {
      showToast('Enter work carried out first');
      return;
    }
    if (!outcome) {
      showToast('Select a job status');
      return;
    }
    if (outcome === 'Complete') {
      const pendingAssets = jobAssets.filter((ja) => ja.formStatus === 'TODO');
      if (pendingAssets.length > 0) {
        showToast(`Complete ${pendingAssets.length} asset service sheet(s) before marking Complete`);
        return;
      }
    }
    if (outcome === 'Parts required' && !partsNeeded.trim()) {
      showToast('Enter parts needed');
      return;
    }
    if (!skipPhotoCheck && photos.length === 0) {
      setNoPhotoPrompt(true);
      return;
    }

    setSaving(true);
    try {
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
      if (visit) {
        await updateVisit(job!.id, visit.id, {
          action: 'complete',
          outcome,
          workCarriedOut: workCarriedOut.trim(),
          officeOnlyNote: officeOnlyNote.trim() || null,
          partsNeeded: partsNeeded.trim() || null,
          customerName: customerName.trim() || null,
          customerPosition: customerPos.trim() || null,
          customerSigUrl: customerSigData || undefined,
          engineerSigUrl: engineerSigData || undefined,
        });
      }
      if (outcome === 'Complete') sendGpsPing('job_complete', job!.id);
      showToast(`Visit finished (${outcome})`);
    } finally {
      setSaving(false);
      setNoPhotoPrompt(false);
    }
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`#${job.jobNumber} · ${job.client.name} — ${job.site.name}`}
        title={job.name}
        onBack={() => setSubScreen({ name: 'none' })}
      />

      {/* 50/50 Travel & Site Timer Bar */}
      {visit && !isFinished && (
        <View style={styles.timerRow}>
          <Pressable
            style={[styles.timerBtn, isTravelling && styles.timerBtnActiveAmber]}
            onPress={handleTravel}
          >
            <Ionicons name="car-outline" size={16} color={isTravelling ? COLORS.amberInk : COLORS.head} />
            <Text style={styles.timerBtnText}>
              {isTravelling ? `Travelling (${visit.travelStartedAt || 'now'})` : 'Start travel'}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.timerBtn, isOnSite && styles.timerBtnActiveLime]}
            onPress={handleArrive}
          >
            <Ionicons name="location-outline" size={16} color={isOnSite ? COLORS.limeInk : COLORS.head} />
            <Text style={styles.timerBtnText}>
              {isOnSite ? `On site (${visit.arrivedAt || 'now'})` : 'Arrived on site'}
            </Text>
          </Pressable>
        </View>
      )}

      {!unlocked && (
        <View style={styles.lockBanner}>
          <Ionicons name="lock-closed-outline" size={15} color={COLORS.amberInk} />
          <Text style={styles.lockText}>Tap "Arrived on site" to unlock forms, photos, materials and sign-off.</Text>
        </View>
      )}

      {job.engineerNoteImportant && job.officeNotesForEngineer && (
        <View style={styles.impBanner}>
          <Ionicons name="warning" size={16} color={COLORS.amberInk} />
          <View style={{ flex: 1 }}>
            <Text style={styles.impTitle}>Important office note</Text>
            <Text style={styles.impBody}>{job.officeNotesForEngineer}</Text>
          </View>
        </View>
      )}

      <Card style={styles.card}>
        {job.description && <Text style={styles.desc}>{job.description}</Text>}
        {job.site.accessNotes && <Text style={styles.access}>Access: {job.site.accessNotes}</Text>}
        <View style={styles.ctxRow}>
          {job.site.contactPhone && (
            <AppButton
              label={`Call ${job.site.contactName || 'site'}`}
              variant="secondary"
              style={styles.ctxBtn}
              onPress={() => Linking.openURL(`tel:${job.site.contactPhone!.replace(/\s+/g, '')}`).catch(() => {})}
            />
          )}
          <AppButton
            label={`Site history (${siteHistoryJobs.length})`}
            variant="secondary"
            style={styles.ctxBtn}
            onPress={() => setHistoryOpen(true)}
          />
        </View>
        {coEngineers.length > 0 && (
          <Text style={styles.coText}>Also on this job today: {coEngineers.join(', ')}</Text>
        )}
      </Card>

      {/* Assets to service */}
      <Card style={styles.card}>
        <Text style={styles.secTitle}>Assets to service ({jobAssets.length})</Text>
        {jobAssets.length === 0 ? (
          <Text style={styles.muted}>No specific assets linked to this job.</Text>
        ) : (
          jobAssets.map((ja) => (
            <View key={ja.id} style={styles.assetRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>
                  {ja.asset.name} ({ja.asset.assetTag})
                </Text>
                <Text style={styles.muted}>
                  {ja.asset.category} · Status: {ja.formStatus}
                </Text>
              </View>
              <View style={styles.assetBtns}>
                <AppButton
                  label="Details"
                  variant="secondary"
                  style={styles.miniBtn}
                  onPress={() => setSubScreen({ name: 'asset', jobId: job.id, assetId: ja.id, visitId: visit?.id })}
                />
                <AppButton
                  label={ja.formStatus === 'TODO' ? 'Form' : ja.formStatus}
                  disabled={!unlocked}
                  style={styles.miniBtn}
                  onPress={() => setSubScreen({ name: 'form', jobId: job.id, assetId: ja.id, visitId: visit?.id })}
                />
              </View>
            </View>
          ))
        )}
      </Card>

      {/* Photos */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.secTitle}>Photos ({photos.length})</Text>
          <AppButton
            label="+ Add photo"
            variant="secondary"
            disabled={!unlocked}
            onPress={() => {
              if (Platform.OS === 'web') fileRef.current?.click();
              else showToast('Use mobile camera/file upload');
            }}
          />
        </View>
        {Platform.OS === 'web' && (
          <input
            ref={(el) => {
              fileRef.current = el;
            }}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleWebPhotoChange}
          />
        )}
        <View style={styles.photoGrid}>
          {photos.map((att) => (
            <View key={att.id} style={styles.photoBox}>
              <Image source={{ uri: att.dataUrl }} style={styles.photoThumb} />
              <Text style={styles.photoName} numberOfLines={1}>
                {att.filename}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      {/* Materials */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.secTitle}>Materials ({costLines.length + materials.length})</Text>
          <AppButton
            label="+ Add materials"
            variant="secondary"
            disabled={!unlocked}
            onPress={() => setSubScreen({ name: 'mat', jobId: job.id, visitId: visit?.id })}
          />
        </View>
        {costLines.map((l) => (
          <Text key={`cl-${l.id}`} style={styles.lineItem}>
            • {l.qty}× {l.description} {l.tbc ? '(Cost TBC)' : ''}
          </Text>
        ))}
        {materials.map((m) => (
          <Text key={`m-${m.id}`} style={styles.lineItem}>
            • {m.qty}× {m.name} (£{(m.qty * m.unitPrice).toFixed(2)})
          </Text>
        ))}
      </Card>

      {/* Purchase Orders + on-phone receipt */}
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.secTitle}>Purchase orders ({pos.length})</Text>
          <AppButton
            label="+ Raise PO"
            variant="secondary"
            disabled={!unlocked}
            onPress={() => setSubScreen({ name: 'po', jobId: job.id, visitId: visit?.id })}
          />
        </View>
        {pos.map((po) => (
          <View key={po.id} style={styles.poBox}>
            <View style={styles.rowBetween}>
              <Text style={styles.itemTitle}>
                {po.poNumber} · {po.supplier}
              </Text>
              <Text style={styles.muted}>{po.status}</Text>
            </View>
            <Text style={styles.muted}>
              {po.description} · £{po.total.toFixed(2)} ({po.deliveryType || 'Collection'})
            </Text>
            {po.lines && po.lines.length > 0 && po.status !== 'RECEIVED' && unlocked && (
              <AppButton
                label={po.deliveryType === 'Delivery' ? 'Mark Arrived (Full)' : 'Mark Collected (Full)'}
                variant="secondary"
                style={{ marginTop: 6 }}
                onPress={() =>
                  receivePo(
                    po.id,
                    job.id,
                    po.lines!.map((l) => ({ lineId: l.id, receivedQty: l.qty })),
                  )
                }
              />
            )}
          </View>
        ))}
      </Card>

      {/* Sign-Off */}
      <Card style={styles.card}>
        <Text style={styles.secTitle}>Work & Sign-Off</Text>
        <FormField
          label="Work carried out * (client-facing)"
          value={workCarriedOut}
          onChangeText={setWorkCarriedOut}
          editable={unlocked && !isFinished}
          placeholder="Summary of work completed..."
          multiline
          numberOfLines={3}
        />
        <FormField
          label="Engineer notes (office-only)"
          value={officeOnlyNote}
          onChangeText={setOfficeOnlyNote}
          editable={unlocked && !isFinished}
          placeholder="Private notes for office review..."
          multiline
          numberOfLines={2}
        />

        <Text style={styles.subLabel}>Job status *</Text>
        <View style={styles.chipWrap}>
          {OUTCOMES.map((o) => {
            const active = outcome === o;
            return (
              <Pressable
                key={o}
                disabled={!unlocked || isFinished}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setOutcome(o)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{o}</Text>
              </Pressable>
            );
          })}
        </View>

        {outcome === 'Parts required' && (
          <FormField
            label="Parts needed *"
            value={partsNeeded}
            onChangeText={setPartsNeeded}
            editable={unlocked && !isFinished}
            placeholder="List parts required for return visit..."
          />
        )}

        {outcome !== 'No access' && outcome !== 'End of day' && (
          <>
            <FormField
              label="Customer name"
              value={customerName}
              onChangeText={setCustomerName}
              editable={unlocked && !isFinished}
              placeholder="Site contact name"
            />
            <FormField
              label="Customer position"
              value={customerPos}
              onChangeText={setCustomerPos}
              editable={unlocked && !isFinished}
              placeholder="e.g. Store Manager"
            />
            {unlocked && !isFinished && (
              <>
                <SignaturePad label="Customer signature" onChange={setCustomerSigData} />
                <SignaturePad label="Engineer signature" onChange={setEngineerSigData} />
              </>
            )}
          </>
        )}

        {isFinished && visit ? (
          <AppButton
            label="Reopen to edit"
            variant="secondary"
            onPress={() => updateVisit(job.id, visit.id, { action: 'reopen' })}
          />
        ) : (
          <AppButton
            label={saving ? 'Saving...' : 'Finish & Submit Visit'}
            disabled={!unlocked || saving}
            onPress={() => submitFinish(false)}
          />
        )}
      </Card>

      {/* Site History Modal */}
      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={styles.modalBack}>
          <View style={styles.modalCard}>
            <Text style={styles.secTitle}>Site History · {job.site.name}</Text>
            {siteHistoryJobs.length === 0 ? (
              <Text style={styles.muted}>No previous jobs recorded at this site.</Text>
            ) : (
              siteHistoryJobs.slice(0, 8).map((hj) => (
                <View key={hj.id} style={styles.histRow}>
                  <Text style={styles.itemTitle}>
                    #{hj.jobNumber} · {hj.name}
                  </Text>
                  <Text style={styles.muted}>
                    {hj.category} · {hj.completionOutcome || hj.status}
                  </Text>
                </View>
              ))
            )}
            <AppButton label="Close" variant="secondary" onPress={() => setHistoryOpen(false)} />
          </View>
        </View>
      </Modal>

      {/* Missing Photo Prompt Modal */}
      <Modal visible={noPhotoPrompt} transparent animationType="fade" onRequestClose={() => setNoPhotoPrompt(false)}>
        <View style={styles.modalBack}>
          <View style={styles.modalCard}>
            <Text style={styles.secTitle}>No photos attached</Text>
            <Text style={styles.muted}>Are you sure you want to finish this visit without any photos?</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AppButton
                label="Add photos"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  setNoPhotoPrompt(false);
                  if (Platform.OS === 'web') fileRef.current?.click();
                }}
              />
              <AppButton
                label="Finish anyway"
                style={{ flex: 1 }}
                onPress={() => submitFinish(true)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  card: { gap: 8 },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  subLabel: { fontSize: 12, fontWeight: '700', color: COLORS.head, marginTop: 4 },
  muted: { fontSize: 12, color: COLORS.muted },
  desc: { fontSize: 13, color: COLORS.head, lineHeight: 18 },
  access: { fontSize: 12, color: COLORS.amberInk, backgroundColor: COLORS.amberSoft, padding: 8, borderRadius: 8 },
  timerRow: { flexDirection: 'row', gap: 8 },
  timerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  timerBtnActiveAmber: { backgroundColor: COLORS.amberSoft, borderColor: COLORS.amber },
  timerBtnActiveLime: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  timerBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  lockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.amberSoft,
  },
  lockText: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.amberInk },
  impBanner: {
    flexDirection: 'row',
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: COLORS.amber,
  },
  impTitle: { fontSize: 11, fontWeight: '800', color: COLORS.amberInk },
  impBody: { fontSize: 12, color: COLORS.head, marginTop: 2 },
  ctxRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  ctxBtn: { flex: 1 },
  coText: { fontSize: 12, fontWeight: '600', color: COLORS.limeInk, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  assetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  assetBtns: { flexDirection: 'row', gap: 6 },
  miniBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  itemTitle: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoBox: { width: '31%', borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.line2 },
  photoThumb: { width: '100%', height: 64, backgroundColor: COLORS.soft },
  photoName: { fontSize: 10, padding: 4, color: COLORS.muted },
  lineItem: { fontSize: 12, color: COLORS.ink },
  poBox: { padding: 8, borderRadius: 8, backgroundColor: COLORS.soft, gap: 3 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
  },
  chipActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  chipText: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
  chipTextActive: { color: COLORS.limeInk, fontWeight: '700' },
  modalBack: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  histRow: { borderBottomWidth: 1, borderBottomColor: COLORS.line2, paddingBottom: 6 },
});
