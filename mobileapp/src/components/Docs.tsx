import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { dmy } from '@/lib/format';
import { C } from '@/lib/theme';
import type { Attachment } from '@/lib/types';

import { Icon } from './Icon';
import { T } from './T';
import { ImageViewer, isImage, openDocument, type ViewDoc } from './Viewer';

const KIND: Record<string, string> = { photo: 'Photo', customer_sig: 'Customer signature', engineer_sig: 'Engineer signature', doc: 'Document' };

/** Job attachments: photos show as thumbnails and open full screen. */
export function DocList({ docs, onMissing }: { docs: Attachment[]; onMissing?: (m: string) => void }) {
  const [view, setView] = useState<ViewDoc | null>(null);
  const open = (d: Attachment) => {
    const doc = { name: d.filename, dataUrl: d.dataUrl, mimeType: d.mimeType };
    if (isImage(doc)) setView(doc);
    else if (!openDocument(doc)) onMissing?.('This file opens on the web version of the app');
  };
  return (
    <View>
      {docs.map((d, i) => {
        const img = isImage({ name: d.filename, dataUrl: d.dataUrl, mimeType: d.mimeType });
        return (
          <Pressable key={d.id} onPress={() => open(d)} style={[s.row, i === docs.length - 1 && { borderBottomWidth: 0 }]} accessibilityRole="button" accessibilityLabel={`Open ${d.filename}`}>
            {img ? (
              <Image source={{ uri: d.dataUrl }} style={s.thumb} accessibilityIgnoresInvertColors />
            ) : (
              <View style={[s.thumb, s.icon]}>
                <Icon name="doc" size={17} color={C.muted} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <T w={700} style={{ fontSize: 13, color: C.head }} numberOfLines={1}>
                {d.filename}
              </T>
              <T style={{ fontSize: 11.5, color: '#7A827A' }} numberOfLines={1}>
                {KIND[d.kind] || 'File'}, {d.uploadedBy}, {dmy(d.createdAt)}
              </T>
            </View>
            <T style={{ color: C.muted }}>›</T>
          </Pressable>
        );
      })}
      <ImageViewer doc={view} onClose={() => setView(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line2 },
  thumb: { width: 38, height: 38, borderRadius: 8, backgroundColor: C.soft },
  icon: { alignItems: 'center', justifyContent: 'center' },
});
