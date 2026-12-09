import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Btn, Empty, Field, Head, Label, Muted, Sec, Seg } from '@/components/ui';
import { api, type MaterialItem } from '@/lib/api';
import { catalogueOf } from '@/lib/catalogue';
import { useData } from '@/lib/data';
import { gbp } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import { useVisit } from '@/lib/useVisit';
import { isQuote, vState } from '@/lib/visit';

type Tab = 'van' | 'cat' | 'one';

export default function Materials() {
  const { v } = useVisit();
  const { me, loadMe, engineerId, loadSchedule, showToast } = useData();
  const [loaded, setLoaded] = useState(!!me);
  const q = v ? isQuote(v) : false;
  const [tab, setTab] = useState<Tab>(q ? 'cat' : 'van');
  const [vq, setVq] = useState<Record<number, number>>({});
  const [cq, setCq] = useState<Record<number, number>>({});
  const [cs, setCs] = useState('');
  const [one, setOne] = useState({ d: '', qty: '1', cost: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me) return;
    void loadMe().finally(() => setLoaded(true));
  }, [me, loadMe]);

  const van = (me?.vanStock || []).filter((r) => r.qty > 0);
  const cat = useMemo(() => (me?.suppliers || []).flatMap(catalogueOf), [me]);
  const csl = cs.trim().toLowerCase();
  const catL = cat.map((r, i) => ({ r, i })).filter((o) => !csl || `${o.r.d} ${o.r.code || ''} ${o.r.sup}`.toLowerCase().includes(csl));
  const picked = Object.values(vq).filter(Boolean).length + Object.values(cq).filter(Boolean).length;
  const tabs: { v: Tab; l: string }[] = [...(q ? [] : [{ v: 'van' as Tab, l: 'My van' }]), ...(cat.length ? [{ v: 'cat' as Tab, l: 'Catalogue' }] : []), { v: 'one', l: 'Other item' }];
  const curTab = tabs.some((t) => t.v === tab) ? tab : tabs[0].v;

  if (!v) return null;
  const on = vState(v) === 'onsite';

  const save = async () => {
    const items: MaterialItem[] = [];
    van.forEach((r) => vq[r.id] && items.push({ kind: 'van', description: r.name, qty: vq[r.id], unitCost: r.unitCost, stockItemId: r.id }));
    cat.forEach((r, i) => cq[i] && items.push({ kind: 'app', description: r.d, qty: cq[i], unitCost: r.cost }));
    if (one.d.trim()) {
      const qty = Number(one.qty.replace(',', '.'));
      if (!(qty > 0)) {
        showToast('Enter a quantity for the other item');
        return;
      }
      items.push({ kind: 'app', description: one.d.trim(), qty, unitCost: Number(one.cost.replace(/[£,]/g, '')) || 0 });
    }
    if (!items.length) {
      showToast(curTab === 'one' ? 'Describe the item first' : 'Pick at least one item');
      return;
    }
    setBusy(true);
    try {
      await api.addMaterials(v.job.id, { engineerId: engineerId ?? undefined, items });
      await loadSchedule(v.date);
      showToast(items.length === 1 ? `${items[0].description} added` : `${items.length} items added`);
      goBack();
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const step = (val: number, max: number | null, set: (n: number) => void) => (
    <View style={s.pstep}>
      <Pressable style={s.sb} onPress={() => set(Math.max(0, val - 1))} accessibilityRole="button" accessibilityLabel="One fewer">
        <T w={700} style={{ fontSize: 17, color: C.head }}>
          −
        </T>
      </Pressable>
      <T w={700} style={{ minWidth: 18, textAlign: 'center', color: C.head }}>
        {val}
      </T>
      <Pressable style={s.sb} onPress={() => set(max === null ? val + 1 : Math.min(max, val + 1))} accessibilityRole="button" accessibilityLabel="One more">
        <T w={700} style={{ fontSize: 17, color: C.head }}>
          +
        </T>
      </Pressable>
    </View>
  );

  return (
    <Screen bar={on ? <Btn label={q ? 'Add to quote' : 'Add to job'} icon="check" kind="go" size="big" onPress={save} busy={busy} /> : undefined}>
      <Head
        title={q ? 'Materials for the quote' : 'Add materials'}
        small={picked ? `${picked} item${picked > 1 ? 's' : ''} picked` : curTab === 'van' ? 'From your van' : curTab === 'cat' ? 'From the supplier catalogue' : 'Other item'}
        onBack={goBack}
        onClose={goBack}
      />
      {!on ? <Muted style={{ marginBottom: 8 }}>Materials can be added once you are on site.</Muted> : null}
      <View style={{ marginBottom: 12 }}>
        <Seg<Tab> options={tabs} value={curTab} onChange={setTab} />
      </View>
      {!loaded ? (
        <ActivityIndicator color={C.limeDeep} />
      ) : curTab === 'van' ? (
        van.length ? (
          van.map((r) => (
            <View key={r.id} style={s.pvr}>
              <View style={{ flex: 1 }}>
                <T w={700} style={{ fontSize: 13, color: C.head }}>
                  {r.name}
                </T>
                <T style={{ fontSize: 11.5, color: C.muted }}>{r.qty} on the van</T>
              </View>
              {step(vq[r.id] || 0, r.qty, (n) => setVq((m) => ({ ...m, [r.id]: n })))}
            </View>
          ))
        ) : (
          <Empty text="Nothing on your van." sub="Use Other item for parts you bought." />
        )
      ) : curTab === 'cat' ? (
        <>
          <Field value={cs} onChangeText={setCs} placeholder="Search every supplier's items" style={{ marginBottom: 6 }} accessibilityLabel="Search the catalogue" />
          {q ? null : <Muted style={{ marginBottom: 10 }}>For parts you bought without a PO. Use Raise PO to order.</Muted>}
          {catL.slice(0, 60).map((o) => (
            <View key={o.i} style={s.pvr}>
              <View style={{ flex: 1 }}>
                <T w={700} style={{ fontSize: 13, color: C.head }}>
                  {o.r.d}
                </T>
                <T style={{ fontSize: 11.5, color: C.muted }}>
                  {o.r.sup}
                  {o.r.code ? `, ${o.r.code}` : ''} · {gbp(o.r.cost)}
                </T>
              </View>
              {step(cq[o.i] || 0, null, (n) => setCq((m) => ({ ...m, [o.i]: n })))}
            </View>
          ))}
          {!catL.length ? <Empty text="Nothing matches. Use Other item." /> : null}
        </>
      ) : (
        <Sec style={{ marginTop: 0 }}>
          <Label text="Description">
            <Field value={one.d} onChangeText={(t) => setOne((o) => ({ ...o, d: t }))} placeholder="e.g. 3m brush strip" />
          </Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Label text="Quantity">
              <Field value={one.qty} onChangeText={(t) => setOne((o) => ({ ...o, qty: t }))} keyboardType="decimal-pad" />
            </Label>
            <Label text="Cost each, £">
              <Field value={one.cost} onChangeText={(t) => setOne((o) => ({ ...o, cost: t }))} keyboardType="decimal-pad" placeholder="0.00" />
            </Label>
          </View>
          <Muted>Cost price from the receipt. The office adds the markup.</Muted>
        </Sec>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  pvr: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 10, marginBottom: 6 },
  pstep: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sb: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
});
