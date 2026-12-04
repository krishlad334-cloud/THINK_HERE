const DEFAULT_API_URL = 'https://think-backend-2ren.onrender.com';

const normalizeApiBaseUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
};

const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env?.VITE_API_URL || DEFAULT_API_URL
);

const LEGACY_JWT_KEY = 'overthink_jwt_token';
const TAB_SECRET_KEY = 'overthink_tab_secret_v1';
const TAB_SESSION_KEY = 'overthink_tab_session_v1';
const LAST_LEAVE_KEY = 'overthink_last_leave_at';
const BROADCAST_CHANNEL_NAME = 'overthink_tab_guard_v1';
const PROTECTED_PATH_PREFIXES = ['/workspace', '/assessment', '/app', '/dashboard'];

const generateRandomHex = (bytes = 24) => {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.padEnd(bytes * 2, '0');
};

export const RUNTIME_TAB_INSTANCE_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : generateRandomHex(16);

const readBootNavigationType = () => {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
    return 'navigate';
  }
  try {
    const entries = performance.getEntriesByType('navigation');
    return entries?.[0]?.type || 'navigate';
  } catch {
    return 'navigate';
  }
};

export const BOOT_NAVIGATION_TYPE = readBootNavigationType();

let memorySession = null;
let liveChannel = null;
let liveOwnedSid = null;
let bootEvaluationPromise = null;

const debugEvents = [];

export const maskSecret = (val) => {
  const str = String(val || '').trim();
  if (!str) return 'none';
  if (str.length <= 10) return `${str.slice(0, 3)}***`;
  return `${str.slice(0, 6)}...${str.slice(-4)}`;
};

export function debugSessionLog(stage, details = {}, level = 'info') {
  const safeDetails = { ...details };
  if (safeDetails.sid) safeDetails.sid = maskSecret(safeDetails.sid);
  if (safeDetails.urlSid) safeDetails.urlSid = maskSecret(safeDetails.urlSid);
  if (safeDetails.storedSid) safeDetails.storedSid = maskSecret(safeDetails.storedSid);
  if (safeDetails.token) safeDetails.token = '[REDACTED]';
  if (safeDetails.tabSecret) safeDetails.tabSecret = '[REDACTED]';

  const entry = {
    ts: new Date().toISOString(),
    stage,
    ...safeDetails,
  };
  debugEvents.push(entry);
  if (debugEvents.length > 35) {
    debugEvents.shift();
  }

  if (typeof window !== 'undefined') {
    window.__OVERTHINK_SESSION_DEBUG__ = {
      instanceId: maskSecret(RUNTIME_TAB_INSTANCE_ID),
      bootNavType: BOOT_NAVIGATION_TYPE,
      currentPath: `${window.location.pathname}${window.location.search}`,
      activeOwnedSid: maskSecret(liveOwnedSid),
      hasSessionToken: Boolean(getTabAuthToken()),
      events: [...debugEvents],
    };
  }

  const logger = level === 'warn' ? console.warn : console.info;
  logger('[OverThink:Session]', stage, safeDetails);
}

export function scrubLegacyPersistentTokens() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_JWT_KEY);
    }
  } catch {
    // Ignore storage errors in restricted WebViews
  }
}

export function getOrCreateTabSecret() {
  try {
    let secret = sessionStorage.getItem(TAB_SECRET_KEY);
    if (!secret || secret.length < 16) {
      secret = generateRandomHex(24);
      sessionStorage.setItem(TAB_SECRET_KEY, secret);
    }
    return secret;
  } catch {
    return memorySession?.tabSecret || null;
  }
}

export function rotateTabSecret() {
  const nextSecret = generateRandomHex(24);
  try {
    sessionStorage.setItem(TAB_SECRET_KEY, nextSecret);
  } catch {
    // Ignore storage errors
  }
  return nextSecret;
}

export function getTabSecret() {
  try {
    return sessionStorage.getItem(TAB_SECRET_KEY) || memorySession?.tabSecret || '';
  } catch {
    return memorySession?.tabSecret || '';
  }
}

export function readStoredTabSession() {
  scrubLegacyPersistentTokens();
  try {
    const raw = sessionStorage.getItem(TAB_SESSION_KEY);
    if (!raw) return memorySession;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.token || !parsed.sid) return null;
    memorySession = parsed;
    return parsed;
  } catch {
    return memorySession;
  }
}

export function getTabAuthToken() {
  const session = readStoredTabSession();
  return session?.token || '';
}

