import { AppNotification } from '@/types';
import { normalizeNotification } from '@/utils/normalizers';
import { apiRequest } from './apiClient';

export async function getNotifications(): Promise<AppNotification[]> {
  const res = await apiRequest<{ notifications?: any[] }>('/notifications');
  const list = res.data?.notifications || [];
  return list.map(normalizeNotification).filter(Boolean) as AppNotification[];
}

export async function markNotificationRead(notifId: string): Promise<AppNotification | null> {
  const res = await apiRequest<{ notification?: any }>(`/notifications/${notifId}/read`, {
    method: 'PATCH',
  });
  return normalizeNotification(res.data?.notification);
}

export async function markAllNotificationsRead(): Promise<number> {
  const res = await apiRequest<{ modifiedCount?: number }>('/notifications/read-all', {
    method: 'PATCH',
  });
  return res.data?.modifiedCount ?? 0;
}
