import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { useAuth } from '../context/AuthContext';
import {
  buildDefaultFormData,
  getServiceSheetForCategory,
  renderServiceCertificateHtml,
} from '../lib/serviceSheets';
import { COLORS } from '../theme';

export function ServiceSheetScreen({
  jobId,
  assetId,
  visitId,
}: {
  jobId: number;
  assetId: number;
  visitId?: number;
}) {
  const { user } = useAuth();
  const { jobs, updateJobAsset, setSubScreen, showToast } = useAppState();
  const job = jobs.find((j) => j.id === jobId);
  const ja = job?.jobAssets?.find((x) => x.id === assetId || x.assetId === assetId);

  const def = ja ? getServiceSheetForCategory(ja.asset.category) : null;
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [condition, setCondition] = useState('Good');
  const [remedialNotes, setRemedialNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ja || !def) return;
    const base = buildDefaultFormData(def);
    const saved = (ja.formDataJson || {}) as Record<string, unknown>;
    setFormData({
      ...base,
      ...saved,
      chk: { ...((base.chk as Record<string, string>) || {}), ...((saved.chk as Record<string, string>) || {}) },
      cmt: { ...((base.cmt as Record<string, string>) || {}), ...((saved.cmt as Record<string, string>) || {}) },
    });
    setCondition(ja.condition || (saved.cond as string) || 'Good');
    setRemedialNotes(ja.remedialNotes || (saved.rem as string) || '');
  }, [ja?.id]);

  if (!job || !ja || !def) return null;

  function setField(k: string, v: unknown) {
    setFormData((prev) => ({ ...prev, [k]: v }));
  }

  function setCheck(k: string, v: string) {
    setFormData((prev) => ({
      ...prev,
      chk: { ...((prev.chk as Record<string, string>) || {}), [k]: v },
    }));
  }

  const anyFail =
    String(formData.pf || 'Pass') === 'Fail' ||
    Object.values((formData.chk as Record<string, string>) || {}).some((v) => v === 'No' || v === 'Fail');

  async function save() {
    if (anyFail && !remedialNotes.trim()) {
      showToast('Enter Remedials & Notes because a check failed');
      return;
    }
    setSaving(true);
    try {
      const formStatus = anyFail ? 'FAIL' : 'PASS';
      const nextData = { ...formData, cond: condition, rem: remedialNotes };
      const html = renderServiceCertificateHtml({
        jobNumber: job!.jobNumber,
        clientName: job!.client.name,
        siteName: job!.site.name,
        siteAddress: job!.site.address,
        assetName: ja!.asset.name,
        assetTag: ja!.asset.assetTag,
        category: ja!.asset.category,
        formStatus,
        condition,
        remedialNotes,
        completedBy: user?.name || 'Engineer',
        completedAt: new Date().toISOString(),
        formData: nextData,
      });
      await updateJobAsset(job!.id, ja!.id, {
        formStatus,
        condition,
        remedialNotes: remedialNotes.trim() || null,
        formDataJson: nextData,
        certificateHtml: html,
      });
      showToast(`Service sheet saved (${formStatus})`);
      setSubScreen({ name: 'job', jobId, visitId });
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`${def.std} · ${ja.asset.assetTag}`}
        title={def.title}
        onBack={() => setSubScreen({ name: 'job', jobId, visitId })}
      />

      <Card style={styles.card}>
        {def.fields.map((f) => (
          <View key={f.k} style={styles.fieldWrap}>
            <Text style={styles.label}>{f.l}</Text>
            {f.t === 'select' || f.t === 'yn' || f.t === 'yna' ? (
              <View style={styles.chipRow}>
                {(f.o || (f.t === 'yn' ? ['Yes', 'No'] : ['Yes', 'No', 'N/A'])).map((opt) => {
                  const active = String(formData[f.k] ?? '') === opt;
                  return (
                    <Pressable
                      key={opt}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setField(f.k, opt)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <TextInput
                style={styles.input}
                value={String(formData[f.k] ?? '')}
                onChangeText={(txt) => setField(f.k, txt)}
                placeholder={f.l}
              />
            )}
          </View>
        ))}
      </Card>

      {def.checks && (
        <Card style={styles.card}>
          <Text style={styles.secTitle}>{def.checksTitle || 'Inspection Checks'}</Text>
          {def.checks.map((ch) => {
            const val = ((formData.chk as Record<string, string>) || {})[ch.k] || 'Yes';
            return (
              <View key={ch.k} style={styles.checkRow}>
                <Text style={styles.checkLabel}>{ch.l}</Text>
                <View style={styles.chipRow}>
                  {(ch.o || ['Yes', 'No', 'N/A']).map((opt) => {
                    const active = val === opt;
                    const bad = active && (opt === 'No' || opt === 'Fail');
                    return (
                      <Pressable
                        key={opt}
                        style={[styles.chip, active && (bad ? styles.chipBad : styles.chipActive)]}
                        onPress={() => setCheck(ch.k, opt)}
                      >
                        <Text style={[styles.chipText, active && (bad ? styles.chipBadText : styles.chipTextActive)]}>
                          {opt}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </Card>
      )}

      {def.tables?.map((t) => {
        const rows = (formData[t.k] as Record<string, string>[] | undefined) || [];
        return (
          <Card key={t.k} style={styles.card}>
            <View style={styles.tableHeader}>
              <Text style={styles.secTitle}>{t.l}</Text>
              <AppButton
                label="+ Add row"
                variant="secondary"
                onPress={() => {
                  const blank: Record<string, string> = {};
                  t.cols.forEach((c) => {
                    blank[c.k] = c.o?.[0] || '';
                  });
                  setField(t.k, [...rows, blank]);
                }}
              />
            </View>
            {rows.map((r, ri) => (
              <View key={ri} style={styles.tableRowBox}>
                {t.cols.map((c) => (
                  <View key={c.k} style={styles.tableCol}>
                    <Text style={styles.smallLabel}>{c.l}</Text>
                    {c.t === 'select' ? (
                      <View style={styles.chipRow}>
                        {(c.o || []).map((opt) => {
                          const active = (r[c.k] || '') === opt;
                          return (
                            <Pressable
                              key={opt}
                              style={[styles.chip, active && styles.chipActive]}
                              onPress={() => {
                                const next = [...rows];
                                next[ri] = { ...next[ri], [c.k]: opt };
                                setField(t.k, next);
                              }}
                            >
                              <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <TextInput
                        style={styles.input}
                        value={r[c.k] || ''}
                        onChangeText={(txt) => {
                          const next = [...rows];
                          next[ri] = { ...next[ri], [c.k]: txt };
                          setField(t.k, next);
                        }}
                      />
                    )}
                  </View>
                ))}
              </View>
            ))}
          </Card>
        );
      })}

      <Card style={styles.card}>
        <Text style={styles.secTitle}>Overall Condition</Text>
        <View style={styles.chipRow}>
          {(['Good', 'Fair', 'Poor'] as const).map((c) => (
            <Pressable
              key={c}
              style={[styles.chip, condition === c && styles.chipActive]}
              onPress={() => setCondition(c)}
            >
              <Text style={[styles.chipText, condition === c && styles.chipTextActive]}>{c}</Text>
            </Pressable>
          ))}
        </View>
        <FormField
          label={`Remedials & notes ${anyFail ? '*' : ''}`}
          value={remedialNotes}
          onChangeText={setRemedialNotes}
          placeholder="Observations, faults or follow-up parts..."
          multiline
          numberOfLines={3}
        />
        <AppButton
          label={saving ? 'Saving...' : 'Save Service Sheet'}
          disabled={saving}
          onPress={save}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  card: { gap: 10 },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  fieldWrap: { gap: 4 },
  label: { fontSize: 11, fontWeight: '700', color: COLORS.head },
  smallLabel: { fontSize: 10, fontWeight: '600', color: COLORS.muted },
  input: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: COLORS.card,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
  },
  chipActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  chipBad: { backgroundColor: COLORS.redSoft, borderColor: '#F2C4C1' },
  chipText: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
  chipTextActive: { color: COLORS.limeInk, fontWeight: '700' },
  chipBadText: { color: COLORS.redInk, fontWeight: '700' },
  checkRow: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
    paddingBottom: 8,
    gap: 6,
  },
  checkLabel: { fontSize: 12, color: COLORS.head },
  tableHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tableRowBox: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line2,
    gap: 6,
  },
  tableCol: { gap: 3 },
});
