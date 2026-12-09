const WEB_PERMISSIONS_STORAGE_KEY = 'overthink_web_permissions_prompted_v1';

export function hasPromptedWebPermissions() {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(WEB_PERMISSIONS_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWebPermissionsPrompted() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEB_PERMISSIONS_STORAGE_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
}

/**
 * Requests browser Camera, Microphone, Notifications, and (when supported) Contacts access
 * from a direct user gesture so live calls and alerts work cleanly without unexpected blocks.
 */
export async function requestWorkspaceBrowserPermissions() {
  const results = {
    camera: 'unavailable',
    microphone: 'unavailable',
    notifications: 'unavailable',
    contacts: 'unavailable',
  };

  if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      stream.getTracks().forEach((track) => track.stop());
      results.camera = 'granted';
      results.microphone = 'granted';
    } catch {
      // Fallback: request microphone alone if camera is unavailable/denied
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioOnly.getTracks().forEach((track) => track.stop());
        results.microphone = 'granted';
        results.camera = 'denied';
      } catch {
        results.camera = 'denied';
        results.microphone = 'denied';
      }
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const status =
        Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
      results.notifications = status;
    } catch {
      results.notifications = 'denied';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.contacts && 'ContactsManager' in window) {
    try {
      await navigator.contacts.select(['name', 'email', 'tel'], { multiple: false });
      results.contacts = 'granted';
    } catch {
      results.contacts = 'skipped';
    }
  }

  markWebPermissionsPrompted();
  return results;
}
