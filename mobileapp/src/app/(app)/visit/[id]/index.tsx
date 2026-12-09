import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { DocList } from '@/components/Docs';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { SignaturePad } from '@/components/Signature';
import { T } from '@/components/T';
import { AddressRow, Contacts, OfficeNote, SiteInfo, TimerButtons } from '@/components/Visit';
import { Btn, Chip, Count, Dialog, Empty, Field, H3, Head, Lock, Muted, Row, Sec, SelectButton, Sheet } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { emptyDraft, useData, type Draft } from '@/lib/data';
import { ampm, daysTo, dmy, gbp, todayYmd } from '@/lib/format';
import { sendPing } from '@/lib/location';
import { pickPhotos } from '@/lib/media';
import { goBack } from '@/lib/nav';
import { AST, C, STC, TYPES } from '@/lib/theme';
import type { Visit } from '@/lib/types';
import { useVisit } from '@/lib/useVisit';
import { formDone, formFailed, isQuote, myAssets, vState } from '@/lib/visit';

export default function VisitScreen() {
  const { v, missing } = useVisit();
  if (!v) {
    return (
      <Screen>
        <Head title="Job" onBack={goBack} />
        {missing ? <Empty text="This visit is not on the schedule any more." sub="It may have been moved or cancelled by the office." /> : <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />}
      </Screen>
    );
  }
  return <VisitBody v={v} />;
}

