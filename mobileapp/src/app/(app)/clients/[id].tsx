import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { T } from '@/components/T';
import { ImageViewer, isImage, openDocument, type ViewDoc } from '@/components/Viewer';
import { Count, Empty, H3, Head, Sec } from '@/components/ui';
import { api } from '@/lib/api';
import { useData } from '@/lib/data';
import { dmy } from '@/lib/format';
import { goBack } from '@/lib/nav';
import { C } from '@/lib/theme';
import type { RecordDocument } from '@/lib/types';

export default function ClientDocsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { showToast } = useData();
  const [name, setName] = useState('');
  const [docs, setDocs] = useState<RecordDocument[] | null>(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState<ViewDoc | null>(null);

  useEffect(() => {
    let live = true;
    const cid = Number(id);
    Promise.all([api.clients(), api.clientDocuments(cid)])
      .then(([cs, ds]) => {
        if (!live) return;
        setName(cs.find((c) => c.id === cid)?.name || 'Client');
        setDocs(ds.filter((d) => d.visibleToEngineers));
      })
      .catch((e: Error) => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [id]);

  const open = (d: RecordDocument) => {
    const doc = { name: d.name, dataUrl: d.dataUrl, mimeType: d.mimeType };
    if (!d.dataUrl) showToast('This document has no file attached');
    else if (isImage(doc)) setView(doc);
    else if (!openDocument(doc)) showToast('This file opens on the web version of the app');
  };

  return (
    <Screen>
      <Head title={name || 'Client'} small="Client" onBack={goBack} />
      {err ? (
        <Empty text={err} />
      ) : !docs ? (
        <ActivityIndicator color={C.limeDeep} style={{ marginTop: 30 }} />
      ) : (
        <Sec>
          <H3 title="Documents" right={<Count text={docs.length} />} />
          {docs.length ? (
            docs.map((d) => (
              <Pressable key={d.id} style={s.pdoc} onPress={() => open(d)} accessibilityRole="button">
                <Icon name="doc" size={15} color={C.muted} />
                <View style={{ flex: 1 }}>
                  <T style={{ fontSize: 12.5, color: C.head }}>{d.name}</T>
                  <T style={{ fontSize: 11.5, color: C.muted }}>{dmy(d.createdAt)}</T>
                </View>
                <T style={{ color: C.muted }}>›</T>
              </Pressable>
            ))
          ) : (
            <Empty text="No documents shared with engineers." />
          )}
        </Sec>
      )}
      <ImageViewer doc={view} onClose={() => setView(null)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  pdoc: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 10, borderWidth: 1, borderColor: C.line2, borderRadius: 10 },
});
