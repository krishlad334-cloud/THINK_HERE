import { resolveAssetUrl } from './apiClient';

/**
 * Stop every track in a MediaStream safely.
 * @param {MediaStream|null|undefined} stream
 */
export function stopMediaStream(stream) {
  if (!stream || typeof stream.getTracks !== 'function') return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track errors
    }
  });
}

/**
 * Map a getUserMedia failure into a user-friendly dialog descriptor.
 * @param {unknown} err
 * @param {'audio'|'video'} callType
 */
export function classifyMediaError(err, callType = 'audio') {
  const name = err?.name || '';
  const isVideo = callType === 'video';
  const mediaLabel = isVideo ? 'Microphone and Camera' : 'Microphone';

  if (name === 'UnsupportedMediaContext' || name === 'TypeError') {
    return {
      code: 'unsupported_context',
      callType,
      title: `${mediaLabel} Unavailable Here`,
      description:
        'Browser calling requires a secure HTTPS connection (or localhost) and a modern browser with WebRTC support.',
      steps: [
        'Make sure you are accessing OverThink over HTTPS (or localhost for local development).',
        'Use an up-to-date Chrome, Edge, Safari, or Firefox browser.',
      ],
    };
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return {
      code: 'permission_denied',
      callType,
      title: `${mediaLabel} Permission Blocked`,
      description: `OverThink needs access to your ${mediaLabel.toLowerCase()} to place or answer this ${
        isVideo ? 'video' : 'audio'
      } call. Your browser denied access or blocked permissions for this site.`,
      steps: [
        'Click the padlock or site-settings icon to the left of the address bar.',
        `Set ${mediaLabel} permissions from "Block" to "Allow".`,
        'Refresh or retry the call once permissions are enabled.',
      ],
    };
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return {
      code: 'device_not_found',
      callType,
      title: isVideo ? 'Camera or Microphone Not Found' : 'Microphone Not Found',
      description: isVideo
        ? 'No working microphone or camera was detected on this device.'
        : 'No working microphone was detected on this device.',
      steps: [
        `Check that your ${isVideo ? 'microphone and webcam are' : 'microphone is'} plugged in and enabled in system settings.`,
        'If using Bluetooth headphones or an external webcam, reconnect it and try again.',
      ],
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      code: 'device_busy',
      callType,
      title: `${mediaLabel} In Use`,
      description: `Your ${mediaLabel.toLowerCase()} appears to be locked by another application or browser tab.`,
      steps: [
        'Close other video conferencing apps (Zoom, Meet, Teams) or tabs using your mic/camera.',
        'Retry your call.',
      ],
    };
  }

  return {
    code: 'media_error',
    callType,
    title: `Could Not Access ${mediaLabel}`,
    description: err?.message || `Unable to start ${mediaLabel.toLowerCase()} for this call.`,
    steps: [
      `Verify ${mediaLabel.toLowerCase()} permissions in your browser site settings.`,
      'Ensure no other app is blocking your audio/video hardware.',
    ],
  };
}

/**
 * Request local microphone (and camera for video calls).
 * @param {'audio'|'video'} callType
 */
export async function requestUserMediaForCall(callType = 'audio') {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const err = new Error('getUserMedia is not available in this browser or context.');
    err.name = 'UnsupportedMediaContext';
    throw Object.assign(err, { mediaError: classifyMediaError(err, callType) });
  }

  const constraints = {
    audio: true,
    video:
      callType === 'video'
        ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
        : false,
  };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    throw Object.assign(err, { mediaError: classifyMediaError(err, callType) });
  }
}

/**
 * Request a camera track for mid-call upgrade or camera switch.
 * @param {'user'|'environment'} facingMode
 * @param {string|null} [deviceId]
 */
