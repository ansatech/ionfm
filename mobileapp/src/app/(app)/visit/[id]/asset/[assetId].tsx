import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Certificate } from '@/components/Certificate';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Btn, Empty, H3, Head, Sec } from '@/components/ui';
import { categoryOf } from '@/lib/checks';
import { daysTo, dmy } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import { useAsset } from '@/lib/useAsset';
import { formDone, vState } from '@/lib/visit';

const interval = (d?: number | null) =>
  !d ? 'Not set' : ({ 7: 'Weekly', 30: 'Monthly', 31: 'Monthly', 90: 'Quarterly', 91: 'Quarterly', 180: '6-monthly', 182: '6-monthly', 365: 'Annual', 1825: '5-yearly' } as Record<number, string>)[d] || `Every ${d} days`;

export default function AssetScreen() {
  const { v, ja, missing } = useAsset();
  const [cert, setCert] = useState(false);
  if (!v || !ja) {
    return (
      <Screen>
        <Head title="Asset" onBack={goBack} />
        {missing || v ? <Empty text="This asset is not on the job any more." /> : <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />}
      </Screen>
    );
  }
  const a = ja.asset;
  const on = vState(v) === 'onsite';
  const f = formDone(ja);
  const d = daysTo(a.nextServiceDue);
  const warr = a.warrantyUntil ? (new Date(a.warrantyUntil).getTime() > Date.now() ? `Until ${dmy(a.warrantyUntil)}` : `Ended ${dmy(a.warrantyUntil)}`) : 'None recorded';
  const rows: [string, string, boolean?][] = [
    ['Asset no.', a.assetTag],
    ['Type', categoryOf(a)],
    ['Serial no.', a.serialNumber || 'Not recorded'],
    ['Location', a.location || 'Not set'],
    ['Make and model', [a.manufacturer, a.model].filter(Boolean).join(' ') || 'Not set'],
    ['Interval', interval(a.ppmIntervalDays)],
    ['Last service', a.lastServiceAt ? dmy(a.lastServiceAt) : 'Not recorded'],
    ['Next due', d !== null && d < 0 ? `${-d} days overdue` : a.nextServiceDue ? dmy(a.nextServiceDue) : 'Not set', d !== null && d < 0],
    ['Condition', ja.condition || a.condition || 'Not set'],
    ['Installed', a.installDate ? dmy(a.installDate) : 'Not recorded'],
    ['Warranty', warr],
  ];
  const openForm = () => router.push({ pathname: '/visit/[id]/form/[assetId]', params: { id: String(v.id), date: v.date, assetId: String(a.id) } });
  return (
    <Screen>
      <Head title={a.name} small={[a.assetTag, a.location].filter(Boolean).join(', ')} onBack={goBack} onClose={goBack} />
      <Sec>
        <View style={s.kv}>
          {rows.map(([k, val, red]) => (
            <View key={k} style={s.kvr}>
              <T style={{ fontSize: 12.5, color: C.muted }}>{k}</T>
              <T w={700} style={{ fontSize: 12.5, color: red ? C.redInk : C.head, flex: 1, textAlign: 'right' }}>
                {val}
              </T>
            </View>
          ))}
        </View>
        {ja.engineerNote ? (
          <View style={{ backgroundColor: C.soft, borderRadius: 12, padding: 10 }}>
            <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
              Notes
            </T>
            <T style={{ fontSize: 12.5 }}>{ja.engineerNote}</T>
          </View>
        ) : null}
      </Sec>
      {v.job.type === 'SERVICE' && (on || f) ? (
        <Btn label={f ? 'Edit form' : 'Fill in form'} icon="shield" kind={f ? 'default' : 'go'} size="big" style={{ marginTop: 10 }} onPress={openForm} />
      ) : null}
      {f ? (
        <Sec>
          <H3 title="Certificate">
            <View style={{ marginLeft: 'auto' }}>
              <Btn size="sm" label={cert ? 'Hide' : 'View'} icon="eye" onPress={() => setCert(!cert)} />
            </View>
          </H3>
          <T style={{ fontSize: 12.5, color: C.muted }}>
            Saved by {ja.completedBy || 'the engineer'} on {dmy(ja.completedAt)}.
          </T>
          {cert ? <Certificate ja={ja} v={v} /> : null}
        </Sec>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  kv: { gap: 6 },
  kvr: { flexDirection: 'row', gap: 12 },
});
