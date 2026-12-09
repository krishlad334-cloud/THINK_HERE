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

/**
 * Extract the normalized DTLS certificate SHA-256 fingerprint from an SDP string.
 * Both WebRTC peers exchange their DTLS certificate fingerprints in SDP offer/answer
 * so SRTP media keys are authenticated peer-to-peer without sharing private keys.
 * @param {string|null|undefined} sdp
 * @returns {string|null}
 */
export function extractDtlsFingerprintFromSdp(sdp) {
  if (!sdp || typeof sdp !== 'string') return null;
  const match = sdp.match(/a=fingerprint:\S+\s+([0-9a-fA-F:]+)/);
  if (!match || !match[1]) return null;
  const cleaned = match[1].replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return cleaned.length >= 16 ? cleaned : null;
}

function sha256HexSync(input) {
  const utf8 = unescape(encodeURIComponent(String(input)));
  const bytes = new Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    bytes[i] = utf8.charCodeAt(i) & 0xff;
  }

  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) {
    bytes.push(0);
  }
  const hiLen = Math.floor(bitLen / 0x100000000);
  const loLen = bitLen >>> 0;
  for (let i = 3; i >= 0; i -= 1) bytes.push((hiLen >>> (i * 8)) & 0xff);
  for (let i = 3; i >= 0; i -= 1) bytes.push((loLen >>> (i * 8)) & 0xff);

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  const W = new Array(64);

  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      const idx = offset + i * 4;
      W[i] = (bytes[idx] << 24) | (bytes[idx + 1] << 16) | (bytes[idx + 2] << 8) | bytes[idx + 3];
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
      const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((word) => (word >>> 0).toString(16).padStart(8, '0').toUpperCase()).join('');
}

/**
 * Derive an identical 6-digit Safety Verification Code + 8-hex digest from
 * both endpoints' SDP DTLS fingerprints + callId (order-independent).
 * Both caller and callee compute the exact same code to verify zero MITM tampering.
 */
export function computeCallSafetyCode(fpA, fpB, callId = '') {
  if (!fpA || !fpB) return null;
  const pair = [String(fpA).toUpperCase(), String(fpB).toUpperCase()].sort();
  const digest = sha256HexSync(`${pair[0]}|${pair[1]}|${callId || ''}`);
  const numVal = parseInt(digest.slice(0, 8), 16) % 1000000;
  const padded = String(numVal).padStart(6, '0');
  return {
    safetyCode: `${padded.slice(0, 3)}-${padded.slice(3, 6)}`,
    fingerprintTag: `${digest.slice(8, 12)}·${digest.slice(12, 16)}`,
  };
}
