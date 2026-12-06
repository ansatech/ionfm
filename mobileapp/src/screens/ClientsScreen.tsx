import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card, EmptyCard, ScreenContainer, ScreenHeader } from '../components/ui';
import { useAppState } from '../context/AppStateContext';
import { COLORS } from '../theme';

export function ClientsScreen() {
  const { clients, sites, selectedClientId, setSelectedClientId } = useAppState();
  const [q, setQ] = useState('');

  if (selectedClientId !== null) {
    const client = clients.find((c) => c.id === selectedClientId);
    const clientSites = sites.filter((s) => s.clientId === selectedClientId);

    return (
      <ScreenContainer>
        <ScreenHeader
          subtitle="Client"
          title={client?.name || 'Client'}
          onBack={() => setSelectedClientId(null)}
        />

        {client?.notes ? (
          <Card style={styles.card}>
            <Text style={styles.secTitle}>Account Notes</Text>
            <Text style={styles.bodyText}>{client.notes}</Text>
          </Card>
        ) : null}

        <Card style={styles.card}>
          <Text style={styles.secTitle}>Sites ({clientSites.length})</Text>
          {clientSites.length === 0 ? (
            <Text style={styles.bodyText}>No sites recorded for this client.</Text>
          ) : (
            clientSites.map((s) => (
              <View key={s.id} style={styles.siteRow}>
                <Text style={styles.docName}>{s.name}</Text>
                {s.address ? (
                  <Text style={styles.docKind}>
                    {s.address} {s.postcode || ''}
                  </Text>
                ) : null}
                {s.accessNotes ? (
                  <Text style={styles.accessNote}>Access: {s.accessNotes}</Text>
                ) : null}
                {s.contactName ? (
                  <Text style={styles.docKind}>
                    Contact: {s.contactName} {s.contactPhone ? `(${s.contactPhone})` : ''}
                  </Text>
                ) : null}
              </View>
            ))
          )}
        </Card>
      </ScreenContainer>
    );
  }

  const filtered = clients.filter((c) =>
    c.name.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <ScreenContainer>
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={16} color={COLORS.muted} />
        <TextInput
          style={styles.searchInput}
          value={q}
          onChangeText={setQ}
          placeholder="Search clients..."
          placeholderTextColor={COLORS.faint}
        />
      </View>

      {filtered.length === 0 ? (
        <EmptyCard
          icon="business-outline"
          title="No clients in database"
          subtitle="Add clients in the web portal to see them here."
        />
      ) : (
        <Card style={styles.card}>
          {filtered.map((c) => (
            <Pressable
              key={c.id}
              style={styles.clientRow}
              onPress={() => setSelectedClientId(c.id)}
            >
              <View style={styles.flex1}>
                <Text style={styles.clientName}>{c.name}</Text>
                <Text style={styles.clientDocs}>
                  {c._count?.sites ?? 0} sites · {c._count?.jobs ?? 0} jobs
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.faint} />
            </Pressable>
          ))}
        </Card>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.head },
  card: { padding: 12 },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line2,
  },
  clientName: { fontSize: 14, fontWeight: '700', color: COLORS.head },
  clientDocs: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  secTitle: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  bodyText: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  siteRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
    gap: 2,
  },
  docName: { fontSize: 13, fontWeight: '700', color: COLORS.head },
  docKind: { fontSize: 11, color: COLORS.muted },
  accessNote: { fontSize: 11, color: COLORS.limeInk, marginTop: 2 },
});
