import React, { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppButton, Card, EmptyCard, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState, type LiveEngineerDoc } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function ClientsScreen() {
  const { clients, sites, engineerDocs, selectedClientId, setSelectedClientId } = useAppState();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'clients' | 'docs'>('clients');
  const [previewDoc, setPreviewDoc] = useState<LiveEngineerDoc | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  if (selectedClient) {
    const clientSites = sites.filter((s) => s.clientId === selectedClient.id);
    const clientDocs = engineerDocs.filter(
      (d) =>
        (d.entityType === 'client' && d.entityId === selectedClient.id) ||
        (d.entityType === 'site' && clientSites.some((s) => s.id === d.entityId)),
    );
    return (
      <ScreenContainer contentStyle={styles.content}>
        <ScreenHeader
          subtitle="Client Sites & Docs"
          title={selectedClient.name}
          onBack={() => setSelectedClientId(null)}
        />
        {clientSites.length === 0 ? (
          <EmptyCard message="No sites registered for this client." />
        ) : (
          clientSites.map((s) => (
            <Card key={s.id} style={styles.card}>
              <Text style={styles.title}>{s.name}</Text>
              {(s.address || s.postcode) && (
                <Text style={styles.muted}>
                  {s.address} {s.postcode ? `· ${s.postcode}` : ''}
                </Text>
              )}
              {s.accessNotes && <Text style={styles.access}>Access: {s.accessNotes}</Text>}
              {s.contactPhone && (
                <Pressable onPress={() => Linking.openURL(`tel:${s.contactPhone!.replace(/\s+/g, '')}`).catch(() => {})}>
                  <Text style={styles.phone}>
                    {s.contactName || 'Contact'}: {s.contactPhone}
                  </Text>
                </Pressable>
              )}
            </Card>
          ))
        )}

        {clientDocs.length > 0 && (
          <>
            <Text style={styles.secHeading}>Shared Documents ({clientDocs.length})</Text>
            {clientDocs.map((d) => (
              <Card key={d.id} style={styles.docCard} onPress={() => setPreviewDoc(d)}>
                <Ionicons name="document-text-outline" size={18} color={COLORS.limeDeep} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{d.name}</Text>
                  <Text style={styles.muted}>{d.ownerLabel}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
              </Card>
            ))}
          </>
        )}
      </ScreenContainer>
    );
  }

  const term = q.trim().toLowerCase();
  const filteredClients = clients.filter((c) => !term || c.name.toLowerCase().includes(term));
  const filteredDocs = engineerDocs.filter(
    (d) => !term || `${d.name} ${d.ownerLabel}`.toLowerCase().includes(term),
  );

  return (
    <ScreenContainer contentStyle={styles.content}>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search clients, sites, or shared docs..."
        style={styles.search}
      />

      <View style={styles.tabRow}>
        <Pressable style={[styles.tabBtn, tab === 'clients' && styles.tabBtnActive]} onPress={() => setTab('clients')}>
          <Text style={[styles.tabTxt, tab === 'clients' && styles.tabTxtActive]}>
            Clients ({filteredClients.length})
          </Text>
        </Pressable>
        <Pressable style={[styles.tabBtn, tab === 'docs' && styles.tabBtnActive]} onPress={() => setTab('docs')}>
          <Text style={[styles.tabTxt, tab === 'docs' && styles.tabTxtActive]}>
            Shared docs ({filteredDocs.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'clients' ? (
        filteredClients.length === 0 ? (
          <EmptyCard message="No matching clients." />
        ) : (
          filteredClients.map((c) => (
            <Card key={c.id} style={styles.rowCard} onPress={() => setSelectedClientId(c.id)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{c.name}</Text>
                <Text style={styles.muted}>
                  {c._count?.sites ?? 0} sites · {c._count?.jobs ?? 0} jobs
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
            </Card>
          ))
        )
      ) : filteredDocs.length === 0 ? (
        <EmptyCard message="No engineer-visible documents shared yet." />
      ) : (
        filteredDocs.map((d) => (
          <Card key={d.id} style={styles.docCard} onPress={() => setPreviewDoc(d)}>
            <Ionicons name="document-text-outline" size={18} color={COLORS.limeDeep} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{d.name}</Text>
              <Text style={styles.muted}>{d.ownerLabel}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />
          </Card>
        ))
      )}

      <Modal visible={Boolean(previewDoc)} transparent animationType="slide" onRequestClose={() => setPreviewDoc(null)}>
        <View style={styles.modalBack}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>{previewDoc?.name}</Text>
            <Text style={styles.muted}>{previewDoc?.ownerLabel}</Text>
            {previewDoc?.dataUrl ? (
              <AppButton
                label="Open attachment"
                onPress={() => {
                  if (previewDoc?.dataUrl) Linking.openURL(previewDoc.dataUrl).catch(() => {});
                }}
              />
            ) : (
              <Text style={styles.muted}>Document metadata only (no file attached).</Text>
            )}
            <AppButton label="Close" variant="secondary" onPress={() => setPreviewDoc(null)} />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 10 },
  search: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.card,
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: COLORS.limeSoft, borderColor: COLORS.lime },
  tabTxt: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTxtActive: { color: COLORS.limeInk, fontWeight: '700' },
  card: { gap: 4 },
  rowCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  docCard: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  muted: { fontSize: 11, color: COLORS.muted },
  access: { fontSize: 11, color: COLORS.amberInk, marginTop: 2 },
  phone: { fontSize: 12, fontWeight: '700', color: COLORS.limeInk, marginTop: 4 },
  secHeading: { fontSize: 12, fontWeight: '700', color: COLORS.muted, marginTop: 6 },
  modalBack: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: COLORS.card, borderRadius: 14, padding: 16, gap: 10 },
});
