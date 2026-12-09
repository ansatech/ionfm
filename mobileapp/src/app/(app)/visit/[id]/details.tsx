import { ActivityIndicator, View } from 'react-native';

import { DocList } from '@/components/Docs';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Count, Empty, H3, Head, Lock, Sec, TypeTag } from '@/components/ui';
import { useData } from '@/lib/data';
import { daysTo, dmy } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import { useVisit } from '@/lib/useVisit';
import { isQuote, myAssets } from '@/lib/visit';

/** Full job details (prototype pJobSheet), opened from "View all". */
export default function JobDetails() {
  const { v, missing } = useVisit();
  const { engineerId, showToast } = useData();
  if (!v) {
    return (
      <Screen>
        <Head title="Job details" onBack={goBack} />
        {missing ? <Empty text="This visit is not on the schedule any more." /> : <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />}
      </Screen>
    );
  }
  const j = v.job;
  const q = isQuote(v);
  const L = myAssets(v, engineerId);
  const docs = j.attachments || [];
  const lab = (t: string) => (
    <T w={700} style={{ fontSize: 11.5, color: C.muted, marginBottom: 4 }}>
      {t}
    </T>
  );
  const block = { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line } as const;
  return (
    <Screen>
      <Head title={q ? 'Quote details' : 'Job details'} onBack={goBack} onClose={goBack} />
      <Sec style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <TypeTag type={j.type} />
          <T w={700} style={{ fontSize: 14, color: C.head }}>
            {q ? 'QU-' : ''}
            {j.jobNumber}
          </T>
        </View>
        <T w={700} style={{ fontSize: 16, color: C.head }}>
          {j.name || j.category}
        </T>
        <T style={{ fontSize: 12.5, color: C.muted }}>
          {j.client.name}
          {j.orderRef ? ` · Order ${j.orderRef}` : ''}
        </T>
        {j.returnVisitDesc ? (
          <>
            <View style={block}>
              {lab('Return visit')}
              <T style={{ fontSize: 14.5, color: C.head, lineHeight: 22 }}>{j.returnVisitDesc}</T>
            </View>
            <View style={block}>
              <Lock text="Original works description, no action needed" />
              <T style={{ fontSize: 14.5, color: C.head, lineHeight: 22, marginTop: 4 }}>{j.description || ''}</T>
            </View>
          </>
        ) : (
          <View style={block}>
            {lab(q ? 'What to quote for' : 'Works description')}
            <T style={{ fontSize: 14.5, color: j.description ? C.head : C.muted, lineHeight: 22 }}>{j.description || 'None given.'}</T>
          </View>
        )}
        {j.extraWorksDesc ? (
          <View style={block}>
            {lab('Extra works requested by site')}
            <T style={{ fontSize: 14.5, color: C.head, lineHeight: 22 }}>{j.extraWorksDesc}</T>
          </View>
        ) : null}
      </Sec>
      {L.length ? (
        <Sec>
          <H3 title={q ? 'Assets to quote' : j.type === 'SERVICE' ? 'Assets to service' : 'Assets on this job'} right={String(L.length)} />
          {L.map((a, i) => {
            const d = daysTo(a.asset.nextServiceDue);
            const od = d !== null && d < 0;
            return (
              <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w={700} style={{ fontSize: 13.5, color: C.head }}>
                    {a.asset.name}
                  </T>
                  <T style={{ fontSize: 11.5, color: C.muted }}>{[a.asset.assetTag, a.asset.location].filter(Boolean).join(' · ')}</T>
                  {a.asset.serialNumber ? <T style={{ fontSize: 11.5, color: C.muted }}>Serial {a.asset.serialNumber}</T> : null}
                </View>
                {j.type === 'SERVICE' && a.asset.nextServiceDue ? (
                  <T w={700} style={{ fontSize: 11.5, color: od ? '#C23B3B' : C.muted }}>
                    {od ? `${Math.max(1, -(d as number))} days overdue` : `Due ${dmy(a.asset.nextServiceDue)}`}
                  </T>
                ) : null}
              </View>
            );
          })}
        </Sec>
      ) : null}
      {docs.length ? (
        <Sec>
          <H3 title="Attachments" right={<Count text={docs.length} />} />
          <DocList docs={docs} onMissing={showToast} />
        </Sec>
      ) : null}
    </Screen>
  );
}
