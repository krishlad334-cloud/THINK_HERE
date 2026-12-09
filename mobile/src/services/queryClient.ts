import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

export const QUERY_KEYS = {
  ME: ['auth', 'me'] as const,
  CONSULTANTS: ['auth', 'consultants'] as const,
  MY_THOUGHTS: ['thoughts', 'my'] as const,
  ALL_THOUGHTS: ['thoughts', 'all'] as const,
  THOUGHT_DETAIL: (id: string) => ['thoughts', 'detail', id] as const,
  CONVERSATIONS: ['conversations'] as const,
  NOTIFICATIONS: ['notifications'] as const,
  JOBS_STATE: ['jobs', 'state'] as const,
  CALLS: ['calls', 'history'] as const,
} as const;

const CACHE_KEY_PREFIX = 'overthink_query_cache_v1_';

const PERSISTABLE_KEYS = [
  QUERY_KEYS.MY_THOUGHTS,
  QUERY_KEYS.ALL_THOUGHTS,
  QUERY_KEYS.CONVERSATIONS,
  QUERY_KEYS.CONSULTANTS,
];

let activePersistTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Hydrates cached thoughts, conversations, and consultants for the signed-in user
 * so cold app starts show existing workspace data immediately.
 */
export async function hydrateUserQueryCache(userId?: string | null) {
  if (!userId) return;
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    PERSISTABLE_KEYS.forEach((key) => {
      const serializedKey = JSON.stringify(key);
      if (parsed[serializedKey] !== undefined && queryClient.getQueryData(key) === undefined) {
        queryClient.setQueryData(key, parsed[serializedKey]);
      }
    });
  } catch {
    // Non-fatal: fresh network queries still populate data cleanly
  }
}

export function scheduleUserQueryPersist(userId?: string | null) {
  if (!userId) return;
  if (activePersistTimer) clearTimeout(activePersistTimer);
  activePersistTimer = setTimeout(() => {
    const snapshot: Record<string, unknown> = {};
    PERSISTABLE_KEYS.forEach((key) => {
      const data = queryClient.getQueryData(key);
      if (data !== undefined) {
        snapshot[JSON.stringify(key)] = data;
      }
    });
    AsyncStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(snapshot)).catch(() => {});
  }, 600);
}

export async function clearUserQueryCache(userId?: string | null) {
  if (activePersistTimer) {
    clearTimeout(activePersistTimer);
    activePersistTimer = null;
  }
  queryClient.clear();
  if (userId) {
    await AsyncStorage.removeItem(`${CACHE_KEY_PREFIX}${userId}`).catch(() => {});
  }
}
