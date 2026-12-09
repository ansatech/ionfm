import { Image, Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C } from '@/lib/theme';

import { T } from './T';
import { Circ } from './ui';

export interface ViewDoc {
  name: string;
  dataUrl?: string | null;
  mimeType?: string | null;
}

export const isImage = (d: ViewDoc) =>
  /^image\//.test(d.mimeType || '') || /^data:image\//.test(d.dataUrl || '') || /\.(jpe?g|png|gif|webp|heic)$/i.test(d.name);

/** Opens a non-image document. On the web it opens in a new tab. */
export function openDocument(d: ViewDoc): boolean {
  if (!d.dataUrl) return false;
  if (Platform.OS === 'web') {
    try {
      const [head, body] = d.dataUrl.split(',');
      const mime = head.slice(5).split(';')[0] || d.mimeType || 'application/octet-stream';
      const bin = head.includes(';base64') ? atob(body) : decodeURIComponent(body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      window.open(url, '_blank', 'noopener');
      return true;
    } catch {
      return false;
    }
  }
  if (/^https?:/.test(d.dataUrl)) {
    void Linking.openURL(d.dataUrl);
    return true;
  }
  return false;
}

/** Full-screen photo viewer. */
export function ImageViewer({ doc, onClose }: { doc: ViewDoc | null; onClose: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <Modal visible={!!doc} animationType="fade" onRequestClose={onClose} transparent>
      <View style={[s.bg, { paddingTop: ins.top + 8, paddingBottom: ins.bottom + 8 }]}>
        <View style={s.top}>
          <T w={700} style={{ color: '#fff', flex: 1 }} numberOfLines={1}>
            {doc?.name}
          </T>
          <Circ onPress={onClose} icon="x" label="Close" />
        </View>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close">
          {doc?.dataUrl ? <Image source={{ uri: doc.dataUrl }} style={{ flex: 1 }} resizeMode="contain" accessibilityLabel={doc.name} /> : null}
        </Pressable>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(15,18,15,.94)' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 8 },
});
