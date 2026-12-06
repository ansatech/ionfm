import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function MaterialsScreen({ jobId }: { jobId: number }) {
  const { stockItems, addMaterial, setSubScreen, showToast } = useAppState();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('0.00');
  const [qty, setQty] = useState(1);

  async function save() {
    if (!name.trim()) {
      showToast('Enter material description');
      return;
    }
    await addMaterial(jobId, {
      name: name.trim(),
      qty,
      unitPrice: Number(price) || 0,
      source: 'field',
    });
    setSubScreen({ name: 'job', jobId });
  }

  return (
    <ScreenContainer>
      <ScreenHeader
        subtitle="Live Job Material"
        title="Add material"
        onBack={() => setSubScreen({ name: 'job', jobId })}
      />

      <Card style={styles.card}>
        {stockItems.length > 0 ? (
          <View style={styles.chipWrap}>
            {stockItems.slice(0, 8).map((s) => (
              <Pressable
                key={s.id}
                style={styles.chip}
                onPress={() => {
                  setName(s.name);
                  setPrice(s.unitCost.toFixed(2));
                }}
              >
                <Text style={styles.chipText}>{s.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <FormField
          label="Item Description"
          value={name}
          onChangeText={setName}
          placeholder="e.g. 12V 7Ah SLA Battery"
        />
        <FormField
          label="Unit Price (£)"
          keyboardType="decimal-pad"
          value={price}
          onChangeText={setPrice}
        />
      </Card>

      <Card style={styles.qtyCard}>
        <Text style={styles.label}>Quantity</Text>
        <View style={styles.qtyControls}>
          <Pressable style={styles.qtyBtn} onPress={() => setQty(Math.max(1, qty - 1))}>
            <Text style={styles.qtyBtnText}>−</Text>
          </Pressable>
          <Text style={styles.qtyVal}>{qty}</Text>
          <Pressable style={styles.qtyBtn} onPress={() => setQty(qty + 1)}>
            <Text style={styles.qtyBtnText}>+</Text>
          </Pressable>
        </View>
      </Card>

      <AppButton label="Add to job" icon="checkmark" onPress={save} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.head },
  qtyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.soft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.head },
  qtyVal: { fontSize: 15, fontWeight: '700', color: COLORS.head, minWidth: 20, textAlign: 'center' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  chip: {
    backgroundColor: COLORS.limeSoft,
    borderWidth: 1,
    borderColor: COLORS.limeLine,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 11, fontWeight: '600', color: COLORS.limeInk },
});
