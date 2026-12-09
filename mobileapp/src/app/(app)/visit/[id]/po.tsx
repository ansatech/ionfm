import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Btn, Circ, Count, Field, H3, Head, Label, Muted, Sec, Seg, SelectButton, Sheet } from '@/components/ui';
import { api } from '@/lib/api';
import { catalogueOf } from '@/lib/catalogue';
import { useData } from '@/lib/data';
import { gbp } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import { useVisit } from '@/lib/useVisit';
import { vState } from '@/lib/visit';

interface Item {
  d: string;
  qty: string;
  cost: string;
}

export default function RaisePo() {
  const { v } = useVisit();
  const { me, loadMe, loadSchedule, showToast } = useData();
  const [sup, setSup] = useState('');
  const [type, setType] = useState<'Collection' | 'Delivery'>('Collection');
  const [items, setItems] = useState<Item[]>([]);
  const [notes, setNotes] = useState('');
  const [q, setQ] = useState('');
  const [sheet, setSheet] = useState(false);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!me) void loadMe();
  }, [me, loadMe]);

  const supplier = (me?.suppliers || []).find((s) => s.name === sup);
  const cat = useMemo(() => (supplier ? catalogueOf(supplier) : []), [supplier]);
  const ql = q.trim().toLowerCase();
  const catL = cat.filter((r) => !ql || `${r.d} ${r.code || ''}`.toLowerCase().includes(ql)).slice(0, 30);

  if (!v) return null;
  const on = vState(v) === 'onsite';
  const setItem = (i: number, p: Partial<Item>) => setItems((L) => L.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const total = items.reduce((n, it) => n + (Number(it.qty) || 0) * (Number(it.cost) || 0), 0);

  const save = async () => {
    const its = items.filter((i) => i.d.trim());
    if (!sup || !its.length || its.some((i) => !(Number(i.qty) > 0))) {
      setErr(true);
      showToast('Add the supplier and at least one item');
      return;
    }
    setBusy(true);
    try {
      const po = await api.raisePo(v.job.id, {
        supplier: sup,
        deliveryType: type,
        notes: notes.trim() || undefined,
        items: its.map((i) => ({ description: i.d.trim(), qty: Number(i.qty), unitCost: Number(i.cost.replace(/[£,]/g, '')) || 0 })),
      });
      await loadSchedule(v.date);
      showToast(`${po.poNumber} raised with ${sup}`);
      goBack();
    } catch (e) {
      showToast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen bar={on ? <Btn label="Raise PO" icon="check" kind="go" size="big" onPress={save} busy={busy} /> : undefined}>
      <Head title="Raise a PO" small={`Job ${v.job.jobNumber}`} onBack={goBack} onClose={goBack} />
      {!on ? <Muted>Purchase orders can be raised once you are on site.</Muted> : null}
      <Sec err={err && !sup}>
        <H3 title="Supplier" req />
        <SelectButton value={sup} placeholder="Choose or type a supplier" onPress={() => setSheet(true)} />
        {sup && !supplier ? <Muted>Not on the supplier list. The office will add it.</Muted> : null}
        <Seg<'Collection' | 'Delivery'>
          options={[
            { v: 'Collection', l: 'Collection' },
            { v: 'Delivery', l: 'Delivery' },
          ]}
          value={type}
          onChange={setType}
        />
      </Sec>
      <Sec err={err && !items.some((i) => i.d.trim())}>
        <H3 title="Items" req right={<Count text={items.length} />} />
        {items.map((it, i) => (
          <View key={i} style={[s.ppoi, err && (!it.d.trim() || !(Number(it.qty) > 0)) && { borderColor: C.red }]}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Field value={it.d} onChangeText={(t) => setItem(i, { d: t })} placeholder="Item description" style={{ flex: 1, width: undefined }} />
              <Circ icon="x" label="Remove item" onPress={() => setItems((L) => L.filter((_, k) => k !== i))} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Label text="Qty">
                <Field value={it.qty} onChangeText={(t) => setItem(i, { qty: t })} keyboardType="number-pad" />
              </Label>
              <Label text="Cost each, £">
                <Field value={it.cost} onChangeText={(t) => setItem(i, { cost: t })} keyboardType="decimal-pad" placeholder="0.00" />
              </Label>
            </View>
          </View>
        ))}
        {items.length ? (
          <T w={700} style={{ fontSize: 12.5, color: C.head, textAlign: 'right' }}>
            Total {gbp(total)}
          </T>
        ) : null}
        {sup ? (
          cat.length ? (
            <>
              <Field value={q} onChangeText={setQ} placeholder="Search catalogue" accessibilityLabel="Search catalogue" />
              {catL.map((r, i) => (
                <Pressable
                  key={`${r.d}${i}`}
                  style={s.pcatr}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${r.d}`}
                  onPress={() => {
                    const ex = items.findIndex((x) => x.d === r.d);
                    if (ex >= 0) setItem(ex, { qty: String((Number(items[ex].qty) || 0) + 1) });
                    else setItems((L) => [...L, { d: r.d, qty: '1', cost: String(r.cost) }]);
                    showToast(`${r.d} added`);
                  }}>
                  <View style={{ flex: 1 }}>
                    <T w={700} style={{ fontSize: 13, color: C.head }}>
                      {r.d}
                    </T>
                    {r.code ? <T style={{ fontSize: 11.5, color: C.muted }}>{r.code}</T> : null}
                  </View>
                  <T style={{ fontSize: 12.5 }}>{gbp(r.cost)}</T>
                  <Icon name="plus" size={16} color={C.limeInk} />
                </Pressable>
              ))}
              {!catL.length ? <Muted>No matches.</Muted> : null}
            </>
          ) : null
        ) : (
          <Muted>Choose a supplier to see its catalogue.</Muted>
        )}
        <Btn size="sm" icon="plus" label="Add an item manually" style={{ alignSelf: 'flex-start' }} onPress={() => setItems((L) => [...L, { d: '', qty: '1', cost: '' }])} />
      </Sec>
      <Sec>
        <H3 title="Notes" />
        <Field multiline numberOfLines={2} value={notes} onChangeText={setNotes} placeholder="e.g. Collecting from the trade counter" />
      </Sec>
      <Sheet
        visible={sheet}
        title="Supplier"
        search
        free
        value={sup}
        options={(me?.suppliers || []).map((s2) => ({ v: s2.name, l: s2.name, sub: s2.phone || undefined }))}
        onClose={() => setSheet(false)}
        onPick={(val) => {
          setSheet(false);
          setSup(val);
          setQ('');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  ppoi: { gap: 8, padding: 10, borderWidth: 1, borderColor: C.line2, borderRadius: 12 },
  pcatr: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderWidth: 1, borderColor: C.line2, borderRadius: 10 },
});
