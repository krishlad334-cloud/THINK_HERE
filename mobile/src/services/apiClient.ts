import { create as createAxios, AxiosError, AxiosRequestConfig } from 'axios';
import {
  API_BASE_URL,
  API_ORIGIN,
  REQUEST_TIMEOUT_MS,
  WAKEUP_RETRY_DELAY_MS,
} from '@/constants/config';
import {
  getOrCreateTabSecret,
  getSyncSession,
  getSyncTabSecret,
  readStoredSession,
} from './sessionStorage';

const WAKEUP_STATUS_CODES = new Set([502, 503, 504]);

let hasBackendResponded = false;
let hasAttemptedFirstRetry = false;

type UnauthorizedListener = (detail: { code: string; message: string }) => void;

let unauthorizedListener: UnauthorizedListener | null = null;

export function registerUnauthorizedListener(fn: UnauthorizedListener | null) {
  unauthorizedListener = fn;
}

export function getSocketConfig() {
  const session = getSyncSession();
  return {
    url: API_ORIGIN,
    auth: {
      token: session?.token || '',
      sid: session?.sid || '',
      tabSecret: session?.tabSecret || getSyncTabSecret(),
    },
  };
}

export const apiClient = createAxios({
  baseURL: API_BASE_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
  },
});

export interface ApiRequestOptions extends AxiosRequestConfig {
  skipAuth?: boolean;
}

export class ApiError extends Error {
  status?: number;
  code?: string | null;
  data?: any;
  errors?: any;

  constructor(message: string, opts?: { status?: number; code?: string | null; data?: any; errors?: any }) {
    super(message);
    this.name = 'ApiError';
    this.status = opts?.status;
    this.code = opts?.code ?? null;
    this.data = opts?.data ?? null;
    this.errors = opts?.errors ?? null;
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiRequest<T = any>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<{ success: boolean; message: string; data: T }> {
  const { skipAuth = false, headers = {}, data, method = 'GET', ...rest } = options;

  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const requestHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  let token = '';
  let sid = '';
  let tabSecret = '';

  if (!skipAuth) {
    const session = getSyncSession() || (await readStoredSession());
    token = session?.token || '';
    sid = session?.sid || '';
    tabSecret = session?.tabSecret || (await getOrCreateTabSecret());

    if (token && !requestHeaders.Authorization) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
    if (tabSecret && !requestHeaders['X-Tab-Secret']) {
      requestHeaders['X-Tab-Secret'] = tabSecret;
    }
    if (sid && !requestHeaders['X-Session-Id']) {
      requestHeaders['X-Session-Id'] = sid;
    }
  } else {
    tabSecret = getSyncTabSecret() || (await getOrCreateTabSecret());
    if (tabSecret && !requestHeaders['X-Tab-Secret']) {
      requestHeaders['X-Tab-Secret'] = tabSecret;
    }
  }

  if (data !== undefined && !(data instanceof FormData) && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  const execute = () =>
    apiClient.request({
      url: normalizedEndpoint,
      method,
      headers: requestHeaders,
      data,
      ...rest,
    });

  let response;
  try {
    try {
      response = await execute();
    } catch (err) {
      const axiosErr = err as AxiosError<any>;
      const status = axiosErr.response?.status;
      const isWakeStatus = status !== undefined && WAKEUP_STATUS_CODES.has(status);
      const isNetworkOrTimeout =
        isWakeStatus ||
        axiosErr.code === 'ECONNABORTED' ||
        !axiosErr.response;

      if (!hasBackendResponded && !hasAttemptedFirstRetry && isNetworkOrTimeout) {
        hasAttemptedFirstRetry = true;
        await wait(WAKEUP_RETRY_DELAY_MS);
        response = await execute();
      } else {
        throw err;
      }
    }
  } catch (err) {
    const axiosErr = err as AxiosError<any>;
    if (axiosErr.response) {
      const resStatus = axiosErr.response.status;
      const payload = axiosErr.response.data;
      const msg =
        payload?.message ||
        payload?.error ||
        (WAKEUP_STATUS_CODES.has(resStatus)
          ? `OverThink backend is temporarily unavailable (HTTP ${resStatus}). Please try again shortly.`
          : `Request failed with status ${resStatus}`);

      const apiErr = new ApiError(msg, {
        status: resStatus,
        code: payload?.data?.code || null,
        data: payload?.data || null,
        errors: payload?.data?.errors || null,
      });

      if (
        resStatus === 401 &&
        !skipAuth &&
        token &&
        !normalizedEndpoint.startsWith('/auth/login') &&
        !normalizedEndpoint.startsWith('/auth/register') &&
        !normalizedEndpoint.startsWith('/auth/reset-password') &&
        !normalizedEndpoint.startsWith('/auth/logout') &&
        !normalizedEndpoint.startsWith('/auth/session/verify')
      ) {
        unauthorizedListener?.({
          code: apiErr.code || 'SESSION_EXPIRED',
          message: msg,
        });
      }

      throw apiErr;
    }

    const networkMsg =
      axiosErr.code === 'ECONNABORTED'
        ? 'OverThink server is taking longer than expected to wake up. Please retry in a few seconds.'
        : 'Unable to reach OverThink server. Please check your internet connection and try again.';
    throw new ApiError(networkMsg, { code: 'NETWORK_ERROR' });
  }

  if (!WAKEUP_STATUS_CODES.has(response.status)) {
    hasBackendResponded = true;
  }

  const payload = response.data;
  if (payload?.success === false) {
    throw new ApiError(payload?.message || 'Request failed', {
      status: response.status,
      code: payload?.data?.code || null,
      data: payload?.data || null,
      errors: payload?.data?.errors || null,
    });
  }

  return payload || { success: true, message: '', data: null as T };
}