function VisitBody({ v }: { v: Visit }) {
  const { user } = useAuth();
  const d = useData();
  const { engineerId, myEngineerId, drafts, setDraft, clearDraft, loadSchedule, showToast, others } = d;
  const j = v.job;
  const s = vState(v);
  const on = s === 'onsite';
  const q = isQuote(v);
  const F: Draft = drafts[v.id] || emptyDraft(v);
  const set = (p: Partial<Draft>) => setDraft(v.id, p, v);
  const [stSheet, setStSheet] = useState(false);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);

  const as = useMemo(() => (j.type === 'SERVICE' || (j.jobAssets || []).length ? myAssets(v, engineerId) : []), [v, engineerId, j.type, j.jobAssets]);
  const service = j.type === 'SERVICE';
  const done = as.filter(formDone);
  const failed = as.filter((a) => formDone(a) && formFailed(a)).length;
  const mats = (j.costLines || []).filter((l) => (l.kind === 'van' || l.kind === 'app') && (!engineerId || l.engineerId === engineerId));
  const pos = (j.purchaseOrders || []).filter((p) => p.fromApp && p.raisedBy === user?.name);
  const docs = (j.attachments || []).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const also = (others[v.date]?.[v.jobId] || []).filter(Boolean);
  const lockText = s === 'done' ? 'Visit finished' : 'Unlocks when you arrive on site';
  const st = q ? 'Complete' : F.st;
  const needSign = st !== 'No access' && st !== 'End of day' && !q;
  const er = (c: boolean) => F.err && c;
  const sub = `${q ? `Quote request · QU-${j.jobNumber}` : `${TYPES[j.type]?.l || j.type} · ${j.jobNumber}`}`;

  const refresh = () => loadSchedule(v.date);

  const addPhotos = async (src: 'camera' | 'library') => {
    try {
      const files = await pickPhotos(src);
      if (!files.length) return;
      setBusy('photo');
      for (const f of files) await api.addAttachment(j.id, { kind: 'photo', filename: f.filename, mimeType: f.mimeType, dataUrl: f.dataUrl });
      showToast(files.length === 1 ? 'Photo added to the job' : `${files.length} photos added to the job`);
      await refresh();
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const reopen = async () => {
    setBusy('reopen');
    try {
      const nv = await api.reopen(v.id);
      await loadSchedule(todayYmd());
      showToast('Reopened as a return visit for today');
      router.replace({ pathname: '/visit/[id]', params: { id: String(nv.id), date: nv.date } });
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const myPhotosToday = docs.filter((a) => a.kind === 'photo' && a.uploadedBy === user?.name && a.createdAt.slice(0, 10) >= v.date).length;

  const complete = async (skipAsk = false) => {
    const note = F.note.trim();
    if (!st || !note || (st === 'Parts required' && !F.parts.trim()) || (needSign && (!F.cname.trim() || !F.csig)) || !F.esig) {
      set({ err: true });
      showToast(!st ? 'Choose a job status' : 'Fill in the boxes marked in red');
      return;
    }
    if (st === 'Complete' && service && as.some((a) => !formDone(a))) {
      showToast('Finish every asset form first');
      return;
    }
    if (!myPhotosToday && !skipAsk && st !== 'No access') {
      setAsk(true);
      return;
    }
    setAsk(false);
    setBusy('complete');
    try {
      await api.complete(v.id, {
        // A quote's site visit must not close the quote, so it is sent as the end of the visit.
        outcome: q ? 'End of day' : st,
        workCarriedOut: note,
        officeOnlyNote: F.enote.trim() || undefined,
        partsNeeded: st === 'Parts required' ? F.parts.trim() : undefined,
        customerName: needSign ? F.cname.trim() : undefined,
        customerSigUrl: needSign ? F.csig || undefined : undefined,
        engineerSigUrl: F.esig || undefined,
      });
      clearDraft(v.id);
      if (myEngineerId && v.engineerId === myEngineerId) void sendPing('complete', { jobId: j.id, engineerId: myEngineerId });
      await refresh();
      showToast(q ? 'Site visit completed' : st === 'Complete' ? 'Job complete. Well done' : `Visit finished: ${st}`);
      goBack();
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const go = (path: '/visit/[id]/materials' | '/visit/[id]/po' | '/visit/[id]/history' | '/visit/[id]/details') =>
    router.push({ pathname: path, params: { id: String(v.id), date: v.date } });
  const goAsset = (kind: 'asset' | 'form', assetId: number) =>
    router.push({ pathname: kind === 'asset' ? '/visit/[id]/asset/[assetId]' : '/visit/[id]/form/[assetId]', params: { id: String(v.id), date: v.date, assetId: String(assetId) } });

  return (
    <Screen scrollEnabled={!signing} refreshing={false} onRefresh={refresh}>
      <Head title={j.name || j.category} small={sub} onBack={goBack} />

      {s === 'done' ? (
        <>
          <View style={{ alignItems: 'flex-end', marginBottom: 8 }}>
            <Btn label="Reopen to edit" icon="edit" size="sm" onPress={reopen} busy={busy === 'reopen'} />
          </View>
          <View style={x.pdonebar}>
            <Chip outcome={v.outcome} />
            <T style={{ flex: 1, fontSize: 12.5 }}>
              {ampm(v.arrivedAt)} to {ampm(v.leftAt)}
            </T>
          </View>
        </>
      ) : (
        <TimerButtons v={v} />
      )}
      {s !== 'done' && v.date !== todayYmd() ? <Muted style={{ marginTop: 4 }}>{`Booked for ${dmy(v.date)} at ${ampm(v.startTime)}. Travel and arrival open on the day.`}</Muted> : null}

      <Sec>
        <H3 title="Site">
          <Pressable onPress={() => go('/visit/[id]/history')} accessibilityRole="button" style={{ marginLeft: 'auto' }}>
            <T w={700} style={{ fontSize: 12.5, color: C.limeInk }}>
              Site history
            </T>
          </Pressable>
        </H3>
        <AddressRow v={v} bold />
        <Contacts v={v} />
        <SiteInfo v={v} />
      </Sec>

      {also.length ? (
        <Sec>
          <H3 title="Also on this job today" />
          {also.map((n) => (
            <Row key={n} style={{ paddingVertical: 4 }}>
              <Icon name="user" size={16} color={C.limeInk} />
              <T w={700} style={{ fontSize: 14, color: C.head }}>
                {n}
              </T>
            </Row>
          ))}
        </Sec>
      ) : null}

      <View style={{ marginTop: 10, gap: 8 }}>
        <OfficeNote v={v} />
      </View>

      <Sec err={er(!F.note.trim())}>
        {j.returnVisitDesc ? (
          <>
            <H3 title="Return visit">
              <View style={x.doThis}>
                <T w={800} style={{ fontSize: 11, color: C.limeInk }}>
                  Do this
                </T>
              </View>
            </H3>
            <T style={{ fontSize: 13 }}>{j.returnVisitDesc}</T>
            <View style={x.porig}>
              <Lock text="Original works description, no action needed" />
              <T style={{ fontSize: 13 }}>{j.description || ''}</T>
            </View>
          </>
        ) : (
          <>
            <H3 title={q ? 'What to quote for' : 'Works description'} />
            <T style={{ fontSize: 13 }}>{j.description || 'None given.'}</T>
          </>
        )}
        {j.extraWorksDesc ? (
          <View style={x.pextra}>
            <Row gap={5}>
              <Icon name="alert" size={14} color={C.amberInk} />
              <T w={700} style={{ fontSize: 12.5, color: C.amberInk }}>
                Extra works requested by site
              </T>
            </Row>
            {j.extraWorksBy ? <T style={{ fontSize: 11.5, color: C.muted }}>{j.extraWorksBy}</T> : null}
            <T style={{ fontSize: 13 }}>{j.extraWorksDesc}</T>
          </View>
        ) : null}
        <View style={x.pwco}>
          <H3 title={q ? 'Site visit notes' : 'Work carried out'} req />
          {!on ? <Lock text={lockText} /> : null}
          <Field
            multiline
            numberOfLines={4}
            value={F.note}
            onChangeText={(t) => set({ note: t })}
            editable={on}
            placeholder={on ? 'What you did and what you found. Goes on the job sheet the client sees.' : ''}
            err={er(!F.note.trim())}
          />
        </View>
      </Sec>

      {service || as.length ? (
        <Sec>
          <H3 title={service ? 'Assets to service' : 'Assets on this job'} right={service ? `${done.length} of ${as.length} done${failed ? `, ${failed} failed` : ''}` : String(as.length)} />
          {as.map((a) => {
            const f = formDone(a);
            const dd = daysTo(a.asset.nextServiceDue);
            return (
              <View key={a.id} style={x.pasr3}>
                <View style={[x.pchk, f && { backgroundColor: C.lime, borderColor: C.lime }]}>{f ? <Icon name="check" size={14} color="#fff" /> : null}</View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T w={700} style={{ fontSize: 13, color: C.head }}>
                    {a.asset.name}
                  </T>
                  <T style={{ fontSize: 11.5, color: C.muted }}>{[a.asset.assetTag, a.asset.location].filter(Boolean).join(' · ')}</T>
                  {dd !== null && dd < 0 ? (
                    <Row gap={3}>
                      <Icon name="alert" size={12} color={C.redInk} />
                      <T w={700} style={{ fontSize: 11.5, color: C.redInk }}>
                        {-dd} days overdue
                      </T>
                    </Row>
                  ) : null}
                  {a.engineerNote ? <T style={{ fontSize: 11.5, color: '#5A4596' }}>Notes: {a.engineerNote}</T> : null}
                  {a.assignedEngineerId && a.assignedEngineerId === engineerId ? (
                    <T w={700} style={{ fontSize: 11.5, color: '#3F6B12' }}>
                      Yours to do
                    </T>
                  ) : null}
                </View>
                <View style={{ gap: 6 }}>
                  {service ? (
                    <Btn
                      size="sm"
                      style={{ height: 30, paddingHorizontal: 10 }}
                      kind={f ? (formFailed(a) ? 'warn' : 'done') : 'go'}
                      icon={f ? (formFailed(a) ? 'x' : 'check') : undefined}
                      label={f ? (formFailed(a) ? 'Failed' : 'Passed') : 'Form'}
                      disabled={!on && !f}
                      onPress={() => goAsset('form', a.assetId)}
                    />
                  ) : null}
                  <Btn size="sm" style={{ height: 30, paddingHorizontal: 10 }} label="Details" onPress={() => goAsset('asset', a.assetId)} />
                </View>
              </View>
            );
          })}
          {!as.length ? <Muted>No assets on this job yet.</Muted> : null}
          {!on ? <Lock text={lockText} /> : null}
        </Sec>
      ) : null}

      <Sec>
        <H3 title={q ? 'Materials for the quote' : 'Materials & POs'} right={String(mats.length)} />
        {!on ? <Lock text={lockText} /> : null}
        {mats.map((l) => (
          <View key={l.id} style={x.pmat}>
            <T w={800} style={{ minWidth: 34, fontSize: 13, color: C.head }}>
              {l.qty} ×
            </T>
            <T style={{ flex: 1, fontSize: 13 }}>{l.description}</T>
            <T style={{ fontSize: 11.5, color: C.muted }}>{l.kind === 'van' ? 'Van' : l.tbc ? 'Cost unsure' : gbp(l.unitCost)}</T>
          </View>
        ))}
        {pos.length ? (
          <>
            <View style={x.psubh}>
              <T w={700} style={{ flex: 1, fontSize: 13, color: C.head }}>
                Purchase orders
              </T>
              <Count text={pos.length} />
            </View>
            {pos.map((p) => (
              <View key={p.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingVertical: 4 }}>
                <Icon name="po" size={16} color={C.muted} />
                <View style={{ flex: 1 }}>
                  <T w={700} style={{ fontSize: 13, color: C.head }}>
                    {p.poNumber} {p.supplier}
                  </T>
                  <T style={{ fontSize: 11.5, color: C.muted }}>
                    {p.deliveryType} · {p.status.charAt(0) + p.status.slice(1).toLowerCase()} · {gbp(p.total)}
                  </T>
                  {p.lines.map((ln) => (
                    <T key={ln.id} style={{ fontSize: 12, color: C.ink }}>
                      {ln.qty} × {ln.description}
                    </T>
                  ))}
                  {p.queryReason ? <T style={{ fontSize: 12, color: C.amberInk }}>Query: {p.queryReason}</T> : null}
                </View>
              </View>
            ))}
          </>
        ) : null}
        {on ? (
          <View style={x.prow2}>
            <Btn size="sm" icon="plus" label="Add materials" onPress={() => go('/visit/[id]/materials')} style={{ flex: 1 }} />
            {q ? null : <Btn size="sm" icon="po" label="Raise PO" onPress={() => go('/visit/[id]/po')} style={{ flex: 1 }} />}
          </View>
        ) : null}
      </Sec>

      <Sec>
        <H3 title="Documents, photos and videos" right={String(docs.length)} />
        {docs.length ? <DocList docs={docs} onMissing={showToast} /> : <Muted>Nothing attached yet.</Muted>}
        {on ? (
          <View style={x.prow2}>
            <Btn size="sm" icon="plus" label="Take photo" onPress={() => addPhotos('camera')} busy={busy === 'photo'} style={{ flex: 1 }} />
            <Btn size="sm" icon="plus" label="Add photos" onPress={() => addPhotos('library')} disabled={busy === 'photo'} style={{ flex: 1 }} />
          </View>
        ) : null}
      </Sec>

      {s !== 'done' ? (
        <>
          <Sec>
            <H3 title="Engineer notes" />
            <Muted>Office only. The client doesn&apos;t see these.</Muted>
            <Field multiline numberOfLines={3} value={F.enote} onChangeText={(t) => set({ enote: t })} editable={on} placeholder="Anything the office should know" />
          </Sec>

          {!q ? (
            <Sec err={er(!F.st)}>
              <H3 title="Job status" req />
              {on ? <SelectButton value={F.st} placeholder="Choose a status" color={STC[F.st]} onPress={() => setStSheet(true)} /> : <Lock text="Unlocks when you arrive on site" />}
              {F.st === 'Complete' && service && as.some((a) => !formDone(a)) ? (
                <View style={x.pblock}>
                  <Icon name="lock" size={17} color="#8E2424" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w={700} style={{ fontSize: 12.5, color: '#8E2424' }}>
                      Asset forms still to do
                    </T>
                    <T style={{ fontSize: 12.5, color: '#8E2424' }}>Complete is blocked until every asset has a form.</T>
                    {as
                      .filter((a) => !formDone(a))
                      .map((a) => (
                        <Pressable key={a.id} onPress={() => goAsset('form', a.assetId)} accessibilityRole="link">
                          <T w={700} style={{ fontSize: 12.5, color: '#8E2424', textDecorationLine: 'underline' }}>
                            {a.asset.name}, {a.asset.assetTag}
                          </T>
                        </Pressable>
                      ))}
                  </View>
                </View>
              ) : null}
              {F.st === 'Parts required' ? (
                <Field multiline numberOfLines={2} value={F.parts} onChangeText={(t) => set({ parts: t })} placeholder="Parts needed, quantity and supplier if known" err={er(!F.parts.trim())} />
              ) : null}
            </Sec>
          ) : null}

          {on && st !== 'No access' && !q ? (
            <Sec err={er(needSign && (!F.cname.trim() || !F.csig))}>
              <H3 title="Site sign off" req={needSign} />
              <Field value={F.cname} onChangeText={(t) => set({ cname: t })} placeholder="Name of the person signing" />
              <SignaturePad value={F.csig} onChange={(u) => set({ csig: u })} hint="Customer signs here" onActive={setSigning} />
            </Sec>
          ) : null}

          {on ? (
            <>
              <Sec err={er(!F.esig)}>
                <H3 title="Engineer sign off" req />
                <View style={x.prow2}>
                  <Field value={user?.name || ''} editable={false} style={{ flex: 1, width: undefined }} />
                  <Field value={dmy(new Date())} editable={false} style={{ flex: 1, width: undefined }} />
                </View>
                <SignaturePad value={F.esig} onChange={(u) => set({ esig: u })} hint="Sign here" onActive={setSigning} />
              </Sec>
              <Btn label={q ? 'Complete site visit' : 'Complete job'} icon="check" kind="go" size="big" style={{ marginTop: 14, marginBottom: 6 }} onPress={() => complete()} busy={busy === 'complete'} />
            </>
          ) : null}
        </>
      ) : null}

      <Sheet
        visible={stSheet}
        title="Job status"
        value={F.st}
        options={AST.map((a) => ({ v: a, l: a, c: STC[a] }))}
        onClose={() => setStSheet(false)}
        onPick={(val) => {
          setStSheet(false);
          set({ st: val });
        }}
      />
      <Dialog visible={ask} onClose={() => setAsk(false)} title="No photos or videos" text="Every job needs photos or videos of the work. None have been added on this visit.">
        <Btn
          label="Add photos"
          icon="plus"
          kind="go"
          size="big"
          onPress={() => {
            setAsk(false);
            void addPhotos('camera');
          }}
        />
        <Btn label="Complete without photos" size="big" onPress={() => complete(true)} />
      </Dialog>
    </Screen>
  );
}

const x = StyleSheet.create({
  pdonebar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 10 },
  pwco: { borderTopWidth: 1, borderTopColor: C.line2, paddingTop: 10, marginTop: 4, gap: 8 },
  porig: { backgroundColor: C.soft, borderRadius: 10, padding: 9, gap: 4 },
  doThis: { backgroundColor: C.limeSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  pextra: { backgroundColor: C.amberSoft, borderRadius: 12, padding: 10, gap: 3 },
  pasr3: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 10, borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.card },
  pchk: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  pmat: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: C.line2 },
  psubh: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line },
  prow2: { flexDirection: 'row', gap: 8 },
  pblock: { flexDirection: 'row', gap: 8, marginTop: 4, padding: 10, borderRadius: 14, backgroundColor: C.redSoft, borderWidth: 1, borderColor: C.redLine },
});
