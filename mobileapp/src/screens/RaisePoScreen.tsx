import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

interface PoLineDraft {
  description: string;
  code?: string;
  qty: number;
  unitCost: number;
}

export function RaisePoScreen({ jobId, visitId }: { jobId: number; visitId?: number }) {
  const { jobs, suppliers, engineerProfile, raisePo, setSubScreen, showToast } = useAppState();
  const job = jobs.find((j) => j.id === jobId);

  const [deliveryType, setDeliveryType] = useState<'Collection' | 'Delivery'>('Collection');
  const [supplier, setSupplier] = useState(suppliers[0]?.name || '');
  const [catQuery, setCatQuery] = useState('');
  const [lines, setLines] = useState<PoLineDraft[]>([]);
  const [customDesc, setCustomDesc] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customPrice, setCustomPrice] = useState('0');
  const [notes, setNotes] = useState('');

  const activeSupplier = useMemo(
    () => suppliers.find((s) => s.name.toLowerCase() === supplier.trim().toLowerCase()),
    [suppliers, supplier],
  );
  const catalogue = useMemo(() => {
    const raw = activeSupplier?.catalogueJson || [];
    const q = catQuery.trim().toLowerCase();
    return q ? raw.filter((c) => `${c.name} ${c.code || ''}`.toLowerCase().includes(q)) : raw;
  }, [activeSupplier, catQuery]);

  if (!job) return null;

  const total = lines.reduce((s, l) => s + l.qty * l.unitCost, 0);
  const poLimit = engineerProfile?.poLimit || 250;

  function addCustomLine() {
    if (!customDesc.trim()) return;
    setLines((prev) => [
      ...prev,
      {
        description: customDesc.trim(),
        qty: Math.max(1, Number(customQty) || 1),
        unitCost: Math.max(0, Number(customPrice) || 0),
      },
    ]);
    setCustomDesc('');
    setCustomQty('1');
    setCustomPrice('0');
  }

  async function submit() {
    if (!supplier.trim()) {
      showToast('Select or enter a supplier');
      return;
    }
    const finalLines =
      lines.length > 0
        ? lines
        : customDesc.trim()
          ? [{ description: customDesc.trim(), qty: Math.max(1, Number(customQty) || 1), unitCost: Number(customPrice) || 0 }]
          : [];
    if (finalLines.length === 0) {
      showToast('Add at least one item');
      return;
    }
    await raisePo(job!.id, {
      supplier: supplier.trim(),
      deliveryType,
      notes: notes.trim() || undefined,
      lines: finalLines,
    });
    setSubScreen({ name: 'job', jobId, visitId });
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`Job #${job.jobNumber} · ${job.name}`}
        title="Raise Purchase Order"
        onBack={() => setSubScreen({ name: 'job', jobId, visitId })}
      />

      <View style={styles.toggleRow}>
        {(['Collection', 'Delivery'] as const).map((dt) => (
          <Pressable
            key={dt}
            style={[styles.toggleBtn, deliveryType === dt && styles.toggleBtnActive]}
            onPress={() => setDeliveryType(dt)}
          >
            <Text style={[styles.toggleTxt, deliveryType === dt && styles.toggleTxtActive]}>{dt}</Text>
          </Pressable>
        ))}
      </View>

      <Card style={styles.card}>
        <FormField label="Supplier *" value={supplier} onChangeText={setSupplier} placeholder="Select or type supplier" />
        {suppliers.length > 0 && (
          <View style={styles.chipRow}>
            {suppliers.map((s) => (
              <Pressable
                key={s.id}
                style={[styles.chip, supplier === s.name && styles.chipActive]}
                onPress={() => setSupplier(s.name)}
              >
                <Text style={[styles.chipTxt, supplier === s.name && styles.chipTxtActive]}>{s.name}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      {activeSupplier?.catalogueJson && activeSupplier.catalogueJson.length > 0 && (
        <Card style={styles.card}>
          <FormField
            label="Supplier catalogue"
            value={catQuery}
            onChangeText={setCatQuery}
            placeholder="Search catalogue parts..."
          />
          {catalogue.slice(0, 6).map((c, idx) => (
            <View key={idx} style={styles.catRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.catName}>{c.name}</Text>
                <Text style={styles.catSub}>
                  {c.code || 'SKU'} · £{Number(c.unitCost || 0).toFixed(2)}
                </Text>
              </View>
              <AppButton
                label="+ Add"
                variant="secondary"
                onPress={() =>
                  setLines((prev) => [
                    ...prev,
                    { description: c.name, code: c.code, qty: 1, unitCost: Number(c.unitCost || 0) },
                  ])
                }
              />
            </View>
          ))}
        </Card>
      )}

      <Card style={styles.card}>
        <Text style={styles.secTitle}>PO Lines ({lines.length})</Text>
        {lines.map((l, idx) => (
          <View key={idx} style={styles.lineRow}>
            <Text style={styles.lineTxt}>
              {l.qty}× {l.description} (£{(l.qty * l.unitCost).toFixed(2)})
            </Text>
            <Pressable onPress={() => setLines((p) => p.filter((_, i) => i !== idx))}>
              <Text style={styles.removeTxt}>Remove</Text>
            </Pressable>
          </View>
        ))}

        <FormField label="Custom item description" value={customDesc} onChangeText={setCustomDesc} placeholder="Part / item" />
        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <FormField label="Qty" value={customQty} onChangeText={setCustomQty} keyboardType="numeric" />
          </View>
          <View style={{ flex: 1 }}>
            <FormField label="Unit cost (£)" value={customPrice} onChangeText={setCustomPrice} keyboardType="decimal-pad" />
          </View>
        </View>
        <AppButton label="+ Add custom line" variant="secondary" onPress={addCustomLine} />
      </Card>

      <Card style={styles.card}>
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Branch / delivery instructions" />
        <Text style={styles.totalTxt}>Order Total: £{total.toFixed(2)}</Text>
        {total > poLimit && (
          <Text style={styles.warnTxt}>Exceeds your £{poLimit} PO limit — office approval will be required.</Text>
        )}
        <AppButton label="Submit Purchase Order" onPress={submit} />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  toggleBtnActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  toggleTxt: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  toggleTxtActive: { color: COLORS.limeInk, fontWeight: '700' },
  card: { gap: 10 },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
  },
  chipActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  chipTxt: { fontSize: 11, fontWeight: '600', color: COLORS.ink },
  chipTxtActive: { color: COLORS.limeInk, fontWeight: '700' },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
    paddingTop: 8,
  },
  catName: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  catSub: { fontSize: 11, color: COLORS.muted },
  lineRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lineTxt: { fontSize: 12, fontWeight: '600', color: COLORS.head },
  removeTxt: { fontSize: 11, fontWeight: '700', color: COLORS.redInk },
  twoCol: { flexDirection: 'row', gap: 8 },
  totalTxt: { fontSize: 14, fontWeight: '800', color: COLORS.head },
  warnTxt: { fontSize: 11, fontWeight: '700', color: COLORS.amberInk },
});
