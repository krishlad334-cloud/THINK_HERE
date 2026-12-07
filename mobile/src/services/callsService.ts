import { CallRecord } from '@/types';
import { apiRequest } from './apiClient';

export async function getCalls(params: Record<string, string | number | boolean> = {}) {
  const res = await apiRequest<{ calls?: CallRecord[]; pagination?: any } | CallRecord[]>(
    '/calls',
    { params }
  );
  const data: any = res?.data || {};
  return {
    calls: Array.isArray(data.calls) ? data.calls : Array.isArray(data) ? data : [],
    pagination: data.pagination || null,
  };
}

export async function getIceServers() {
  const res = await apiRequest('/calls/ice-servers');
  const data: any = res?.data || res || {};
  return {
    iceServers:
      Array.isArray(data.iceServers) && data.iceServers.length > 0
        ? data.iceServers
        : [{ urls: 'stun:stun.l.google.com:19302' }],
    hasTurn: Boolean(data.hasTurn),
    ringTimeoutMs: Number(data.ringTimeoutMs) || 45000,
  };
}

export async function getActiveCall() {
  const res = await apiRequest('/calls/active');
  const data: any = res?.data || res || {};
  return {
    activeCall: data.activeCall || null,
    incomingCall: data.incomingCall || null,
    outgoingCall: data.outgoingCall || null,
  };
}

export async function getCallPresence(userId: string) {
  if (!userId) return { userId: '', online: false };
  const res = await apiRequest(`/calls/presence/${encodeURIComponent(userId)}`);
  const data: any = res?.data || res || {};
  return {
    userId: data.userId || String(userId),
    online: Boolean(data.online),
  };
}

export async function initiateCall(body: {
  conversationId?: string | null;
  thoughtId?: string | null;
  calleeId?: string | null;
  callType?: 'audio' | 'video';
}) {
  const res = await apiRequest('/calls/initiate', {
    method: 'POST',
    data: body,
  });
  return res?.data || res || {};
}

export async function acceptCall(callId: string) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/accept`, {
    method: 'PATCH',
    data: {},
  });
  return res?.data || res || {};
}

export async function rejectCall(callId: string, body: { reason?: string } = {}) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/reject`, {
    method: 'PATCH',
    data: body,
  });
  return res?.data || res || {};
}

export async function endCall(
  callId: string,
  body: { durationSeconds?: number; reason?: string } = {}
) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/end`, {
    method: 'PATCH',
    data: body,
  });
  return res?.data || res || {};
}
