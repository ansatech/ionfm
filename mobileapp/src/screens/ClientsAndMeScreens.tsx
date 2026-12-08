import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS } from '../theme';
import { Engineer, VanItem } from '../types';
import { SubScreenHeader } from '../components/Common';

export interface LiveClientRow {
  id: number;
  name: string;
  docs: { id: number; name: string; date: string }[];
}

export const ClientsScreen: React.FC<{
  clients: LiveClientRow[];
}> = ({ clients }) => {
  const [selectedClient, setSelectedClient] = useState<LiveClientRow | null>(
    null,
  );
  const [query, setQuery] = useState('');

  if (selectedClient) {
    const docs = selectedClient.docs || [];
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title={selectedClient.name}
          subtitle="Client documents"
          onBack={() => setSelectedClient(null)}
        />
        <View style={styles.card}>
          <Text style={styles.secTitle}>Documents ({docs.length})</Text>
          {docs.length === 0 ? (
            <Text style={styles.mutedText}>No documents shared yet.</Text>
          ) : (
            docs.map((d) => (
              <View key={d.id} style={styles.docRow}>
                <Feather name="file-text" size={16} color={COLORS.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{d.name}</Text>
                  <Text style={styles.mutedText}>{d.date}</Text>
                </View>
                <Feather name="chevron-right" size={16} color={COLORS.muted} />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    );
  }

  const filtered = clients
    .filter(
      (c) =>
        !query.trim() ||
        c.name.toLowerCase().includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>Clients</Text>
      <View style={styles.searchBox}>
        <Feather name="search" size={16} color={COLORS.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search clients"
          placeholderTextColor={COLORS.faint}
        />
      </View>

      {filtered.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.mutedText}>No clients found.</Text>
        </View>
      ) : (
        filtered.map((c) => (
          <TouchableOpacity
            key={c.id}
            style={styles.clientRow}
            onPress={() => setSelectedClient(c)}
          >
            <Feather name="briefcase" size={17} color={COLORS.muted} />
            <Text style={styles.clientName}>{c.name}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{c.docs.length}</Text>
            </View>
            <Feather name="chevron-right" size={16} color={COLORS.muted} />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
};

export const MeScreen: React.FC<{
  engineer: Engineer | null;
  userEmail: string;
  userName: string;
  vanStock: VanItem[];
  onSignOut: () => void;
}> = ({ engineer, userEmail, userName, vanStock, onSignOut }) => {
  const [openStock, setOpenStock] = useState(true);
  const activeStock = vanStock.filter((v) => v.qty > 0);
  const displayName = engineer?.name || userName || 'User';
  const initials =
    engineer?.code ||
    displayName
      .split(' ')
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.profileHead}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: engineer?.color || COLORS.slate },
          ]}
        >
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View>
          <Text style={styles.profileName}>{displayName}</Text>
          <Text style={styles.mutedText}>
            {engineer ? `Engineer · Van ${engineer.van || '—'}` : 'Office user'}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.secTitle}>Account</Text>
        <View style={styles.kvRow}>
          <Text style={styles.mutedText}>Email</Text>
          <Text style={styles.itemTitle}>{engineer?.email || userEmail}</Text>
        </View>
        {engineer?.phone ? (
          <View style={styles.kvRow}>
            <Text style={styles.mutedText}>Phone</Text>
            <Text style={styles.itemTitle}>{engineer.phone}</Text>
          </View>
        ) : null}
        <Text style={styles.mutedText}>The office manages your login.</Text>
      </View>

      <View style={styles.card}>
        <TouchableOpacity
          style={styles.accHead}
          onPress={() => setOpenStock((s) => !s)}
        >
          <Text style={styles.secTitle}>Van stock ({activeStock.length})</Text>
          <Feather
            name={openStock ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.muted}
          />
        </TouchableOpacity>
        {openStock &&
          (activeStock.length === 0 ? (
            <Text style={styles.mutedText}>No van stock assigned.</Text>
          ) : (
            activeStock.map((v) => (
              <View key={v.id} style={styles.kvRow}>
                <Text style={styles.itemTitle}>{v.desc}</Text>
                <Text style={styles.itemTitle}>{v.qty}</Text>
              </View>
            ))
          ))}
      </View>

      <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
        <Feather name="log-out" size={16} color={COLORS.redInk} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  container: { padding: 14, paddingBottom: 28, gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: '800', color: COLORS.head },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.head },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  clientName: { flex: 1, fontSize: 14.5, fontWeight: '700', color: COLORS.head },
  badge: {
    backgroundColor: COLORS.soft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    gap: 8,
  },
  secTitle: { fontSize: 14, fontWeight: '800', color: COLORS.head },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  itemTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.head },
  mutedText: { fontSize: 12, color: COLORS.muted },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 17, fontWeight: '800', color: '#fff' },
  profileName: { fontSize: 18, fontWeight: '800', color: COLORS.head },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
  },
  accHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.redSoft,
    borderWidth: 1,
    borderColor: COLORS.redLine,
    paddingVertical: 12,
    borderRadius: 12,
  },
  signOutText: { fontSize: 14, fontWeight: '800', color: COLORS.redInk },
});
