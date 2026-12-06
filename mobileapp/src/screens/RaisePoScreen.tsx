import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function RaisePoScreen({ jobId }: { jobId: number }) {
  const { jobs, suppliers, raisePo, setSubScreen, showToast } = useAppState();
  const job = jobs.find((j) => j.id === jobId);
  const [supplier, setSupplier] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('0.00');
  const [qty, setQty] = useState(1);

  async function submit() {
    if (!supplier.trim() || !desc.trim()) {
      showToast('Enter supplier and item description');
      return;
    }
    await raisePo(jobId, {
      supplier: supplier.trim(),
      description: desc.trim(),
      qty,
      unitPrice: Number(price) || 0,
    });
    setSubScreen({ name: 'job', jobId });
  }

  return (
    <ScreenContainer>
      <ScreenHeader
        subtitle={`Job #${job?.jobNumber}`}
        title="Raise a PO"
        onBack={() => setSubScreen({ name: 'job', jobId })}
      />

      <Card style={styles.card}>
        {suppliers.length > 0 ? (
          <View style={styles.chipWrap}>
            {suppliers.slice(0, 8).map((s) => (
              <Pressable key={s.id} style={styles.chip} onPress={() => setSupplier(s.name)}>
                <Text style={styles.chipText}>{s.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <FormField
          label="Supplier"
          value={supplier}
          onChangeText={setSupplier}
          placeholder="e.g. CEF, Screwfix, Fortus"
        />

        <FormField
          label="Order Item"
          value={desc}
          onChangeText={setDesc}
          placeholder="Item description"
        />

        <View style={styles.row2}>
          <FormField
            label="Unit Price (£)"
            containerStyle={styles.flex1}
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
          />
          <FormField
            label="Qty"
            containerStyle={styles.qtyField}
            keyboardType="number-pad"
            value={String(qty)}
            onChangeText={(t) => setQty(Math.max(1, Number(t) || 1))}
          />
        </View>
      </Card>

      <AppButton label="Raise PO" icon="checkmark" onPress={submit} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  qtyField: { width: 90 },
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
