import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { MAX_UPLOAD_BYTES } from '@/constants/config';
import { uploadBase64Attachment } from '@/services/thoughtsService';
import { Attachment } from '@/types';

type ToastFn = (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;

export async function pickAndUploadPhoto(
  source: 'camera' | 'library',
  showToast: ToastFn
): Promise<Attachment | null> {
  const perm =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!perm.granted) {
    showToast(
      'Permission Needed',
      source === 'camera'
        ? 'Allow camera access to take a photo.'
        : 'Allow photo library access to attach images.',
      'warning'
    );
    return null;
  }

  const res =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync({ quality: 0.7, base64: true })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
        });

  const asset = res.assets?.[0];
  if (res.canceled || !asset?.base64) return null;
  const base64Data = asset.base64;
  return uploadBase64Attachment({
    name: asset.fileName || `photo_${Date.now()}.jpg`,
    mimeType: asset.mimeType || 'image/jpeg',
    sizeBytes: asset.fileSize,
    base64: base64Data,
  });
}

export function promptPhotoSource(
  onSelectSource: (source: 'camera' | 'library') => void
) {
  Alert.alert('Add Photo', 'Choose a photo source', [
    { text: 'Take Photo', onPress: () => onSelectSource('camera') },
    { text: 'Choose from Gallery', onPress: () => onSelectSource('library') },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

export async function pickAndUploadDocument(showToast: ToastFn): Promise<Attachment | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'text/plain', 'application/msword', '*/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled || !res.assets?.[0]) return null;

  const doc = res.assets[0];
  if (doc.size && doc.size > MAX_UPLOAD_BYTES) {
    showToast('File Too Large', `"${doc.name}" exceeds the 5 MB limit.`, 'error');
    return null;
  }

  const base64 = await new File(doc.uri).base64();
  return uploadBase64Attachment({
    name: doc.name,
    mimeType: doc.mimeType || 'application/octet-stream',
    sizeBytes: doc.size,
    base64,
  });
}