export function getTabSessionId() {
  const session = readStoredTabSession();
  return session?.sid || '';
}

export function setTabSession({ token, sid, tabSecret, userId = null, expiresAt = null }) {
  scrubLegacyPersistentTokens();
  const activeSecret = tabSecret || getOrCreateTabSecret();
  if (!token || !sid || !activeSecret) {
    clearTabSession();
    return null;
  }

  const record = {
    token,
    sid,
    tabSecret: activeSecret,
    userId,
    expiresAt,
    createdAt: Date.now(),
  };

  memorySession = record;
  try {
    sessionStorage.setItem(TAB_SECRET_KEY, activeSecret);
    sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(record));
    sessionStorage.removeItem(LAST_LEAVE_KEY);
  } catch (err) {
    debugSessionLog('STORAGE_WRITE_WARNING', { error: err.message }, 'warn');
  }

  registerLiveTabOwner(sid);
  debugSessionLog('SESSION_STORED_FOR_TAB', { sid, userId });
  return record;
}

export function clearTabSession({ rotateSecret = true } = {}) {
  const prevSid = memorySession?.sid || null;
  scrubLegacyPersistentTokens();
  memorySession = null;
  unregisterLiveTabOwner();

  try {
    sessionStorage.removeItem(TAB_SESSION_KEY);
    sessionStorage.removeItem(LAST_LEAVE_KEY);
    if (rotateSecret) {
      rotateTabSecret();
    }
  } catch {
    // Ignore storage errors
  }

  if (prevSid) {
    debugSessionLog('SESSION_CLEARED', { sid: prevSid, rotateSecret });
  }
}