export async function requestCameraTrack(facingMode = 'user', deviceId = null) {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const err = new Error('getUserMedia is not available.');
    err.name = 'UnsupportedMediaContext';
    throw Object.assign(err, { mediaError: classifyMediaError(err, 'video') });
  }

  const videoConstraints = deviceId
    ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
    : { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } };

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints });
    const [track] = stream.getVideoTracks();
    return { stream, track: track || null };
  } catch (err) {
    throw Object.assign(err, { mediaError: classifyMediaError(err, 'video') });
  }
}

/**
 * Extract callId consistently from socket or REST payloads.
 */
export function extractCallId(payload) {
  if (!payload) return null;
  if (typeof payload === 'string') return payload;
  const raw =
    payload.callId ||
    payload.call?._id ||
    payload.call?.id ||
    payload.call?.callId ||
    payload._id ||
    payload.id ||
    null;
  return raw != null ? String(raw) : null;
}

/**
 * Extract ID from a string or populated Mongoose user/conversation/thought object.
 */
export function extractEntityId(val) {
  if (!val) return null;
  if (typeof val === 'object') {
    const raw = val._id || val.id || null;
    return raw != null ? String(raw) : null;
  }
  return String(val);
}

/**
 * Normalize a call payload from `call:incoming`, `call:ringing`, or `GET /api/calls/active`.
 */
export function normalizeCallPayload(payload, currentUserId = null) {
  if (!payload) return null;
  const base = payload.call && typeof payload.call === 'object' ? { ...payload.call, ...payload } : payload;
  const callId = extractCallId(base);

  const callerObj =
    (base.caller && typeof base.caller === 'object' ? base.caller : null) ||
    (base.callerId && typeof base.callerId === 'object' ? base.callerId : null);
  const calleeObj =
    (base.callee && typeof base.callee === 'object' ? base.callee : null) ||
    (base.calleeId && typeof base.calleeId === 'object' ? base.calleeId : null);

  const callerId = extractEntityId(callerObj || base.callerId || base.caller);
  const calleeId = extractEntityId(calleeObj || base.calleeId || base.callee);

  const isCaller =
    currentUserId && callerId
      ? String(callerId) === String(currentUserId)
      : Boolean(base.direction === 'outgoing');

  const peerObj = isCaller ? calleeObj : callerObj;
  const peerId = isCaller ? calleeId : callerId;

  const participantName =
    base.participantName ||
    peerObj?.name ||
    (isCaller ? base.calleeName : base.callerName) ||
    'Participant';

  const rawAvatar =
    base.participantAvatar ||
    peerObj?.avatar ||
    peerObj?.profileImage ||
    (isCaller ? base.calleeAvatar : base.callerAvatar) ||
    '';

  const participantRole =
    base.participantRole ||
    peerObj?.role ||
    (isCaller ? base.calleeRole : base.callerRole) ||
    '';

  const callType = base.callType === 'video' ? 'video' : 'audio';

  return {
    callId,
    conversationId: extractEntityId(base.conversationId || base.conversation),
    thoughtId: extractEntityId(base.thoughtId || base.thought),
    callType,
    status: base.status || 'ringing',
    ringTimeoutMs: Number(base.ringTimeoutMs) || 45000,
    callerId,
    calleeId,
    callerName: callerObj?.name || base.callerName || (isCaller ? 'You' : participantName),
    callerAvatar:
      resolveAssetUrl(callerObj?.avatar || callerObj?.profileImage || base.callerAvatar || '') || null,
    calleeName: calleeObj?.name || base.calleeName || (!isCaller ? 'You' : participantName),
    calleeAvatar:
      resolveAssetUrl(calleeObj?.avatar || calleeObj?.profileImage || base.calleeAvatar || '') || null,
    participantId: peerId,
    participantName,
    participantAvatar: resolveAssetUrl(rawAvatar) || null,
    participantRole,
    isCaller,
    startedAt: base.startedAt ? new Date(base.startedAt).getTime() : Date.now(),
    acceptedAt: base.acceptedAt ? new Date(base.acceptedAt).getTime() : null,
  };
}

/**
 * Format duration in seconds as MM:SS (or H:MM:SS if >= 1 hour).
 */
export function formatCallTimer(totalSeconds = 0) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}
