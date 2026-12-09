import {
  clearTabSession,
  debugSessionLog,
  getOrCreateTabSecret,
  getTabAuthToken,
  getTabSecret,
  getTabSessionId,
  scrubLegacyPersistentTokens,
  setTabSession,
} from './sessionSecurity';

const normalizeApiBaseUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
};

const DEFAULT_API_URL = 'https://think-backend-2ren.onrender.com';

export const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env.VITE_API_URL || DEFAULT_API_URL
);
export const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '');

const REQUEST_TIMEOUT_MS = 45000;
const WAKEUP_RETRY_DELAY_MS = 7000;
const WAKEUP_STATUS_CODES = new Set([502, 503, 504]);

let hasBackendResponded = false;
let hasAttemptedFirstRetry = false;

export function resolveAssetUrl(pathOrUrl = '') {
  if (!pathOrUrl || typeof pathOrUrl !== 'string') return '';
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/api/uploads/') || trimmed.startsWith('/api/')) {
    return API_ORIGIN ? `${API_ORIGIN}${trimmed}` : trimmed;
  }
  if (trimmed.startsWith('/uploads/')) {
    return API_BASE_URL ? `${API_BASE_URL}${trimmed}` : trimmed;
  }
  if (trimmed.startsWith('uploads/')) {
    return API_BASE_URL ? `${API_BASE_URL}/${trimmed}` : `/${trimmed}`;
  }
  return trimmed;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchWithTimeout = async (url, fetchOptions) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
};

export function getAuthToken() {
  scrubLegacyPersistentTokens();
  return getTabAuthToken();
}

export function setAuthToken(token, sessionMeta = {}) {
  if (!token) {
    clearTabSession({ rotateSecret: true });
    return;
  }
  const sid = typeof sessionMeta === 'object' ? sessionMeta?.sid : null;
  const userId = typeof sessionMeta === 'object' ? sessionMeta?.userId : null;
  const expiresAt = typeof sessionMeta === 'object' ? sessionMeta?.expiresAt : null;
  const tabSecret =
    (typeof sessionMeta === 'object' ? sessionMeta?.tabSecret : null) ||
    getOrCreateTabSecret();

  if (sid) {
    setTabSession({ token, sid, tabSecret, userId, expiresAt });
  }
}

export function clearAuthToken() {
  clearTabSession({ rotateSecret: true });
}

export function getSessionId() {
  return getTabSessionId();
}

export { getTabSecret };

export function getSocketConfig() {
  return {
    url: API_ORIGIN,
    auth: {
      token: getAuthToken(),
      sid: getSessionId(),
      tabSecret: getTabSecret(),
    },
  };
}

export async function apiRequest(endpoint, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    skipAuth = false,
  } = options;

  const requestHeaders = { ...headers };
  const token = !skipAuth ? getAuthToken() : '';
  const tabSecret = !skipAuth ? getTabSecret() : getOrCreateTabSecret();
  const sid = !skipAuth ? getTabSessionId() : '';

  if (token && !requestHeaders.Authorization) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }
  if (tabSecret && !requestHeaders['X-Tab-Secret']) {
    requestHeaders['X-Tab-Secret'] = tabSecret;
  }
  if (sid && !requestHeaders['X-Session-Id']) {
    requestHeaders['X-Session-Id'] = sid;
  }

  let requestBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    if (!requestHeaders['Content-Type']) {
      requestHeaders['Content-Type'] = 'application/json';
    }
    requestBody = typeof body === 'string' ? body : JSON.stringify(body);
  }

  if (!API_BASE_URL) {
    throw new Error(
      'API URL is not configured. Set VITE_API_URL in .env.local for local dev or in Vercel Environment Variables for production.'
    );
  }

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const requestUrl = `${API_BASE_URL}${normalizedEndpoint}`;
  const fetchOptions = {
    method,
    headers: requestHeaders,
    body: requestBody,
  };

  let response;
  try {
    try {
      response = await fetchWithTimeout(requestUrl, fetchOptions);
      if (WAKEUP_STATUS_CODES.has(response.status) && !hasBackendResponded && !hasAttemptedFirstRetry) {
        throw Object.assign(new Error(`Server waking up (HTTP ${response.status})`), {
          isWakeRetryable: true,
        });
      }
    } catch (err) {
      const isNetworkOrTimeout =
        err?.isWakeRetryable || err?.name === 'AbortError' || err instanceof TypeError;

      if (!hasBackendResponded && !hasAttemptedFirstRetry && isNetworkOrTimeout) {
        hasAttemptedFirstRetry = true;
        await wait(WAKEUP_RETRY_DELAY_MS);
        response = await fetchWithTimeout(requestUrl, fetchOptions);
      } else {
        throw err;
      }
    }
  } catch (networkErr) {
    const message =
      networkErr?.name === 'AbortError'
        ? 'OverThink server is taking longer than expected to respond. Please retry in a few seconds.'
        : 'Unable to reach OverThink server. Please ensure the backend is online or try again shortly.';
    throw new Error(message);
  }

  if (!WAKEUP_STATUS_CODES.has(response.status)) {
    hasBackendResponded = true;
  }

  let payload = null;
  const rawText = await response.text();
  if (rawText) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      const fallbackMessage = WAKEUP_STATUS_CODES.has(response.status)
        ? `OverThink backend is temporarily unavailable (HTTP ${response.status}). Please try again shortly.`
        : `Server returned status ${response.status}.`;
      payload = { success: response.ok, message: fallbackMessage, data: null };
    }
  }

  if (!response.ok || payload?.success === false) {
    const errorMessage =
      payload?.message || `Request failed with status ${response.status}`;
    const err = new Error(errorMessage);
    err.status = response.status;
    err.data = payload?.data || null;
    err.code = payload?.data?.code || null;
    err.errors = payload?.data?.errors || null;

    if (
      response.status === 401 &&
      !skipAuth &&
      token &&
      !normalizedEndpoint.startsWith('/auth/login') &&
      !normalizedEndpoint.startsWith('/auth/register') &&
      !normalizedEndpoint.startsWith('/auth/reset-password') &&
      !normalizedEndpoint.startsWith('/auth/logout') &&
      !normalizedEndpoint.startsWith('/auth/session/verify')
    ) {
      debugSessionLog(
        'API_UNAUTHORIZED_401',
        { endpoint: normalizedEndpoint, code: err.code },
        'warn'
      );
      window.dispatchEvent(
        new CustomEvent('overthink_unauthorized', {
          detail: { code: err.code, message: errorMessage },
        })
      );
    }

    throw err;
  }

  return payload || { success: true, message: '', data: null };
}
