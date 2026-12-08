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
import {
  CLIENT_DOCS,
  ENGINEERS,
  STAFF_EQUIPMENT,
  STAFF_LICENCES,
} from '../data/prototypeData';
import { SubScreenHeader } from '../components/Common';

export const ClientsScreen: React.FC = () => {
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  if (selectedClient) {
    const docs = CLIENT_DOCS[selectedClient] || [];
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <SubScreenHeader
          title={selectedClient}
          subtitle="Client documents"
          onBack={() => setSelectedClient(null)}
        />
        <View style={styles.card}>
          <Text style={styles.secTitle}>Documents ({docs.length})</Text>
          {docs.map((d, idx) => (
            <View key={idx} style={styles.docRow}>
              <Feather name="file-text" size={16} color={COLORS.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{d.name}</Text>
                <Text style={styles.mutedText}>{d.date}</Text>
              </View>
              <Feather name="chevron-right" size={16} color={COLORS.muted} />
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  const clientNames = Object.keys(CLIENT_DOCS)
    .filter((c) => !query.trim() || c.toLowerCase().includes(query.trim().toLowerCase()))
    .sort();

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

      {clientNames.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.mutedText}>No client documents yet.</Text>
        </View>
      ) : (
        clientNames.map((c) => (
          <TouchableOpacity
            key={c}
            style={styles.clientRow}
            onPress={() => setSelectedClient(c)}
          >
            <Feather name="briefcase" size={17} color={COLORS.muted} />
            <Text style={styles.clientName}>{c}</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{CLIENT_DOCS[c].length}</Text>
            </View>
            <Feather name="chevron-right" size={16} color={COLORS.muted} />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
};

export const MeScreen: React.FC<{
  engineer: Engineer;
  vanStock: VanItem[];
  onSwitchEngineer: (code: string) => void;
}> = ({ engineer, vanStock, onSwitchEngineer }) => {
  const [openAcc, setOpenAcc] = useState<'lic' | 'eq' | 'vs' | null>('lic');
  const licences = STAFF_LICENCES[engineer.code] || [];
  const equipment = STAFF_EQUIPMENT[engineer.code] || [];
  const activeStock = vanStock.filter((v) => v.qty > 0);

  const toggle = (k: 'lic' | 'eq' | 'vs') =>
    setOpenAcc((prev) => (prev === k ? null : k));

  const badgeColors = (st: 'ok' | 'warn' | 'bad') =>
    st === 'bad'
      ? { bg: COLORS.redSoft, fg: COLORS.redInk }
      : st === 'warn'
        ? { bg: COLORS.amberSoft, fg: COLORS.amberInk }
        : { bg: COLORS.greenSoft, fg: COLORS.greenInk };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.profileHead}>
        <View style={[styles.avatar, { backgroundColor: engineer.color }]}>
          <Text style={styles.avatarText}>{engineer.code}</Text>
        </View>
        <View>
          <Text style={styles.profileName}>{engineer.name}</Text>
          <Text style={styles.mutedText}>
            Engineer · Van {engineer.van}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.secTitle}>Account</Text>
        <View style={styles.kvRow}>
          <Text style={styles.mutedText}>Username</Text>
          <Text style={styles.itemTitle}>{engineer.email}</Text>
        </View>
        <View style={styles.kvRow}>
          <Text style={styles.mutedText}>Phone</Text>
          <Text style={styles.itemTitle}>{engineer.phone}</Text>
        </View>
        <Text style={styles.mutedText}>The office manages your login.</Text>
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.accHead} onPress={() => toggle('lic')}>
          <Text style={styles.secTitle}>
            Licences & qualifications ({licences.length})
          </Text>
          <Feather
            name={openAcc === 'lic' ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.muted}
          />
        </TouchableOpacity>
        {openAcc === 'lic' &&
          (licences.length === 0 ? (
            <Text style={styles.mutedText}>No licences recorded.</Text>
          ) : (
            licences.map((l, i) => {
              const c = badgeColors(l.status);
              return (
                <View key={i} style={styles.subItem}>
                  <Text style={styles.itemTitle}>{l.name}</Text>
                  <View style={[styles.statusPill, { backgroundColor: c.bg }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: c.fg }}>
                      {l.exp}
                    </Text>
                  </View>
                </View>
              );
            })
          ))}
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.accHead} onPress={() => toggle('eq')}>
          <Text style={styles.secTitle}>
            Van equipment ({equipment.length})
          </Text>
          <Feather
            name={openAcc === 'eq' ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.muted}
          />
        </TouchableOpacity>
        {openAcc === 'eq' &&
          (equipment.length === 0 ? (
            <Text style={styles.mutedText}>No equipment recorded.</Text>
          ) : (
            equipment.map((q, i) => {
              const c = badgeColors(q.status);
              return (
                <View key={i} style={styles.subItem}>
                  <Text style={styles.itemTitle}>{q.name}</Text>
                  <Text style={styles.mutedText}>Serial {q.serial}</Text>
                  <View style={[styles.statusPill, { backgroundColor: c.bg }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: c.fg }}>
                      {q.due}
                    </Text>
                  </View>
                </View>
              );
            })
          ))}
      </View>

      <View style={styles.card}>
        <TouchableOpacity style={styles.accHead} onPress={() => toggle('vs')}>
          <Text style={styles.secTitle}>Van stock ({activeStock.length})</Text>
          <Feather
            name={openAcc === 'vs' ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={COLORS.muted}
          />
        </TouchableOpacity>
        {openAcc === 'vs' &&
          activeStock.map((v) => (
            <View key={v.id} style={styles.kvRow}>
              <Text style={styles.itemTitle}>{v.desc}</Text>
              <Text style={styles.itemTitle}>{v.qty}</Text>
            </View>
          ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.secTitle}>Switch Engineer (Demo)</Text>
        <View style={styles.engRow}>
          {ENGINEERS.map((e) => (
            <TouchableOpacity
              key={e.code}
              style={[
                styles.engPill,
                e.code === engineer.code && styles.engPillActive,
              ]}
              onPress={() => onSwitchEngineer(e.code)}
            >
              <Text
                style={[
                  styles.engPillText,
                  e.code === engineer.code && { color: COLORS.limeInk },
                ]}
              >
                {e.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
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
  subItem: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line2,
    gap: 4,
    alignItems: 'flex-start',
  },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  engRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  engPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.soft,
  },
  engPillActive: {
    backgroundColor: COLORS.limeSoft,
    borderColor: COLORS.lime,
  },
  engPillText: { fontSize: 12.5, fontWeight: '700', color: COLORS.head },
});