export function markPageLeaveTimestamp() {
  try {
    if (readStoredTabSession()) {
      sessionStorage.setItem(LAST_LEAVE_KEY, String(Date.now()));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearPageLeaveTimestamp() {
  try {
    sessionStorage.removeItem(LAST_LEAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isProtectedRoutePath(pathname = '') {
  const clean = String(pathname || '').toLowerCase();
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

export function parseAppLocation(loc = typeof window !== 'undefined' ? window.location : null) {
  if (!loc) {
    return { pathname: '/', view: 'landing', authMode: 'login', sid: null, tab: null, hasSidParam: false };
  }

  const pathname = String(loc.pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(loc.search || '');
  const sid = params.get('sid')?.trim() || null;
  const tab = params.get('tab')?.trim() || null;
  const modeParam = params.get('mode')?.trim() || null;

  if (pathname === '/login') {
    return { pathname, view: 'auth', authMode: 'login', sid, tab, hasSidParam: Boolean(sid) };
  }
  if (pathname === '/register') {
    return { pathname, view: 'auth', authMode: 'register', sid, tab, hasSidParam: Boolean(sid) };
  }
  if (pathname === '/auth') {
    return {
      pathname,
      view: 'auth',
      authMode: modeParam === 'register' ? 'register' : 'login',
      sid,
      tab,
      hasSidParam: Boolean(sid),
    };
  }
  if (pathname === '/assessment') {
    return { pathname, view: 'consultant_test', authMode: 'login', sid, tab, hasSidParam: Boolean(sid) };
  }
  if (isProtectedRoutePath(pathname)) {
    return { pathname, view: 'app', authMode: 'login', sid, tab, hasSidParam: Boolean(sid) };
  }

  return { pathname, view: 'landing', authMode: 'login', sid, tab, hasSidParam: Boolean(sid) };
}

export function buildWorkspaceUrl(view, sid, tab = null) {
  const basePath = view === 'consultant_test' ? '/assessment' : '/workspace';
  const params = new URLSearchParams();
  if (sid) params.set('sid', sid);
  if (view === 'app' && tab) params.set('tab', tab);
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function unregisterLiveTabOwner() {
  if (liveChannel) {
    try {
      if (liveOwnedSid) {
        liveChannel.postMessage({
          type: 'RELEASE_SESSION_OWNER',
          sid: liveOwnedSid,
          ownerId: RUNTIME_TAB_INSTANCE_ID,
        });
      }
      liveChannel.close();
    } catch {
      // Ignore BroadcastChannel close errors
    }
    liveChannel = null;
  }
  liveOwnedSid = null;
}

export function registerLiveTabOwner(sid) {
  if (!sid || typeof BroadcastChannel === 'undefined') {
    liveOwnedSid = sid || null;
    return;
  }

  if (liveChannel && liveOwnedSid === sid) return;
  unregisterLiveTabOwner();

  liveOwnedSid = sid;
  try {
    liveChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    liveChannel.onmessage = (event) => {
      const msg = event?.data;
      if (!msg || typeof msg !== 'object') return;
      if (
        msg.type === 'PING_SESSION_OWNER' &&
        msg.sid === liveOwnedSid &&
        msg.requesterId !== RUNTIME_TAB_INSTANCE_ID
      ) {
        liveChannel.postMessage({
          type: 'PONG_SESSION_OWNER',
          sid: liveOwnedSid,
          ownerId: RUNTIME_TAB_INSTANCE_ID,
        });
        debugSessionLog('DUPLICATE_TAB_PING_REJECTED', { sid: liveOwnedSid }, 'warn');
      }
    };
  } catch {
    liveChannel = null;
  }
}

export function checkLiveSessionOwnerInOtherTab(sid, timeoutMs = 140) {
  if (!sid || typeof BroadcastChannel === 'undefined') {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    let settled = false;
    let probeChannel = null;
    let timer = null;

    const finish = (foundOtherOwner) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      if (probeChannel) {
        try {
          probeChannel.close();
        } catch {
          // Ignore close errors
        }
      }
      resolve(foundOtherOwner);
    };

    try {
      probeChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      probeChannel.onmessage = (event) => {
        const msg = event?.data;
        if (
          msg &&
          msg.type === 'PONG_SESSION_OWNER' &&
          msg.sid === sid &&
          msg.ownerId &&
          msg.ownerId !== RUNTIME_TAB_INSTANCE_ID
        ) {
          finish(true);
        }
      };

      timer = setTimeout(() => finish(false), timeoutMs);
      probeChannel.postMessage({
        type: 'PING_SESSION_OWNER',
        sid,
        requesterId: RUNTIME_TAB_INSTANCE_ID,
      });
    } catch {
      finish(false);
    }
  });
}

export async function revokeSessionOnServer(
  sessionSnapshot,
  reason = 'manual_logout',
  { useKeepalive = false } = {}
) {
  const sid = sessionSnapshot?.sid;
  const token = sessionSnapshot?.token;
  const tabSecret = sessionSnapshot?.tabSecret;
  if (!sid && !token) return;

  const endpoint = `${API_BASE_URL}/auth/logout`;
  const payload = JSON.stringify({ sid, token, tabSecret, reason });

  debugSessionLog('SERVER_LOGOUT_DISPATCH', { sid, reason, useKeepalive });

  try {
    await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(tabSecret ? { 'X-Tab-Secret': tabSecret } : {}),
        ...(sid ? { 'X-Session-Id': sid } : {}),
      },
      body: payload,
      keepalive: Boolean(useKeepalive),
    });
  } catch {
    if (useKeepalive && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        navigator.sendBeacon(endpoint, new Blob([payload], { type: 'text/plain;charset=UTF-8' }));
      } catch {
        // Ignore beacon fallback errors
      }
    }
  }
}

export async function verifySessionLinkWithServer({ sid, tabSecret = '', token = '', timeoutMs = 4000 }) {
  if (!sid) {
    return { valid: false, code: 'INVALID_SESSION_ID', message: 'Session identifier missing.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${API_BASE_URL}/auth/session/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(tabSecret ? { 'X-Tab-Secret': tabSecret } : {}),
        'X-Session-Id': sid,
      },
      body: JSON.stringify({ sid, tabSecret, token }),
      signal: controller.signal,
    });

    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      return { valid: true, code: 'SESSION_VALID', data: data.data };
    }

    return {
      valid: false,
      code: data?.data?.code || (res.status === 403 ? 'TAB_MISMATCH' : 'SESSION_INVALID'),
      message:
        data?.message ||
        'This workspace link cannot be opened in another tab or browser.',
    };
  } catch {
    return {
      valid: false,
      code: 'LOCAL_TAB_MISMATCH',
      message:
        'This workspace link is locked to the original browser tab and cannot be opened here.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runBootEvaluation() {
  scrubLegacyPersistentTokens();
  const loc = parseAppLocation();
  const stored = readStoredTabSession();
  const isProtected = isProtectedRoutePath(loc.pathname) || loc.hasSidParam;

  debugSessionLog('BOOT_EVALUATE_START', {
    navType: BOOT_NAVIGATION_TYPE,
    pathname: loc.pathname,
    urlSid: loc.sid,
    storedSid: stored?.sid || null,
    isProtected,
  });

  // 1. Check Duplicate Tab FIRST (never revoke Tab 1's server session!)
  if (stored?.sid) {
    const ownedElsewhere = await checkLiveSessionOwnerInOtherTab(stored.sid);
    if (ownedElsewhere) {
      debugSessionLog(
        'BOOT_BLOCKED_DUPLICATE_TAB',
        { storedSid: stored.sid, urlSid: loc.sid },
        'warn'
      );
      clearTabSession({ rotateSecret: true });
      return {
        status: 'blocked',
        code: 'DUPLICATE_TAB_BLOCKED',
        sid: loc.sid || stored.sid,
        message:
          'Duplicate tab detected. Your active OverThink session is already open in another tab and cannot be cloned.',
      };
    }
  }

  // 2. If user left the site or navigated back/forward, invalidate previous session immediately
  if (stored && BOOT_NAVIGATION_TYPE !== 'reload') {
    const snapshot = { ...stored };
    clearTabSession({ rotateSecret: true });
    revokeSessionOnServer(snapshot, `boot_${BOOT_NAVIGATION_TYPE}`, { useKeepalive: true });

    debugSessionLog(
      'BOOT_REVOKED_ON_RETURN',
      { storedSid: snapshot.sid, navType: BOOT_NAVIGATION_TYPE, isProtected },
      'warn'
    );

    if (isProtected) {
      return {
        status: 'blocked',
        code: 'SESSION_ENDED_ON_LEAVE',
        sid: loc.sid || snapshot.sid,
        message:
          'Your session ended because you navigated back or left the website. Please sign in again to continue.',
      };
    }

    return {
      status: 'logged_out',
      code: 'SESSION_ENDED_ON_LEAVE',
      view: loc.view,
      authMode: loc.authMode,
      notice:
        'You were automatically signed out when leaving or going back from OverThink. Please sign in again.',
    };
  }

  // 3. Protected URL validation (/workspace, /assessment, or ?sid=...)
  if (isProtected) {
    if (!stored || !stored.token || !stored.tabSecret || !stored.sid) {
      const serverCheck = loc.sid
        ? await verifySessionLinkWithServer({ sid: loc.sid, timeoutMs: 3000 })
        : null;

      const blockCode = serverCheck?.code || 'COPIED_LINK_BLOCKED';
      const blockMessage =
        serverCheck?.message ||
        'This OverThink link is locked to its original browser tab and cannot be opened in another tab or browser.';

      debugSessionLog(
        'BOOT_BLOCKED_MISSING_TAB_SESSION',
        { urlSid: loc.sid, code: blockCode },
        'warn'
      );

      clearTabSession({ rotateSecret: true });
      return {
        status: 'blocked',
        code: blockCode,
        sid: loc.sid,
        message: blockMessage,
      };
    }

    if (loc.sid && loc.sid !== stored.sid) {
      debugSessionLog(
        'BOOT_BLOCKED_SID_MISMATCH',
        { urlSid: loc.sid, storedSid: stored.sid },
        'warn'
      );
      return {
        status: 'blocked',
        code: 'SESSION_ID_MISMATCH',
        sid: loc.sid,
        message:
          'The session link in the address bar does not match this browser tab session. Copied links cannot be opened here.',
      };
    }

    // Valid F5 reload inside the same active tab!
    clearPageLeaveTimestamp();
    registerLiveTabOwner(stored.sid);
    debugSessionLog('BOOT_RELOAD_ALLOWED', { sid: stored.sid, tab: loc.tab });

    return {
      status: 'active',
      sid: stored.sid,
      view: loc.view,
      tab: loc.tab,
      pathname: loc.pathname,
    };
  }

  // 4. Reload on public landing/auth routes should not silently keep an old workspace session
  if (stored) {
    const snapshot = { ...stored };
    clearTabSession({ rotateSecret: true });
    revokeSessionOnServer(snapshot, 'public_route_reload', { useKeepalive: true });
    debugSessionLog('BOOT_CLEARED_ON_PUBLIC_ROUTE', { storedSid: snapshot.sid }, 'warn');
  }

  return {
    status: 'guest',
    view: loc.view,
    authMode: loc.authMode,
  };
}

export function evaluateBootSession() {
  if (!bootEvaluationPromise) {
    bootEvaluationPromise = runBootEvaluation();
  }
  return bootEvaluationPromise;
}

export function resetBootEvaluationForTests() {
  bootEvaluationPromise = null;
}
