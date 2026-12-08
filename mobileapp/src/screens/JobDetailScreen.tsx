import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, STATUS_COLORS, TYPE_LABELS } from '../theme';
import { Asset, Job, JobOutcome, Visit } from '../types';
import { JOB_OUTCOMES } from '../data/prototypeData';
import {
  ContactRow,
  ImpBanner,
  openMaps,
  StatusChip,
  visitStateOf,
} from '../components/Common';

interface JobDetailScreenProps {
  job: Job;
  visit: Visit;
  engineerName: string;
  onBack: () => void;
  onStartTravel: () => void;
  onArrive: () => void;
  onReopen: () => void;
  onOpenAsset: (asset: Asset) => void;
  onOpenAssetForm: (asset: Asset) => void;
  onAddPhoto: () => void;
  onOpenMaterials: () => void;
  onOpenRaisePO: () => void;
  onCompleteJob: (payload: {
    outcome: JobOutcome;
    note: string;
    enote: string;
    parts: string;
    cname: string;
    csig: string;
    esig: string;
  }) => void;
}

export const JobDetailScreen: React.FC<JobDetailScreenProps> = ({
  job,
  visit,
  engineerName,
  onBack,
  onStartTravel,
  onArrive,
  onReopen,
  onOpenAsset,
  onOpenAssetForm,
  onAddPhoto,
  onOpenMaterials,
  onOpenRaisePO,
  onCompleteJob,
}) => {
  const state = visitStateOf(visit);
  const onsite = state === 'onsite';
  const done = state === 'done';

  const [note, setNote] = useState(visit.note || '');
  const [enote, setEnote] = useState(visit.enote || '');
  const [outcome, setOutcome] = useState<JobOutcome | ''>(visit.out2 || '');
  const [parts, setParts] = useState(visit.partsNeeded || '');
  const [cname, setCname] = useState(visit.cname || '');
  const [csigSigned, setCsigSigned] = useState(!!visit.csig);
  const [esigSigned, setEsigSigned] = useState(!!visit.esig);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showError, setShowError] = useState(false);

  const missingForms = job.assets.filter((a) => !job.aforms[a.id]);
  const failedForms = job.assets.filter((a) =>
    job.aforms[a.id]?.answers.includes('Fail'),
  );
  const typeInfo = TYPE_LABELS[job.type] || { label: job.type };

  const handleComplete = () => {
    const needsCustomerSign =
      outcome !== 'No access' && outcome !== 'End of day' && job.type !== 'quote';
    if (
      !outcome ||
      !note.trim() ||
      (outcome === 'Parts required' && !parts.trim()) ||
      (needsCustomerSign && (!cname.trim() || !csigSigned)) ||
      !esigSigned
    ) {
      setShowError(true);
      return;
    }
    if (outcome === 'Complete' && job.type === 'service' && missingForms.length > 0) {
      setShowError(true);
      return;
    }
    onCompleteJob({
      outcome,
      note: note.trim(),
      enote: enote.trim(),
      parts: parts.trim(),
      cname: cname.trim(),
      csig: csigSigned ? `Signed by ${cname.trim() || 'Customer'}` : '',
      esig: `Signed by ${engineerName}`,
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity style={styles.circleBtn} onPress={onBack}>
            <Feather name="chevron-left" size={20} color={COLORS.head} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.topSub}>
              {job.no} · {typeInfo.label}
            </Text>
            <Text style={styles.topTitle} numberOfLines={2}>
              {job.name || job.cat}
            </Text>
          </View>
        </View>

        {done ? (
          <View style={styles.doneBar}>
            <StatusChip state="done" outcome={visit.out2 || visit.outcome} />
            <Text style={styles.doneTime}>
              {visit.arr} to {visit.left}
            </Text>
            <TouchableOpacity style={styles.reopenBtn} onPress={onReopen}>
              <Feather name="edit-2" size={13} color={COLORS.head} />
              <Text style={styles.reopenBtnText}>Reopen</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.timeBar}>
            <TouchableOpacity
              style={[
                styles.timeBtn,
                state === 'travel' && styles.timeBtnRun,
                state === 'onsite' && styles.timeBtnDone,
              ]}
              disabled={state !== 'booked'}
              onPress={onStartTravel}
            >
              <Feather
                name="truck"
                size={16}
                color={state === 'travel' ? COLORS.amberInk : COLORS.head}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.timeBtnTitle}>
                  {state === 'booked'
                    ? 'Start travel'
                    : state === 'travel'
                      ? 'Travelling'
                      : 'Travel'}
                </Text>
                <Text style={styles.timeBtnSub}>
                  {state === 'booked'
                    ? 'Tap to start'
                    : state === 'travel'
                      ? `Since ${visit.trav}`
                      : `Started ${visit.trav}`}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.timeBtn,
                state === 'onsite' && styles.timeBtnOnsite,
              ]}
              disabled={state === 'onsite'}
              onPress={onArrive}
            >
              <Feather
                name="map-pin"
                size={16}
                color={state === 'onsite' ? COLORS.limeInk : COLORS.head}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.timeBtnTitle}>
                  {state === 'onsite' ? 'On site' : 'Arrived on site'}
                </Text>
                <Text style={styles.timeBtnSub}>
                  {state === 'onsite'
                    ? `Since ${visit.arr}`
                    : state === 'travel'
                      ? 'Tap when you get there'
                      : 'Tap when you arrive'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Site & contacts */}
        <View style={styles.card}>
          <Text style={styles.secTitle}>Site</Text>
          <View style={styles.addrRow}>
            <Feather name="map-pin" size={14} color={COLORS.muted} />
            <View style={{ flex: 1 }}>
              <Text style={styles.clientName}>{job.client}</Text>
              <Text style={styles.addrText}>{job.address}</Text>
            </View>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => openMaps(job.address)}
            >
              <Feather name="navigation" size={12} color={COLORS.head} />
              <Text style={styles.smallBtnText}>Navigate</Text>
            </TouchableOpacity>
          </View>
          {job.contacts.map((c, idx) => (
            <ContactRow key={idx} contact={c} />
          ))}
        </View>

        <ImpBanner note={job.engNotes} important={job.engImp} />

        {/* Works description */}
        <View style={styles.card}>
          <Text style={styles.secTitle}>Works description</Text>
          <Text style={styles.bodyText}>{job.desc}</Text>
        </View>

        {/* Documents */}
        {job.docs.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.secTitle}>Documents</Text>
              <View style={styles.countPill}>
                <Text style={styles.countText}>{job.docs.length}</Text>
              </View>
            </View>
            {job.docs.map((d) => (
              <View key={d.id} style={styles.docRow}>
                <Feather name="file-text" size={15} color={COLORS.muted} />
                <Text style={styles.docName}>{d.name}</Text>
                <Text style={styles.docMeta}>{d.source || 'PDF'}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Assets to service */}
        {job.type === 'service' && job.assets.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.secTitle}>Assets to service</Text>
              <Text style={styles.mutedSmall}>
                {Object.keys(job.aforms).length} of {job.assets.length} done
                {failedForms.length > 0 ? `, ${failedForms.length} failed` : ''}
              </Text>
            </View>
            {job.assets.map((a) => {
              const form = job.aforms[a.id];
              const failed = form?.answers.includes('Fail');
              return (
                <View
                  key={a.id}
                  style={[styles.assetRow, form && styles.assetRowDone]}
                >
                  <View
                    style={[
                      styles.assetCheck,
                      form && { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
                    ]}
                  >
                    {form ? (
                      <Feather name="check" size={12} color="#21360A" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.assetName}>{a.name || a.type}</Text>
                    <Text style={styles.assetSub}>
                      {a.no || a.id}, {a.loc}
                      {a.overdueDays > 0 ? ` · ${a.overdueDays}d overdue` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.smallBtn}
                    onPress={() => onOpenAsset(a)}
                  >
                    <Text style={styles.smallBtnText}>Details</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.smallBtn,
                      !form && onsite && styles.smallBtnLime,
                      !onsite && !form && styles.disabledBtn,
                    ]}
                    disabled={!onsite && !form}
                    onPress={() => onOpenAssetForm(a)}
                  >
                    <Text
                      style={[
                        styles.smallBtnText,
                        !form && onsite && { color: '#21360A' },
                      ]}
                    >
                      {form ? (failed ? 'Remedials' : 'Done') : 'Form'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
            {!onsite ? (
              <View style={styles.lockHint}>
                <Feather name="lock" size={12} color={COLORS.muted} />
                <Text style={styles.mutedSmall}>
                  {done ? 'Visit finished' : 'Unlocks when you arrive on site'}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Photos & videos */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.secTitle}>Photos and videos</Text>
            <View style={styles.countPill}>
              <Text style={styles.countText}>{job.mediaCount}</Text>
            </View>
          </View>
          {onsite ? (
            <TouchableOpacity style={styles.smallBtn} onPress={onAddPhoto}>
              <Feather name="camera" size={14} color={COLORS.head} />
              <Text style={styles.smallBtnText}>Add photo or video</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.lockHint}>
              <Feather name="lock" size={12} color={COLORS.muted} />
              <Text style={styles.mutedSmall}>Unlocks when you arrive on site</Text>
            </View>
          )}
        </View>

        {/* Materials & PO */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.secTitle}>Materials</Text>
            <View style={styles.countPill}>
              <Text style={styles.countText}>
                {job.lines.length + job.pos.length}
              </Text>
            </View>
          </View>
          {job.lines.map((l) => (
            <View key={l.id} style={styles.matRow}>
              <Text style={styles.matQty}>{l.qty}×</Text>
              <Text style={styles.matDesc}>{l.desc}</Text>
              <Text style={styles.mutedSmall}>
                £{(l.qty * l.cost).toFixed(2)}
              </Text>
            </View>
          ))}
          {job.pos.map((p) => (
            <View key={p.no} style={styles.matRow}>
              <Feather name="shopping-bag" size={14} color={COLORS.limeInk} />
              <Text style={styles.matDesc}>
                {p.no} · {p.supplier} ({p.items.length} items)
              </Text>
            </View>
          ))}
          {onsite ? (
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.smallBtn, { flex: 1, justifyContent: 'center' }]}
                onPress={onOpenMaterials}
              >
                <Feather name="plus" size={14} color={COLORS.head} />
                <Text style={styles.smallBtnText}>Add materials</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallBtn, { flex: 1, justifyContent: 'center' }]}
                onPress={onOpenRaisePO}
              >
                <Feather name="file-plus" size={14} color={COLORS.head} />
                <Text style={styles.smallBtnText}>Raise PO</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {!done ? (
          <>
            {/* Work carried out */}
            <View
              style={[
                styles.card,
                showError && !note.trim() && styles.errBorder,
              ]}
            >
              <Text style={styles.secTitle}>
                Work carried out <Text style={{ color: COLORS.red }}>*</Text>
              </Text>
              <TextInput
                style={styles.textarea}
                multiline
                numberOfLines={4}
                editable={onsite}
                value={note}
                onChangeText={setNote}
                placeholder="What you did and what you found. Goes on the job sheet the client sees."
                placeholderTextColor={COLORS.faint}
              />
            </View>

            {/* Engineer notes */}
            <View style={styles.card}>
              <Text style={styles.secTitle}>Engineer notes</Text>
              <Text style={styles.mutedSmall}>
                Office only. The client doesn't see these.
              </Text>
              <TextInput
                style={styles.textarea}
                multiline
                numberOfLines={3}
                editable={onsite}
                value={enote}
                onChangeText={setEnote}
                placeholder="Anything the office should know"
                placeholderTextColor={COLORS.faint}
              />
            </View>

            {/* Job status */}
            <View
              style={[
                styles.card,
                showError && !outcome && styles.errBorder,
              ]}
            >
              <Text style={styles.secTitle}>
                Job status <Text style={{ color: COLORS.red }}>*</Text>
              </Text>
              {onsite ? (
                <TouchableOpacity
                  style={styles.selectBtn}
                  onPress={() => setShowStatusModal(true)}
                >
                  {outcome ? (
                    <View style={styles.rowGap}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: STATUS_COLORS[outcome] || COLORS.green },
                        ]}
                      />
                      <Text style={styles.selectBtnVal}>{outcome}</Text>
                    </View>
                  ) : (
                    <Text style={styles.selectBtnPh}>Choose a status</Text>
                  )}
                  <Feather name="chevron-down" size={16} color={COLORS.muted} />
                </TouchableOpacity>
              ) : (
                <View style={styles.lockHint}>
                  <Feather name="lock" size={12} color={COLORS.muted} />
                  <Text style={styles.mutedSmall}>
                    Unlocks when you arrive on site
                  </Text>
                </View>
              )}

              {outcome === 'Complete' &&
              job.type === 'service' &&
              missingForms.length > 0 ? (
                <View style={styles.blockWarn}>
                  <Feather name="lock" size={14} color={COLORS.redInk} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.blockWarnTitle}>
                      Asset forms still to do
                    </Text>
                    <Text style={styles.blockWarnBody}>
                      Complete is blocked until every asset has a form.
                    </Text>
                  </View>
                </View>
              ) : null}

              {outcome === 'Parts required' ? (
                <TextInput
                  style={[
                    styles.textarea,
                    showError && !parts.trim() && styles.errBorder,
                  ]}
                  multiline
                  numberOfLines={2}
                  value={parts}
                  onChangeText={setParts}
                  placeholder="Parts needed, quantity and supplier if known"
                  placeholderTextColor={COLORS.faint}
                />
              ) : null}
            </View>

            {/* Site sign off */}
            {onsite && outcome !== 'No access' ? (
              <View
                style={[
                  styles.card,
                  showError && (!cname.trim() || !csigSigned) && styles.errBorder,
                ]}
              >
                <Text style={styles.secTitle}>
                  Site sign off <Text style={{ color: COLORS.red }}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
                  value={cname}
                  onChangeText={setCname}
                  placeholder="Name of the person signing"
                  placeholderTextColor={COLORS.faint}
                />
                <TouchableOpacity
                  style={[styles.sigBox, csigSigned && styles.sigBoxSigned]}
                  onPress={() => setCsigSigned(!csigSigned)}
                >
                  <Feather
                    name={csigSigned ? 'check-circle' : 'edit-3'}
                    size={18}
                    color={csigSigned ? COLORS.limeInk : COLORS.muted}
                  />
                  <Text
                    style={[
                      styles.sigText,
                      csigSigned && { color: COLORS.limeInk, fontWeight: '700' },
                    ]}
                  >
                    {csigSigned
                      ? `Customer signed (${cname.trim() || 'Tap to clear'})`
                      : 'Tap to capture customer signature'}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {/* Engineer sign off */}
            {onsite ? (
              <View
                style={[
                  styles.card,
                  showError && !esigSigned && styles.errBorder,
                ]}
              >
                <Text style={styles.secTitle}>
                  Engineer sign off <Text style={{ color: COLORS.red }}>*</Text>
                </Text>
                <TouchableOpacity
                  style={[styles.sigBox, esigSigned && styles.sigBoxSigned]}
                  onPress={() => setEsigSigned(!esigSigned)}
                >
                  <Feather
                    name={esigSigned ? 'check-circle' : 'edit-3'}
                    size={18}
                    color={esigSigned ? COLORS.limeInk : COLORS.muted}
                  />
                  <Text
                    style={[
                      styles.sigText,
                      esigSigned && { color: COLORS.limeInk, fontWeight: '700' },
                    ]}
                  >
                    {esigSigned
                      ? `Signed by ${engineerName}`
                      : `Tap to sign as ${engineerName}`}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : null}

            {onsite ? (
              <TouchableOpacity
                style={styles.completeBtn}
                onPress={handleComplete}
              >
                <Feather name="check" size={18} color="#21360A" />
                <Text style={styles.completeBtnText}>Complete job</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      <Modal
        visible={showStatusModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowStatusModal(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowStatusModal(false)}
        >
          <View style={styles.sheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.sheetTitle}>Job status</Text>
              <TouchableOpacity onPress={() => setShowStatusModal(false)}>
                <Feather name="x" size={20} color={COLORS.head} />
              </TouchableOpacity>
            </View>
            {JOB_OUTCOMES.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[
                  styles.sheetOpt,
                  outcome === opt && styles.sheetOptActive,
                ]}
                onPress={() => {
                  setOutcome(opt);
                  setShowStatusModal(false);
                }}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: STATUS_COLORS[opt] || COLORS.green },
                  ]}
                />
                <Text style={styles.sheetOptText}>{opt}</Text>
                {outcome === opt ? (
                  <Feather name="check" size={16} color={COLORS.limeInk} />
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { padding: 14, paddingBottom: 32, gap: 12 },
  topHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  circleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSub: { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  topTitle: { fontSize: 16, fontWeight: '800', color: COLORS.head },
  doneBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  doneTime: { flex: 1, fontSize: 12.5, fontWeight: '600', color: COLORS.muted },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  reopenBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  timeBar: { flexDirection: 'row', gap: 8 },
  timeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 14,
    padding: 11,
  },
  timeBtnRun: {
    backgroundColor: COLORS.amberSoft,
    borderColor: COLORS.amber,
  },
  timeBtnOnsite: {
    backgroundColor: COLORS.limeSoft,
    borderColor: COLORS.lime,
  },
  timeBtnDone: { opacity: 0.75 },
  timeBtnTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.head },
  timeBtnSub: { fontSize: 11.5, color: COLORS.muted },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 8,
  },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.head },
  clientName: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addrText: { fontSize: 12.5, color: COLORS.ink },
  bodyText: { fontSize: 13.5, color: COLORS.ink, lineHeight: 19 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countPill: {
    backgroundColor: COLORS.soft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countText: { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  mutedSmall: { fontSize: 12, color: COLORS.muted },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  docName: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.head },
  docMeta: { fontSize: 11.5, color: COLORS.muted },
  assetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  assetRowDone: {},
  assetCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assetName: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
  assetSub: { fontSize: 11.5, color: COLORS.muted },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  smallBtnLime: { backgroundColor: COLORS.lime, borderColor: COLORS.lime },
  disabledBtn: { opacity: 0.45 },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  lockHint: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  matRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  matQty: { fontSize: 13, fontWeight: '800', color: COLORS.head },
  matDesc: { flex: 1, fontSize: 13, color: COLORS.head },
  input: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.head,
  },
  textarea: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    padding: 10,
    fontSize: 13.5,
    color: COLORS.head,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  selectBtnVal: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
  selectBtnPh: { fontSize: 13.5, color: COLORS.muted },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  blockWarn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.redSoft,
    borderRadius: 10,
    padding: 10,
  },
  blockWarnTitle: { fontSize: 12.5, fontWeight: '800', color: COLORS.redInk },
  blockWarnBody: { fontSize: 12, color: COLORS.redInk },
  sigBox: {
    height: 76,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  sigBoxSigned: {
    backgroundColor: COLORS.limeSoft,
    borderColor: COLORS.lime,
    borderStyle: 'solid',
  },
  sigText: { fontSize: 13, color: COLORS.muted },
  errBorder: { borderColor: COLORS.red, borderWidth: 1.5 },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.lime,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  completeBtnText: { fontSize: 15, fontWeight: '800', color: '#21360A' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 8,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: COLORS.head, marginBottom: 6 },
  sheetOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  sheetOptActive: { backgroundColor: COLORS.limeSoft },
  sheetOptText: { flex: 1, fontSize: 14.5, fontWeight: '600', color: COLORS.head },
});
