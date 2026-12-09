import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Permission, PermissionsAndroid, Platform } from 'react-native';

const PERMISSIONS_PROMPTED_KEY = 'overthink_mobile_permissions_v1';

/**
 * Requests standard runtime permissions (camera, microphone, media, contacts, notifications)
 * once after login so calling, attachments, and alerts work seamlessly.
 */
export async function requestAppPermissionsOnce(force = false): Promise<void> {
  try {
    if (!force) {
      const alreadyPrompted = await AsyncStorage.getItem(PERMISSIONS_PROMPTED_KEY);
      if (alreadyPrompted === 'true') return;
    }

    await AsyncStorage.setItem(PERMISSIONS_PROMPTED_KEY, 'true');

    if (Platform.OS === 'android') {
      const androidPermissions: Permission[] = [
        PermissionsAndroid.PERMISSIONS.CAMERA,
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
      ];

      const postNotifications = (PermissionsAndroid.PERMISSIONS as Record<string, Permission | undefined>)
        .POST_NOTIFICATIONS;
      if (postNotifications) {
        androidPermissions.push(postNotifications);
      }

      await PermissionsAndroid.requestMultiple(androidPermissions).catch(() => {});
    } else if (Platform.OS === 'ios') {
      await ImagePicker.requestCameraPermissionsAsync().catch(() => {});
    }

    await ImagePicker.requestMediaLibraryPermissionsAsync().catch(() => {});
  } catch {
    // Non-fatal: individual screens still check permissions when needed
  }
}
