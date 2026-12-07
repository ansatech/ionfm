import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, EmptyCard, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function MaterialsScreen({ jobId, visitId }: { jobId: number; visitId?: number }) {
  const { jobs, stockItems, addCostLine, setSubScreen, showToast } = useAppState();
  const job = jobs.find((j) => j.id === jobId);

  const [tab, setTab] = useState<'van' | 'other'>('van');
  const [vanQty, setVanQty] = useState<Record<number, number>>({});
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unitPrice, setUnitPrice] = useState('0');
  const [tbc, setTbc] = useState(false);

  if (!job) return null;

  async function addFromVan(itemId: number, itemName: string, unitCost: number) {
    const q = vanQty[itemId] || 1;
    await addCostLine(job!.id, {
      kind: 'item',
      description: itemName,
      qty: q,
      unitCost,
      markupPct: 25,
      stockItemId: itemId,
      deductStock: true,
    });
    setSubScreen({ name: 'job', jobId, visitId });
  }

  async function submitOther() {
    if (!name.trim()) {
      showToast('Enter material description');
      return;
    }
    await addCostLine(job!.id, {
      kind: 'item',
      description: name.trim(),
      qty: Math.max(1, Number(qty) || 1),
      unitCost: tbc ? 0 : Math.max(0, Number(unitPrice) || 0),
      markupPct: 25,
      tbc,
    });
    setSubScreen({ name: 'job', jobId, visitId });
  }

  return (
    <ScreenContainer contentStyle={styles.content}>
      <ScreenHeader
        subtitle={`Job #${job.jobNumber} · ${job.name}`}
        title="Add Materials"
        onBack={() => setSubScreen({ name: 'job', jobId, visitId })}
      />

      <View style={styles.tabRow}>
        <Pressable style={[styles.tabBtn, tab === 'van' && styles.tabBtnActive]} onPress={() => setTab('van')}>
          <Text style={[styles.tabText, tab === 'van' && styles.tabTextActive]}>My van ({stockItems.length})</Text>
        </Pressable>
        <Pressable style={[styles.tabBtn, tab === 'other' && styles.tabBtnActive]} onPress={() => setTab('other')}>
          <Text style={[styles.tabText, tab === 'other' && styles.tabTextActive]}>Other item</Text>
        </Pressable>
      </View>

      {tab === 'van' ? (
        stockItems.length === 0 ? (
          <EmptyCard message="No van stock items assigned." />
        ) : (
          stockItems.map((item) => {
            const q = vanQty[item.id] || 1;
            return (
              <Card key={item.id} style={styles.vanCard}>
                <View style={styles.vanInfo}>
                  <Text style={styles.vanName}>{item.name}</Text>
                  <Text style={styles.vanSub}>
                    {item.sku} · In van: {item.qty} · £{item.unitCost.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.stepper}>
                  <Pressable
                    style={styles.stepBtn}
                    onPress={() => setVanQty((p) => ({ ...p, [item.id]: Math.max(1, (p[item.id] || 1) - 1) }))}
                  >
                    <Text style={styles.stepTxt}>-</Text>
                  </Pressable>
                  <Text style={styles.stepVal}>{q}</Text>
                  <Pressable
                    style={styles.stepBtn}
                    onPress={() => setVanQty((p) => ({ ...p, [item.id]: Math.min(Math.max(1, item.qty), (p[item.id] || 1) + 1) }))}
                  >
                    <Text style={styles.stepTxt}>+</Text>
                  </Pressable>
                  <AppButton
                    label="Use"
                    disabled={item.qty <= 0}
                    onPress={() => addFromVan(item.id, item.name, item.unitCost)}
                  />
                </View>
              </Card>
            );
          })
        )
      ) : (
        <Card style={styles.card}>
          <FormField
            label="Material / part description *"
            value={name}
            onChangeText={setName}
            placeholder="e.g. Optical smoke detector"
          />
          <FormField label="Quantity" value={qty} onChangeText={setQty} keyboardType="numeric" />
          <Pressable style={styles.tbcRow} onPress={() => setTbc((v) => !v)}>
            <View style={[styles.checkbox, tbc && styles.checkboxOn]}>
              {tbc && <Text style={styles.checkMark}>✓</Text>}
            </View>
            <Text style={styles.tbcLabel}>Cost TBC (office to price later)</Text>
          </Pressable>
          {!tbc && (
            <FormField
              label="Unit cost (£)"
              value={unitPrice}
              onChangeText={setUnitPrice}
              keyboardType="decimal-pad"
            />
          )}
          <AppButton label="Add to job" onPress={submitOther} />
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 12 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.limeInk, fontWeight: '700' },
  card: { gap: 12 },
  vanCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  vanInfo: { flex: 1 },
  vanName: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  vanSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.soft,
  },
  stepTxt: { fontSize: 15, fontWeight: '700', color: COLORS.head },
  stepVal: { fontSize: 13, fontWeight: '700', color: COLORS.head, minWidth: 18, textAlign: 'center' },
  tbcRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: COLORS.lime, borderColor: COLORS.limeDeep },
  checkMark: { color: '#fff', fontSize: 12, fontWeight: '800' },
  tbcLabel: { fontSize: 12, fontWeight: '600', color: COLORS.head },
});
