import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { Attachment } from '@/types';

let cachedExpoAudio: typeof import('expo-audio') | null | undefined;

export function isExpoAudioAvailable(): boolean {
  if (Platform.OS === 'web') return true;
  try {
    return Boolean(requireOptionalNativeModule('ExpoAudio'));
  } catch {
    return false;
  }
}

export function loadExpoAudio(): typeof import('expo-audio') | null {
  if (cachedExpoAudio !== undefined) return cachedExpoAudio;
  if (!isExpoAudioAvailable()) {
    cachedExpoAudio = null;
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedExpoAudio = require('expo-audio');
    return cachedExpoAudio ?? null;
  } catch {
    cachedExpoAudio = null;
    return null;
  }
}

export async function ensureVoiceRecordingPermission(): Promise<boolean> {
  const mod = loadExpoAudio();
  if (!mod?.requestRecordingPermissionsAsync) return false;
  try {
    const res = await mod.requestRecordingPermissionsAsync();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
}

export async function setVoiceRecordingMode(allowsRecording: boolean): Promise<void> {
  const mod = loadExpoAudio();
  if (!mod?.setAudioModeAsync) return;
  try {
    await mod.setAudioModeAsync({
      allowsRecording,
      playsInSilentMode: true,
    });
  } catch {
    // Ignore audio session error on unsupported runtimes
  }
}

export function formatAudioSeconds(totalSeconds = 0): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function isAudioAttachment(att?: Attachment | null): boolean {
  if (!att) return false;
  const type = String(att.type || '').toLowerCase();
  const url = String(att.url || '');
  const name = String(att.name || '');
  if (type === 'audio' || type.startsWith('audio/')) return true;
  if (/^data:audio\//i.test(url)) return true;
  if (/\.(mp3|m4a|ogg|wav|aac|opus)(\?|#|$)/i.test(url || name)) return true;
  return /\.webm(\?|#|$)/i.test(url || name) && /voice|audio/i.test(name);
}
