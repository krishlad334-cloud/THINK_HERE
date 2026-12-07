import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 5 * 60_000,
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
