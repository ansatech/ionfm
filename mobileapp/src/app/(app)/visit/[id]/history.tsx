import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { DocList } from '@/components/Docs';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Btn, Chip, Empty, Head, Muted, TypeTag } from '@/components/ui';
import { api } from '@/lib/api';
import { useData } from '@/lib/data';
import { ampm, dmy } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import type { Attachment, JobListItem } from '@/lib/types';
import { useVisit } from '@/lib/useVisit';

/** Earlier jobs at the same site (prototype site history). */
export default function SiteHistory() {
  const { v } = useVisit();
  const { showToast } = useData();
  const [rows, setRows] = useState<JobListItem[] | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [newest, setNewest] = useState(true);
  const [docs, setDocs] = useState<Record<number, Attachment[] | 'loading' | undefined>>({});

  const siteId = v?.job.site.id;
  const siteName = v?.job.site.name;
  const clientId = v?.job.client.id;
  const jobId = v?.job.id;

  useEffect(() => {
    if (!siteId || !siteName || !clientId) return;
    let live = true;
    api
      .siteJobs(siteName, clientId)
      .then((r) => {
        if (live) setRows(r.items.filter((q) => q.siteId === siteId && q.id !== jobId && q.type !== 'QUOTE'));
      })
      .catch((e: Error) => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [siteId, siteName, clientId, jobId]);

  const lastDate = (q: JobListItem) =>
    q.visits
      .filter((x) => x.arrivedAt || x.outcome !== 'Booked')
      .map((x) => x.date)
      .sort()
      .pop() || '';
  const L = (rows || []).slice().sort((a, b) => (newest ? lastDate(b).localeCompare(lastDate(a)) : lastDate(a).localeCompare(lastDate(b))));

  const toggle = async (q: JobListItem) => {
    const n = open === q.id ? null : q.id;
    setOpen(n);
    if (n && !docs[q.id]) {
      setDocs((d) => ({ ...d, [q.id]: 'loading' }));
      try {
        const full = await api.job(q.jobNumber);
        setDocs((d) => ({ ...d, [q.id]: (full.attachments || []).filter((a) => a.kind === 'photo' || a.kind === 'doc') }));
      } catch {
        setDocs((d) => ({ ...d, [q.id]: [] }));
      }
    }
  };

  return (
    <Screen>
      <Head title="Site history" small={siteName} onBack={goBack} onClose={goBack} />
      {rows && rows.length > 1 ? (
        <View style={{ alignItems: 'flex-end', marginBottom: 8 }}>
          <Btn size="sm" label={newest ? 'Newest first' : 'Oldest first'} onPress={() => setNewest(!newest)} accessibilityLabel="Change the order" />
        </View>
      ) : null}
      {err ? <Empty text={err} /> : !rows ? <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} /> : !L.length ? <Empty text="First job at this site." /> : null}
      {L.map((q) => {
        const op = open === q.id;
        const vs = q.visits.filter((x) => x.arrivedAt || x.outcome !== 'Booked').sort((a, b) => b.date.localeCompare(a.date));
        const dd = docs[q.id];
        return (
          <View key={q.id} style={s.shc}>
            <Pressable onPress={() => toggle(q)} style={s.shh} accessibilityRole="button" accessibilityState={{ expanded: op }}>
              <T w={700} style={{ fontSize: 12, color: C.muted, width: 78 }}>
                {lastDate(q) ? dmy(lastDate(q)) : 'Not visited'}
              </T>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <TypeTag type={q.type} />
                  <T w={700} style={{ fontSize: 13, color: C.head }}>
                    {q.jobNumber} {q.name || q.category}
                  </T>
                </View>
                {q.description ? (
                  <T style={{ fontSize: 12, color: C.muted }} numberOfLines={op ? undefined : 2}>
                    {q.description}
                  </T>
                ) : null}
              </View>
              <T style={{ color: C.muted }}>{op ? '▴' : '▾'}</T>
            </Pressable>
            {op ? (
              <View style={s.shb}>
                {vs.length ? (
                  vs.map((x) => (
                    <View key={x.id} style={s.shv}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <T w={700} style={{ fontSize: 13, color: C.head }}>
                          {x.engineer?.name || 'Engineer'}
                        </T>
                        <T style={{ fontSize: 12, color: C.muted, flex: 1 }}>
                          {dmy(x.date)}
                          {x.arrivedAt ? `, ${ampm(x.arrivedAt)}${x.leftAt ? ` to ${ampm(x.leftAt)}` : ''}` : ''}
                        </T>
                        <Chip outcome={x.outcome} />
                      </View>
                      {x.workCarriedOut ? <T style={{ fontSize: 12.5 }}>{x.workCarriedOut}</T> : null}
                    </View>
                  ))
                ) : (
                  <Muted>No visits recorded.</Muted>
                )}
                {dd === 'loading' ? (
                  <ActivityIndicator color={C.limeDeep} />
                ) : dd && dd.length ? (
                  <>
                    <T w={700} style={{ fontSize: 11.5, color: C.muted, marginTop: 6 }}>
                      Photos and documents
                    </T>
                    <DocList docs={dd} onMissing={showToast} />
                  </>
                ) : dd ? (
                  <Muted>No photos or documents saved on this job.</Muted>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  shc: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, marginBottom: 8, overflow: 'hidden' },
  shh: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12 },
  shb: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
  shv: { gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line2 },
});
