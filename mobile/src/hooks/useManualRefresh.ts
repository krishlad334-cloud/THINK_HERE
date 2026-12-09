import { useCallback, useState } from 'react';

/**
 * Tracks explicit pull-to-refresh gestures independently from TanStack Query's
 * background refetch intervals so background polling never shows a stuck spinner.
 */
export function useManualRefresh(refetchFn: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchFn();
    } finally {
      setRefreshing(false);
    }
  }, [refetchFn]);

  return { refreshing, onRefresh };
}
