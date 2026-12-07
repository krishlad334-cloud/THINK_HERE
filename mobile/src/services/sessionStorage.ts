import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_KEYS } from '@/constants/config';
import { AuthSession } from '@/types';

let memorySession: AuthSession | null = null;
let memoryTabSecret: string | null = null;

function generateRandomHex(bytes = 24): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < bytes * 2; i += 1) {
    result += chars[Math.floor(Math.random() * 16)];
  }
  return result;
}

export async function getOrCreateTabSecret(): Promise<string> {
  if (memoryTabSecret && memoryTabSecret.length >= 16) {
    return memoryTabSecret;
  }
  try {
    const existing = await SecureStore.getItemAsync(SECURE_STORE_KEYS.TAB_SECRET);
    if (existing && existing.length >= 16) {
      memoryTabSecret = existing;
      return existing;
    }
  } catch {
    // Fallback to memory if SecureStore fails on web/restricted env
  }

  const next = generateRandomHex(24);
  memoryTabSecret = next;
  try {
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.TAB_SECRET, next);
  } catch {
    // Ignore storage error
  }
  return next;
}

export async function rotateTabSecret(): Promise<string> {
  const next = generateRandomHex(24);
  memoryTabSecret = next;
  try {
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.TAB_SECRET, next);
  } catch {
    // Ignore storage error
  }
  return next;
}

export function getSyncSession(): AuthSession | null {
  return memorySession;
}

export function getSyncTabSecret(): string {
  return memorySession?.tabSecret || memoryTabSecret || '';
}

export async function readStoredSession(): Promise<AuthSession | null> {
  if (memorySession?.token && memorySession?.sid) {
    return memorySession;
  }
  try {
    const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.token || !parsed?.sid) return null;
    memorySession = parsed;
    if (parsed.tabSecret) memoryTabSecret = parsed.tabSecret;
    return parsed;
  } catch {
    return memorySession;
  }
}

export async function saveStoredSession(session: AuthSession): Promise<void> {
  memorySession = session;
  if (session.tabSecret) {
    memoryTabSecret = session.tabSecret;
  }
  try {
    await SecureStore.setItemAsync(SECURE_STORE_KEYS.SESSION, JSON.stringify(session));
    if (session.tabSecret) {
      await SecureStore.setItemAsync(SECURE_STORE_KEYS.TAB_SECRET, session.tabSecret);
    }
  } catch {
    // Ignore SecureStore failures in unsupported environments
  }
}

export async function clearStoredSession(rotateSecret = true): Promise<void> {
  memorySession = null;
  try {
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.SESSION);
  } catch {
    // Ignore delete error
  }
  if (rotateSecret) {
    await rotateTabSecret();
  }
}

export async function readDemoConsultantCreds(): Promise<{
  email: string;
  mobile: string;
  password: string;
} | null> {
  try {
    const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.DEMO_CONSULTANT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.email && parsed?.password) return parsed;
  } catch {
    return null;
  }
  return null;
}

export async function saveDemoConsultantCreds(creds: {
  email: string;
  mobile: string;
  password: string;
}): Promise<void> {
  try {
    await SecureStore.setItemAsync(
      SECURE_STORE_KEYS.DEMO_CONSULTANT,
      JSON.stringify(creds)
    );
  } catch {
    // Ignore storage errors
  }
}
