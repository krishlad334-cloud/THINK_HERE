import { NativeModules, PermissionsAndroid, Platform, UIManager } from 'react-native';

export interface E2eeCallState {
  active: boolean;
  protocol: string;
  safetyCode: string | null;
  fingerprintTag: string | null;
}

export const INITIAL_E2EE_STATE: E2eeCallState = {
  active: false,
  protocol: 'DTLS-SRTP',
  safetyCode: null,
  fingerprintTag: null,
};

let cachedWebRtcModule: any | null | undefined;

export function getWebRtcModule(): any | null {
  if (cachedWebRtcModule !== undefined) return cachedWebRtcModule;
  if (Platform.OS === 'web' || !NativeModules || !NativeModules.WebRTCModule) {
    cachedWebRtcModule = null;
    return null;
  }
  try {
    const mod = require('react-native-webrtc');
    if (mod && typeof mod.RTCPeerConnection === 'function' && mod.mediaDevices) {
      const hasRtcView =
        typeof UIManager?.getViewManagerConfig === 'function'
          ? Boolean(UIManager.getViewManagerConfig('RTCVideoView'))
          : true;
      cachedWebRtcModule = hasRtcView ? mod : { ...mod, RTCView: null };
      return cachedWebRtcModule;
    }
  } catch {
  }
  cachedWebRtcModule = null;
  return null;
}

export function isWebRtcNativeAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  return Boolean(NativeModules && NativeModules.WebRTCModule);
}

export function serializeSdp(desc: any): { type: string; sdp: string } | null {
  if (!desc || !desc.type || !desc.sdp) return null;
  return {
    type: String(desc.type),
    sdp: String(desc.sdp),
  };
}

export function serializeIceCandidate(cand: any): Record<string, any> | null {
  if (!cand || cand.candidate === undefined) return null;
  return {
    candidate: String(cand.candidate),
    sdpMid: cand.sdpMid ?? null,
    sdpMLineIndex: cand.sdpMLineIndex ?? null,
  };
}

export function stopNativeMediaStream(stream: any): void {
  if (!stream || typeof stream.getTracks !== 'function') return;
  try {
    stream.getTracks().forEach((track: any) => {
      try {
        track.stop();
      } catch {
      }
    });
  } catch {
  }
}

export async function ensureAndroidCallPermissions(callType: 'audio' | 'video'): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const perms =
      callType === 'video'
        ? [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, PermissionsAndroid.PERMISSIONS.CAMERA]
        : [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
    const results = await PermissionsAndroid.requestMultiple(perms);
    const micGranted =
      results[PermissionsAndroid.PERMISSIONS.RECORD_AUDIO] === PermissionsAndroid.RESULTS.GRANTED;
    const camGranted =
      callType !== 'video' ||
      results[PermissionsAndroid.PERMISSIONS.CAMERA] === PermissionsAndroid.RESULTS.GRANTED;
    return micGranted && camGranted;
  } catch {
    return true;
  }
}

export async function requestNativeCallMedia(
  webrtc: any,
  callType: 'audio' | 'video',
  facingMode: 'user' | 'environment' = 'user'
): Promise<any> {
  if (!webrtc?.mediaDevices?.getUserMedia) {
    throw new Error('Native media devices are unavailable on this build.');
  }

  const permitted = await ensureAndroidCallPermissions(callType);
  if (!permitted) {
    throw new Error('Permission denied for microphone or camera.');
  }

  const audioConstraints = {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  };

  if (callType !== 'video') {
    try {
      return await webrtc.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      });
    } catch {
      return webrtc.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });
    }
  }

  try {
    return await webrtc.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: {
        facingMode,
        width: { ideal: 1280, max: 1920 },
        height: { ideal: 720, max: 1080 },
        frameRate: { ideal: 30 },
      },
    });
  } catch {
    return webrtc.mediaDevices.getUserMedia({
      audio: true,
      video: { facingMode },
    });
  }
}

export async function requestNativeCameraTrack(
  webrtc: any,
  facingMode: 'user' | 'environment' = 'user'
): Promise<{ stream: any; track: any | null }> {
  if (!webrtc?.mediaDevices?.getUserMedia) {
    throw new Error('Camera devices are unavailable on this build.');
  }
  const permitted = await ensureAndroidCallPermissions('video');
  if (!permitted) {
    throw new Error('Camera permission denied.');
  }
  const stream = await webrtc.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode },
  });
  const track = stream?.getVideoTracks?.()?.[0] || null;
  return { stream, track };
}

export function classifyNativeMediaError(err: any, callType: 'audio' | 'video'): string {
  const msg = String(err?.message || err || '');
  if (/permission|denied|notallowed/i.test(msg)) {
    return callType === 'video'
      ? 'Please allow Camera and Microphone permissions in Android App Settings for OverThink.'
      : 'Please allow Microphone permission in Android App Settings for OverThink.';
  }
  if (/in use|busy|notreadable/i.test(msg)) {
    return 'Microphone or camera is currently in use by another app.';
  }
  return msg || 'Could not access microphone or camera on this device.';
}

export function extractDtlsFingerprintFromSdp(sdp?: string | null): string | null {
  if (!sdp || typeof sdp !== 'string') return null;
  const match = sdp.match(/a=fingerprint:\S+\s+([0-9a-fA-F:]+)/);
  if (!match || !match[1]) return null;
  const cleaned = match[1].replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return cleaned.length >= 16 ? cleaned : null;
}

function sha256HexSync(input: string): string {
  const utf8 = unescape(encodeURIComponent(String(input)));
  const bytes: number[] = new Array(utf8.length);
  for (let i = 0; i < utf8.length; i += 1) {
    bytes[i] = utf8.charCodeAt(i) & 0xff;
  }

  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) {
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

  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const W: number[] = new Array(64);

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

export function computeCallSafetyCode(
  fpA?: string | null,
  fpB?: string | null,
  callId: string | null = ''
): { safetyCode: string; fingerprintTag: string } | null {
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
