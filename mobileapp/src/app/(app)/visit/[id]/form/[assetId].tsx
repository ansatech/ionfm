import { useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Btn, Count, Empty, Field, H3, Head, Muted, Sec, Seg } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { answersFor, checksFor, isFailAnswer, sheetTitle } from '@/lib/checks';
import { useData } from '@/lib/data';
import { dmy } from '@/lib/format';
import { pickPhotos, type PickedFile } from '@/lib/media';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import type { JobAsset, Visit } from '@/lib/types';
import { useAsset } from '@/lib/useAsset';
import { formDone, vState } from '@/lib/visit';

type Ans = string;
type Cond = 'Good' | 'Fair' | 'Poor';

export default function AssetForm() {
  const { v, ja, missing } = useAsset();
  if (!v || !ja) {
    return (
      <Screen>
        <Head title="Asset form" onBack={goBack} />
        {missing || v ? <Empty text="This asset is not on the job any more." /> : <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />}
      </Screen>
    );
  }
  return <FormBody key={ja.id} v={v} ja={ja} />;
}

function FormBody({ v, ja }: { v: Visit; ja: JobAsset }) {
  const { user } = useAuth();
  const { loadSchedule, showToast } = useData();
  const a = ja.asset;
  const checks = checksFor(a);
  const opts = answersFor(a);
  const saved = ja.formDataJson as { res?: (string | null)[]; answers?: (string | null)[] } | null | undefined;
  const prev = saved?.res || saved?.answers || [];
  const [res, setRes] = useState<(Ans | null)[]>(() => checks.map((_, i) => (opts.includes(prev[i] || '') ? (prev[i] as Ans) : null)));
  const [cond, setCond] = useState<Cond | null>((['Good', 'Fair', 'Poor'].includes(ja.condition || '') ? ja.condition : null) as Cond | null);
  const [note, setNote] = useState(ja.remedialNotes || '');
  const [media, setMedia] = useState<(PickedFile & { when: 'before' | 'after' })[]>([]);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const can = vState(v) === 'onsite' || formDone(ja);
  const anyFail = res.some(isFailAnswer);

  const add = async (when: 'before' | 'after') => {
    try {
      const files = await pickPhotos('camera');
      setMedia((m) => [...m, ...files.map((f) => ({ ...f, when }))]);
    } catch (e) {
      showToast((e as Error).message);
    }
  };

  const save = async () => {
    if (res.some((r) => !r) || !cond || (anyFail && !note.trim())) {
      setErr(true);
      showToast('Answer everything marked in red');
      return;
    }
    setBusy(true);
    try {
      let n = 0;
      for (const m of media) {
        n++;
        const ext = m.filename.split('.').pop() || 'jpg';
        await api.addAttachment(v.job.id, { kind: 'photo', filename: `${a.assetTag} ${m.when} ${n}.${ext}`, mimeType: m.mimeType, dataUrl: m.dataUrl });
      }
      // Sent in the shape the web app builds certificates from ({ res, data, cname }); see api.saveAssetForm.
      await api.saveAssetForm(v.job.id, a.id, {
        answers: res,
        res,
        data: { f: {}, cmt: note.trim(), t: {}, x: {} },
        condition: cond,
        remedialNotes: note.trim() || undefined,
      });
      await loadSchedule(v.date);
      showToast(anyFail ? 'Form saved with remedials' : 'Form saved');
      goBack();
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const tone = (r: string) => (r === 'Pass' || r === 'Yes' || r === 'Good' ? 'pass' : r === 'Fail' || r === 'No' || r === 'Poor' ? 'fail' : r === 'Fair' ? 'fair' : 'na') as 'pass' | 'fail' | 'na' | 'fair';
  const group = (w: 'before' | 'after') => {
    const L = media.filter((m) => m.when === w);
    if (!L.length) return null;
    return (
      <View style={{ gap: 4 }}>
        <T w={700} style={{ fontSize: 11.5, color: C.muted }}>
          {w === 'before' ? 'Before' : 'After'}
        </T>
        <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
          {L.map((m, i) => (
            <Image key={i} source={{ uri: m.dataUrl }} style={{ width: 90, height: 90, borderRadius: 10 }} />
          ))}
        </ScrollView>
      </View>
    );
  };

  return (
    <Screen bar={can ? <Btn label="Save form" icon="check" kind="go" size="big" onPress={save} busy={busy} /> : undefined}>
      <Head title={sheetTitle(a)} small={[a.name, a.assetTag].filter(Boolean).join(', ')} onBack={goBack} onClose={goBack} />
      <T style={{ fontSize: 12.5, color: C.muted, marginBottom: 2 }}>
        {[a.location, `${user?.name || ''}, ${dmy(new Date())}`].filter(Boolean).join('. ')}.
      </T>
      {!can ? <Muted style={{ marginTop: 6 }}>The form unlocks when you arrive on site.</Muted> : null}
      <Sec>
        {checks.map((c, i) => (
          <View key={i} style={[s.pq, i === checks.length - 1 && { borderBottomWidth: 0 }, err && !res[i] && s.pqErr]}>
            <T style={{ fontSize: 13 }}>{c}</T>
            <Seg<Ans>
              options={opts.map((o) => ({ v: o, l: o }))}
              value={res[i]}
              tone={tone}
              onChange={(r) => can && setRes((L) => L.map((x, k) => (k === i ? r : x)))}
            />
          </View>
        ))}
      </Sec>
      <Sec err={err && !cond}>
        <H3 title="Condition" req />
        <Seg<Cond>
          options={[
            { v: 'Good', l: 'Good' },
            { v: 'Fair', l: 'Fair' },
            { v: 'Poor', l: 'Poor' },
          ]}
          value={cond}
          tone={tone}
          onChange={(c) => can && setCond(c)}
        />
      </Sec>
      {can ? (
        <Sec>
          <H3 title="Before and after photos" right={<Count text={media.length} />} />
          <Muted>Saved to the job&apos;s documents, named after this asset.</Muted>
          {group('before')}
          {group('after')}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn size="sm" icon="plus" label="Before" style={{ flex: 1 }} onPress={() => add('before')} />
            <Btn size="sm" icon="plus" label="After" style={{ flex: 1 }} onPress={() => add('after')} />
          </View>
        </Sec>
      ) : null}
      <Sec err={err && anyFail && !note.trim()}>
        <H3 title="Remedials and notes" req={anyFail} />
        <Field multiline numberOfLines={3} value={note} onChangeText={setNote} editable={can} placeholder={anyFail ? 'What failed and what is needed' : 'Optional'} />
      </Sec>
    </Screen>
  );
}

const s = StyleSheet.create({
  pq: { gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line2, borderRadius: 10 },
  pqErr: { padding: 8, backgroundColor: '#FFF7F6', borderWidth: 1, borderColor: C.red },
});
