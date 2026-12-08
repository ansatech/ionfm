import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '../theme';
import {
  Asset,
  AssetCondition,
  AssetFormResult,
  CheckAnswer,
} from '../types';
import { checksForType } from '../data/prototypeData';
import { SubScreenHeader } from '../components/Common';

export const AssetDetailScreen: React.FC<{
  asset: Asset;
  canEditForm: boolean;
  hasForm: boolean;
  onBack: () => void;
  onOpenForm: () => void;
}> = ({ asset, canEditForm, hasForm, onBack, onOpenForm }) => {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <SubScreenHeader
        title={asset.name || asset.type}
        subtitle={`${asset.no || asset.id}, ${asset.loc}`}
        onBack={onBack}
        onClose={onBack}
      />

      <View style={styles.photoPlaceholder}>
        <Feather name="shield" size={26} color={COLORS.muted} />
        <Text style={styles.mutedText}>Asset photo</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.kvGrid}>
          {[
            ['Asset no.', asset.no || asset.id],
            ['Serial no.', asset.serial || 'Not recorded'],
            ['Location', asset.loc],
            [
              'Make & model',
              [asset.make, asset.model].filter(Boolean).join(' ') || 'Not set',
            ],
            ['Interval', asset.freq],
            ['Last service', asset.last],
            [
              'Next due',
              asset.overdueDays > 0
                ? `${asset.overdueDays} days overdue`
                : asset.next,
            ],
            ['Condition', asset.cond || 'Not set'],
            [
              'Warranty',
              asset.inWarranty
                ? `Until ${asset.warrantyUntil}`
                : 'None recorded',
            ],
          ].map(([k, v], i) => (
            <View key={i} style={styles.kvRow}>
              <Text style={styles.kvKey}>{k}</Text>
              <Text
                style={[
                  styles.kvVal,
                  k === 'Next due' && asset.overdueDays > 0 && { color: COLORS.red },
                ]}
              >
                {v}
              </Text>
            </View>
          ))}
        </View>
        {asset.notes ? (
          <View style={styles.noteBox}>
            <Text style={styles.noteTitle}>Notes</Text>
            <Text style={styles.noteText}>{asset.notes}</Text>
          </View>
        ) : null}
      </View>

      {canEditForm || hasForm ? (
        <TouchableOpacity style={styles.primaryBtn} onPress={onOpenForm}>
          <Feather name="shield" size={16} color="#21360A" />
          <Text style={styles.primaryBtnText}>
            {hasForm ? 'Edit inspection form' : 'Fill in inspection form'}
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.secTitle}>Job and service history</Text>
        {asset.history.length === 0 ? (
          <Text style={styles.mutedText}>No previous service records.</Text>
        ) : (
          asset.history.map((h, i) => (
            <View key={i} style={styles.histRow}>
              <View style={styles.histTop}>
                <Text style={styles.histDate}>
                  {h.date} · Job {h.jobNo}
                </Text>
                <View
                  style={[
                    styles.resBadge,
                    {
                      backgroundColor:
                        h.result === 'Pass' ? COLORS.greenSoft : COLORS.amberSoft,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color:
                        h.result === 'Pass' ? COLORS.greenInk : COLORS.amberInk,
                    }}
                  >
                    {h.result}
                  </Text>
                </View>
              </View>
              <Text style={styles.mutedText}>{h.eng}</Text>
              {h.notes ? <Text style={styles.histNote}>{h.notes}</Text> : null}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

export const AssetFormScreen: React.FC<{
  asset: Asset;
  engineerName: string;
  existing?: AssetFormResult;
  onBack: () => void;
  onSave: (result: AssetFormResult) => void;
}> = ({ asset, engineerName, existing, onBack, onSave }) => {
  const checks = checksForType(asset.type);
  const [answers, setAnswers] = useState<(CheckAnswer | null)[]>(
    existing?.answers || checks.map(() => null),
  );
  const [condition, setCondition] = useState<AssetCondition | null>(
    existing?.condition || null,
  );
  const [note, setNote] = useState(existing?.note || '');
  const [showError, setShowError] = useState(false);

  const hasFail = answers.includes('Fail');

  const handleSave = () => {
    if (
      answers.some((a) => !a) ||
      !condition ||
      (hasFail && !note.trim())
    ) {
      setShowError(true);
      return;
    }
    onSave({
      assetId: asset.id,
      answers,
      condition,
      note: note.trim(),
      mediaCount: existing?.mediaCount || 0,
      savedAt: new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title={asset.name || asset.type}
          subtitle={`${asset.no || asset.id}, ${asset.type} form`}
          onBack={onBack}
          onClose={onBack}
        />

        <Text style={styles.subInfo}>
          {asset.no || asset.id}, {asset.loc}. Inspected by {engineerName}.
        </Text>

        <View style={styles.card}>
          {checks.map((c, idx) => {
            const invalid = showError && !answers[idx];
            return (
              <View
                key={idx}
                style={[styles.checkItem, invalid && styles.errBorder]}
              >
                <Text style={styles.checkLabel}>{c}</Text>
                <View style={styles.segRow}>
                  {(['Pass', 'Fail', 'N/A'] as CheckAnswer[]).map((opt) => {
                    const active = answers[idx] === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[
                          styles.segBtn,
                          active &&
                            (opt === 'Pass'
                              ? styles.segPass
                              : opt === 'Fail'
                                ? styles.segFail
                                : styles.segNA),
                        ]}
                        onPress={() => {
                          const next = [...answers];
                          next[idx] = opt;
                          setAnswers(next);
                        }}
                      >
                        <Text
                          style={[
                            styles.segBtnText,
                            active && styles.segBtnTextActive,
                          ]}
                        >
                          {opt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        <View
          style={[
            styles.card,
            showError && !condition && styles.errBorder,
          ]}
        >
          <Text style={styles.secTitle}>
            Condition <Text style={{ color: COLORS.red }}>*</Text>
          </Text>
          <View style={styles.segRow}>
            {(['Good', 'Fair', 'Poor'] as AssetCondition[]).map((c) => {
              const active = condition === c;
              return (
                <TouchableOpacity
                  key={c}
                  style={[styles.segBtn, active && styles.segPass]}
                  onPress={() => setCondition(c)}
                >
                  <Text
                    style={[
                      styles.segBtnText,
                      active && styles.segBtnTextActive,
                    ]}
                  >
                    {c}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View
          style={[
            styles.card,
            showError && hasFail && !note.trim() && styles.errBorder,
          ]}
        >
          <Text style={styles.secTitle}>
            Remedials and notes
            {hasFail ? <Text style={{ color: COLORS.red }}> *</Text> : null}
          </Text>
          <TextInput
            style={styles.textarea}
            multiline
            numberOfLines={3}
            value={note}
            onChangeText={setNote}
            placeholder={
              hasFail ? 'What failed and what is needed' : 'Optional'
            }
            placeholderTextColor={COLORS.faint}
          />
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
          <Feather name="check" size={16} color="#21360A" />
          <Text style={styles.primaryBtnText}>Save form</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { padding: 14, paddingBottom: 24, gap: 12 },
  photoPlaceholder: {
    height: 110,
    backgroundColor: COLORS.soft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 10,
  },
  kvGrid: { gap: 8 },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
    paddingBottom: 6,
  },
  kvKey: { fontSize: 12.5, color: COLORS.muted, fontWeight: '600' },
  kvVal: { fontSize: 13, color: COLORS.head, fontWeight: '700' },
  noteBox: {
    backgroundColor: COLORS.limeSoft,
    padding: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  noteTitle: { fontSize: 12, fontWeight: '800', color: COLORS.limeInk },
  noteText: { fontSize: 13, color: COLORS.head, marginTop: 2 },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.head },
  mutedText: { fontSize: 12.5, color: COLORS.muted },
  histRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
    paddingTop: 8,
    gap: 3,
  },
  histTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  histDate: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  resBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  histNote: { fontSize: 12.5, color: COLORS.ink },
  subInfo: { fontSize: 12.5, color: COLORS.muted, marginBottom: 2 },
  checkItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
    gap: 8,
  },
  checkLabel: { fontSize: 13.5, fontWeight: '600', color: COLORS.head },
  segRow: { flexDirection: 'row', gap: 6 },
  segBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
  },
  segPass: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  segFail: { backgroundColor: COLORS.redSoft, borderColor: COLORS.red },
  segNA: { backgroundColor: COLORS.soft, borderColor: COLORS.head },
  segBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted },
  segBtnTextActive: { color: COLORS.head },
  errBorder: {
    borderColor: COLORS.red,
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 8,
  },
  textarea: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    padding: 10,
    fontSize: 13.5,
    color: COLORS.head,
    minHeight: 76,
    textAlignVertical: 'top',
  },
  bottomBar: {
    padding: 12,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.lime,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: { fontSize: 14.5, fontWeight: '800', color: '#21360A' },
});
