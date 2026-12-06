import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppButton, Card, FormField, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';

export function RaisePoScreen({ jobId }: { jobId: number }) {
  const { jobs, raisePo, setSubScreen, showToast } = useAppState();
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
});
