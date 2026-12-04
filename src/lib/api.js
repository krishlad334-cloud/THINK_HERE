import {
  API_BASE_URL,
  API_ORIGIN,
  apiRequest,
  clearAuthToken,
  getAuthToken,
  getSessionId,
  getSocketConfig,
  getTabSecret,
  resolveAssetUrl,
  setAuthToken,
} from '../utils/apiClient';

export {
  API_BASE_URL,
  API_ORIGIN,
  apiRequest,
  clearAuthToken,
  getAuthToken,
  getSessionId,
  getSocketConfig,
  getTabSecret,
  resolveAssetUrl,
  setAuthToken,
};

/**
 * Fetch call history / logs for the authenticated user.
 * @param {Record<string, string | number | boolean>} [params]
 */
export async function getCalls(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val));
    }
  });
  const query = qs.toString() ? `?${qs.toString()}` : '';
  const res = await apiRequest(`/calls${query}`);
  const data = res?.data || {};
  return {
    calls: Array.isArray(data.calls) ? data.calls : Array.isArray(data) ? data : [],
    pagination: data.pagination || null,
  };
}

/**
 * Fetch ICE/STUN/TURN server configuration and ring timeout from backend.
 * @returns {Promise<{ iceServers: RTCIceServer[], hasTurn: boolean, ringTimeoutMs: number }>}
 */
export async function getIceServers() {
  const res = await apiRequest('/calls/ice-servers');
  const data = res?.data || res || {};
  return {
    iceServers:
      Array.isArray(data.iceServers) && data.iceServers.length > 0
        ? data.iceServers
        : [{ urls: 'stun:stun.l.google.com:19302' }],
    hasTurn: Boolean(data.hasTurn),
    ringTimeoutMs: Number(data.ringTimeoutMs) || 45000,
  };
}

/**
 * Check if the user has an active, incoming, or outgoing call on the server.
 * @returns {Promise<{ activeCall: object|null, incomingCall: object|null, outgoingCall: object|null }>}
 */
export async function getActiveCall() {
  const res = await apiRequest('/calls/active');
  const data = res?.data || res || {};
  return {
    activeCall: data.activeCall || null,
    incomingCall: data.incomingCall || null,
    outgoingCall: data.outgoingCall || null,
  };
}

/**
 * Check live online presence for a specific user ID.
 * @param {string} userId
 * @returns {Promise<{ userId: string, online: boolean }>}
 */
export async function getCallPresence(userId) {
  if (!userId) return { userId: '', online: false };
  const res = await apiRequest(`/calls/presence/${encodeURIComponent(userId)}`);
  const data = res?.data || res || {};
  return {
    userId: data.userId || String(userId),
    online: Boolean(data.online),
  };
}

/**
 * Initiate a new audio/video call via REST (used as fallback or explicit initiation).
 * @param {{ conversationId?: string|null, thoughtId?: string|null, calleeId?: string|null, callType?: 'audio'|'video' }} body
 */
export async function initiateCall(body = {}) {
  const res = await apiRequest('/calls/initiate', {
    method: 'POST',
    body,
  });
  return res?.data || res || {};
}

/**
 * Accept a ringing incoming call via REST.
 * @param {string} callId
 */
export async function acceptCall(callId) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/accept`, {
    method: 'PATCH',
    body: {},
  });
  return res?.data || res || {};
}

/**
 * Reject or decline a ringing incoming call via REST.
 * @param {string} callId
 * @param {{ reason?: string }} [body]
 */
export async function rejectCall(callId, body = {}) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/reject`, {
    method: 'PATCH',
    body,
  });
  return res?.data || res || {};
}

/**
 * End an active or ringing call via REST.
 * @param {string} callId
 * @param {{ durationSeconds?: number, reason?: string }} [body]
 */
export async function endCall(callId, body = {}) {
  const res = await apiRequest(`/calls/${encodeURIComponent(callId)}/end`, {
    method: 'PATCH',
    body,
  });
  return res?.data || res || {};
}
