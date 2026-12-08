import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { MaterialLine, PurchaseOrder, PurchaseOrderItem, VanItem } from '../types';
import { CATALOGUE, SUPPLIERS } from '../data/prototypeData';
import { SubScreenHeader } from '../components/Common';

export const MaterialsScreen: React.FC<{
  vanItems: VanItem[];
  engineerName: string;
  onBack: () => void;
  onSave: (lines: Omit<MaterialLine, 'id'>[], vanDeductions: Record<string, number>) => void;
}> = ({ vanItems, engineerName, onBack, onSave }) => {
  const [tab, setTab] = useState<'van' | 'other'>('van');
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [otherDesc, setOtherDesc] = useState('');
  const [otherQty, setOtherQty] = useState('1');
  const [otherCost, setOtherCost] = useState('');
  const [err, setErr] = useState(false);

  const handleSave = () => {
    if (tab === 'van') {
      const picked = vanItems.filter((v) => (qtys[v.id] || 0) > 0);
      if (picked.length === 0) return;
      onSave(
        picked.map((v) => ({
          kind: 'van',
          desc: v.desc,
          qty: qtys[v.id],
          cost: v.cost,
          by: engineerName,
        })),
        qtys,
      );
    } else {
      const c = parseFloat(otherCost);
      const q = parseFloat(otherQty) || 1;
      if (!otherDesc.trim() || isNaN(c)) {
        setErr(true);
        return;
      }
      onSave(
        [
          {
            kind: 'app',
            desc: otherDesc.trim(),
            qty: q,
            cost: c,
            by: engineerName,
          },
        ],
        {},
      );
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Add materials"
          subtitle={tab === 'van' ? 'From your van' : 'Other item'}
          onBack={onBack}
          onClose={onBack}
        />

        <View style={styles.segRow}>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'van' && styles.segActive]}
            onPress={() => setTab('van')}
          >
            <Text style={[styles.segText, tab === 'van' && styles.segTextActive]}>
              My van
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'other' && styles.segActive]}
            onPress={() => setTab('other')}
          >
            <Text
              style={[styles.segText, tab === 'other' && styles.segTextActive]}
            >
              Other item
            </Text>
          </TouchableOpacity>
        </View>

        {tab === 'van' ? (
          <View style={styles.card}>
            {vanItems
              .filter((v) => v.qty > 0)
              .map((v) => {
                const count = qtys[v.id] || 0;
                return (
                  <View key={v.id} style={styles.vanRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{v.desc}</Text>
                      <Text style={styles.mutedText}>{v.qty} on the van</Text>
                    </View>
                    <View style={styles.stepper}>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() =>
                          setQtys((prev) => ({
                            ...prev,
                            [v.id]: Math.max(0, (prev[v.id] || 0) - 1),
                          }))
                        }
                      >
                        <Text style={styles.stepBtnText}>−</Text>
                      </TouchableOpacity>
                      <Text style={styles.stepVal}>{count}</Text>
                      <TouchableOpacity
                        style={styles.stepBtn}
                        onPress={() =>
                          setQtys((prev) => ({
                            ...prev,
                            [v.id]: Math.min(v.qty, (prev[v.id] || 0) + 1),
                          }))
                        }
                      >
                        <Text style={styles.stepBtnText}>+</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, err && !otherDesc.trim() && styles.errBorder]}
              value={otherDesc}
              onChangeText={setOtherDesc}
              placeholder="e.g. 3m brush strip"
              placeholderTextColor={COLORS.faint}
            />
            <View style={styles.rowGap}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Quantity</Text>
                <TextInput
                  style={styles.input}
                  value={otherQty}
                  onChangeText={setOtherQty}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Cost each, £</Text>
                <TextInput
                  style={[
                    styles.input,
                    err && isNaN(parseFloat(otherCost)) && styles.errBorder,
                  ]}
                  value={otherCost}
                  onChangeText={setOtherCost}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.faint}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <Text style={styles.mutedText}>
              Cost price from the receipt. The office adds the markup.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
          <Feather name="check" size={16} color="#21360A" />
          <Text style={styles.primaryBtnText}>Add to job</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export const RaisePOScreen: React.FC<{
  jobNo: number;
  engineerName: string;
  onBack: () => void;
  onSave: (po: PurchaseOrder) => void;
}> = ({ jobNo, engineerName, onBack, onSave }) => {
  const [supplier, setSupplier] = useState('');
  const [poType, setPoType] = useState<'Collection' | 'Delivery'>('Collection');
  const [items, setItems] = useState<PurchaseOrderItem[]>([]);
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [showSupModal, setShowSupModal] = useState(false);
  const [err, setErr] = useState(false);

  const filteredCat = CATALOGUE.filter(
    (c) =>
      (!supplier || c.sup === supplier || !c.sup) &&
      (!query.trim() ||
        c.desc.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const handleSave = () => {
    const validItems = items.filter((i) => i.desc.trim() && i.qty > 0);
    if (!supplier || validItems.length === 0) {
      setErr(true);
      return;
    }
    onSave({
      no: 'PO-' + Math.floor(3000 + Math.random() * 6000),
      supplier,
      type: poType,
      items: validItems,
      notes: notes.trim(),
      by: engineerName,
      createdAt: new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title="Raise a PO"
          subtitle={`Job ${jobNo}`}
          onBack={onBack}
          onClose={onBack}
        />

        <View style={[styles.card, err && !supplier && styles.errBorder]}>
          <Text style={styles.secTitle}>
            Supplier <Text style={{ color: COLORS.red }}>*</Text>
          </Text>
          <TouchableOpacity
            style={styles.selectBtn}
            onPress={() => setShowSupModal(true)}
          >
            <Text style={supplier ? styles.itemTitle : styles.mutedText}>
              {supplier || 'Choose a supplier'}
            </Text>
            <Feather name="chevron-down" size={16} color={COLORS.muted} />
          </TouchableOpacity>
          <View style={styles.segRow}>
            {(['Collection', 'Delivery'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.segBtn, poType === t && styles.segActive]}
                onPress={() => setPoType(t)}
              >
                <Text
                  style={[styles.segText, poType === t && styles.segTextActive]}
                >
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View
          style={[
            styles.card,
            err && items.length === 0 && styles.errBorder,
          ]}
        >
          <Text style={styles.secTitle}>
            Items ({items.length}) <Text style={{ color: COLORS.red }}>*</Text>
          </Text>
          {items.map((it, idx) => (
            <View key={idx} style={styles.poItemBox}>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={it.desc}
                  onChangeText={(txt) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], desc: txt };
                    setItems(next);
                  }}
                  placeholder="Item description"
                  placeholderTextColor={COLORS.faint}
                />
                <TouchableOpacity
                  onPress={() =>
                    setItems(items.filter((_, i) => i !== idx))
                  }
                >
                  <Feather name="x" size={18} color={COLORS.muted} />
                </TouchableOpacity>
              </View>
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={String(it.qty)}
                  onChangeText={(txt) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], qty: parseFloat(txt) || 0 };
                    setItems(next);
                  }}
                  placeholder="Qty"
                  keyboardType="decimal-pad"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={String(it.cost)}
                  onChangeText={(txt) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], cost: parseFloat(txt) || 0 };
                    setItems(next);
                  }}
                  placeholder="Cost £"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          ))}

          {supplier ? (
            <>
              <TextInput
                style={styles.input}
                value={query}
                onChangeText={setQuery}
                placeholder="Search catalogue"
                placeholderTextColor={COLORS.faint}
              />
              {filteredCat.map((c) => (
                <TouchableOpacity
                  key={c.code}
                  style={styles.catRow}
                  onPress={() =>
                    setItems((prev) => [
                      ...prev,
                      { desc: c.desc, qty: 1, cost: c.cost },
                    ])
                  }
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{c.desc}</Text>
                    <Text style={styles.mutedText}>{c.code}</Text>
                  </View>
                  <Text style={styles.itemTitle}>£{c.cost.toFixed(2)}</Text>
                  <Feather name="plus" size={16} color={COLORS.limeInk} />
                </TouchableOpacity>
              ))}
            </>
          ) : null}

          <TouchableOpacity
            style={styles.smallBtn}
            onPress={() =>
              setItems((prev) => [...prev, { desc: '', qty: 1, cost: 0 }])
            }
          >
            <Feather name="plus" size={14} color={COLORS.head} />
            <Text style={styles.smallBtnText}>Add an item manually</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.secTitle}>Notes</Text>
          <TextInput
            style={styles.input}
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g. Collecting from the trade counter"
            placeholderTextColor={COLORS.faint}
          />
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.primaryBtn} onPress={handleSave}>
          <Feather name="check" size={16} color="#21360A" />
          <Text style={styles.primaryBtnText}>Raise PO</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={showSupModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSupModal(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowSupModal(false)}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Choose supplier</Text>
            {SUPPLIERS.map((s) => (
              <TouchableOpacity
                key={s.name}
                style={styles.sheetOpt}
                onPress={() => {
                  setSupplier(s.name);
                  setShowSupModal(false);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{s.name}</Text>
                  <Text style={styles.mutedText}>{s.branch}</Text>
                </View>
                {supplier === s.name ? (
                  <Feather name="check" size={16} color={COLORS.limeInk} />
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { padding: 14, paddingBottom: 24, gap: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 10,
  },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.head },
  segRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  segActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  segText: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  segTextActive: { color: COLORS.limeInk },
  vanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
  },
  itemTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
  mutedText: { fontSize: 12, color: COLORS.muted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 17, fontWeight: '700', color: COLORS.head },
  stepVal: { minWidth: 20, textAlign: 'center', fontWeight: '800', color: COLORS.head },
  label: { fontSize: 12.5, fontWeight: '700', color: COLORS.muted, marginBottom: 4 },
  input: {
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.head,
  },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errBorder: { borderColor: COLORS.red, borderWidth: 1.5 },
  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  poItemBox: {
    gap: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.soft,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingVertical: 9,
    borderRadius: 10,
  },
  smallBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  bottomBar: {
    padding: 12,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.lime,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: { fontSize: 14.5, fontWeight: '800', color: '#21360A' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 8,
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: COLORS.head, marginBottom: 4 },
  sheetOpt: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
  },
});
