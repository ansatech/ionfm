import { StyleSheet, View } from 'react-native';

import { checksFor, isFailAnswer, SHEETS, categoryOf, sheetTitle } from '@/lib/checks';
import { dmy } from '@/lib/format';
import { C } from '@/lib/theme';
import type { JobAsset, Visit } from '@/lib/types';

import { T } from './T';

/** The service certificate for one asset, built from the saved form. */
export function Certificate({ ja, v }: { ja: JobAsset; v: Visit }) {
  const a = ja.asset;
  const checks = checksFor(a);
  const answers = ja.formDataJson?.res || ja.formDataJson?.answers || [];
  const fail = ja.formStatus === 'REMEDIALS' || answers.some(isFailAnswer);
  const sheet = SHEETS[categoryOf(a)];
  return (
    <View style={s.doc}>
      <View style={{ gap: 2 }}>
        <T w={800} style={{ fontSize: 15, color: C.head }}>
          {sheetTitle(a)}
        </T>
        {sheet?.std ? <T style={{ fontSize: 11.5, color: C.muted }}>{sheet.std}</T> : null}
      </View>
      <View style={s.grid}>
        <View style={{ flex: 1 }}>
          <T style={s.k}>Asset</T>
          <T w={700} style={s.v}>
            {a.name}
          </T>
          <T style={s.k}>{[a.assetTag, a.location].filter(Boolean).join(', ')}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T style={s.k}>
            Job {v.job.jobNumber}, {v.job.site.name}
          </T>
          <T w={700} style={s.v}>
            {ja.completedBy || ''}
          </T>
          <T style={s.k}>Inspected {dmy(ja.completedAt)}</T>
        </View>
      </View>
      <View style={[s.res, { backgroundColor: fail ? '#FDECEC' : '#E3F4EA' }]}>
        <T w={800} style={{ fontSize: 15, color: fail ? '#A92F2F' : '#1C6B3D' }}>
          {fail ? 'FAIL' : 'PASS'}
        </T>
        <T w={600} style={{ fontSize: 12, color: fail ? '#A92F2F' : '#1C6B3D' }}>
          {fail ? 'Remedial work required, see notes' : 'All checks passed'}
        </T>
      </View>
      {checks.map((c, i) => {
        const r = answers[i] || '–';
        return (
          <View key={i} style={s.tr}>
            <T style={{ flex: 1, fontSize: 12.5 }}>{c}</T>
            <T w={700} style={{ fontSize: 12.5, color: isFailAnswer(r) ? '#A92F2F' : r === 'Pass' || r === 'Yes' ? '#1C6B3D' : C.muted }}>
              {r}
            </T>
          </View>
        );
      })}
      <View style={s.tr}>
        <T style={{ flex: 1, fontSize: 12.5 }}>Condition</T>
        <T w={700} style={{ fontSize: 12.5, color: C.head }}>
          {ja.condition || '–'}
        </T>
      </View>
      {ja.remedialNotes ? (
        <View style={{ gap: 2, marginTop: 4 }}>
          <T style={s.k}>Remedials and notes</T>
          <T style={{ fontSize: 13 }}>{ja.remedialNotes}</T>
        </View>
      ) : null}
      {sheet?.decl ? <T style={{ fontSize: 11.5, color: C.muted, marginTop: 6 }}>{sheet.decl}</T> : null}
    </View>
  );
}

const s = StyleSheet.create({
  doc: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 12, gap: 8 },
  grid: { flexDirection: 'row', gap: 10 },
  k: { fontSize: 11.5, color: C.muted },
  v: { fontSize: 13, color: C.head },
  res: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  tr: { flexDirection: 'row', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line2 },
});
