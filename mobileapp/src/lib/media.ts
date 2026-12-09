import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

export interface PickedFile {
  filename: string;
  mimeType: string;
  dataUrl: string;
  uri: string;
}

/** Takes or chooses photos and returns them as data URLs ready to upload. */
export async function pickPhotos(source: 'camera' | 'library'): Promise<PickedFile[]> {
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    base64: true,
    quality: 0.5,
    allowsMultipleSelection: source === 'library',
  };
  if (source === 'camera') {
    if (Platform.OS !== 'web') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) throw new Error('Allow camera access in your phone settings to take photos');
    }
    const r = await ImagePicker.launchCameraAsync(opts);
    return toFiles(r);
  }
  if (Platform.OS !== 'web') {
    const p = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!p.granted) throw new Error('Allow photo access in your phone settings to add photos');
  }
  const r = await ImagePicker.launchImageLibraryAsync(opts);
  return toFiles(r);
}

function toFiles(r: ImagePicker.ImagePickerResult): PickedFile[] {
  if (r.canceled || !r.assets) return [];
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  return r.assets
    .map((a, i) => {
      let dataUrl = '';
      let mime = a.mimeType || 'image/jpeg';
      if (a.base64) {
        mime = 'image/jpeg';
        dataUrl = `data:${mime};base64,${a.base64}`;
      } else if (a.uri.startsWith('data:')) {
        dataUrl = a.uri;
        mime = a.uri.slice(5, a.uri.indexOf(';')) || mime;
      }
      const ext = mime.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
      return { filename: a.fileName || `photo-${stamp}-${i + 1}.${ext}`, mimeType: mime, dataUrl, uri: a.uri };
    })
    .filter((f) => f.dataUrl);
}
