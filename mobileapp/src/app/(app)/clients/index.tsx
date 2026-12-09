import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { Badge, Btn, Empty, Field } from '@/components/ui';
import { api } from '@/lib/api';
import { C } from '@/lib/theme';
import type { ClientDocs } from '@/lib/types';

/** Clients with documents shared with engineers (prototype scrClients). */
export default function Clients() {
  const [rows, setRows] = useState<ClientDocs[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setRows(await api.clients());
      setErr('');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const ql = q.trim().toLowerCase();
  const L = (rows || []).filter((c) => c.docs.length && (!ql || c.name.toLowerCase().includes(ql)));

  return (
    <Screen tabs refreshing={busy && !!rows} onRefresh={load}>
      <View style={s.head}>
        <T w={800} style={{ fontSize: 24, color: C.head, letterSpacing: -0.4 }}>
          Clients
        </T>
      </View>
      <Field value={q} onChangeText={setQ} placeholder="Search clients" accessibilityLabel="Search clients" style={{ marginBottom: 10 }} autoCorrect={false} />
      {!rows && !err ? (
        <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />
      ) : err && !rows ? (
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Empty text={err} />
          <Btn size="sm" label="Try again" onPress={load} />
        </View>
      ) : L.length ? (
        L.map((c) => (
          <Pressable key={c.id} style={s.pcli} onPress={() => router.push({ pathname: '/clients/[id]', params: { id: String(c.id) } })} accessibilityRole="button">
            <Icon name="build" size={19} color={C.limeInk} />
            <T w={700} style={{ flex: 1, fontSize: 13.5, color: C.head }} numberOfLines={1}>
              {c.name}
            </T>
            <Badge n={c.docs.length} />
            <T style={{ color: C.muted }}>›</T>
          </Pressable>
        ))
      ) : (
        <Empty text={ql ? 'No clients match.' : 'No client documents yet.'} sub={ql ? undefined : 'Site packs and procedures the office shares with engineers show here.'} />
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  head: { marginTop: 6, marginHorizontal: 4, marginBottom: 10 },
  pcli: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderColor: C.line, borderRadius: 14, backgroundColor: C.card },
});
