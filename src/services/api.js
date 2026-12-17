// src/services/api.js
// Production Fetch Wrapper complying with Slipway API - Frontend Integration Guide

const RAW_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_BACKEND_URL
)?.trim();
const CLEAN_URL = RAW_URL ? RAW_URL.replace(/\/api(\/v1)?\/?$/, '').replace(/\/$/, '') : '';
const BASE = CLEAN_URL ? `${CLEAN_URL}/api/v1` : '/api/v1';
export const API_BASE = BASE;
const WRITE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  constructor(status, body, requestId) {
    super(body?.error?.message ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body?.error?.code ?? 'HTTP_ERROR';
    this.details = body?.error?.details;
    this.requestId = requestId;
  }
}

const TOKEN_KEY = 'deploy_portal_token';
const REFRESH_TOKEN_KEY = 'deploy_portal_refresh_token';
const CSRF_KEY = 'deploy_portal_csrf';

let inMemoryToken = localStorage.getItem(TOKEN_KEY) || null;
let inMemoryRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY) || null;
let inMemoryCsrfToken = localStorage.getItem(CSRF_KEY) || null;

export const getAuthToken = () => inMemoryToken || localStorage.getItem(TOKEN_KEY);
export const getRefreshToken = () => inMemoryRefreshToken || localStorage.getItem(REFRESH_TOKEN_KEY);

export const setAuthTokens = ({ accessToken, refreshToken } = {}) => {
  if (accessToken) {
    inMemoryToken = accessToken;
    localStorage.setItem(TOKEN_KEY, accessToken);
  }
  if (refreshToken) {
    inMemoryRefreshToken = refreshToken;
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
};

export const clearAuthTokens = () => {
  inMemoryToken = null;
  inMemoryRefreshToken = null;
  inMemoryCsrfToken = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(CSRF_KEY);
};

export const setCsrfToken = (token) => {
  if (token) {
    inMemoryCsrfToken = token;
    localStorage.setItem(CSRF_KEY, token);
  }
};

export const getCsrfToken = () =>
  inMemoryCsrfToken ||
  localStorage.getItem(CSRF_KEY) ||
  document.cookie
    .split('; ')
    .find((c) => c.startsWith('csrf_token=') || c.startsWith('_csrf='))
    ?.split('=')[1];

// Read-only support view: platform staff open a workspace in a tab of its own. The session token
// lives in that tab's sessionStorage only, and goes with every request from it.
export const SUPPORT_SESSION_KEY = 'support_session'
export const getSupportSessionToken = () => sessionStorage.getItem(SUPPORT_SESSION_KEY)
export const leaveSupportSession = () => {
  sessionStorage.removeItem(SUPPORT_SESSION_KEY)
  window.location.assign('/platform-admin')
}

let onSessionEndedCallback = null;
export const setOnSessionEnded = (fn) => {
  onSessionEndedCallback = fn;
};

const onSessionEnded = () => {
  if (onSessionEndedCallback) {
    onSessionEndedCallback();
  }
};

async function send(path, { method = 'GET', body, query } = {}) {
  const url = RAW_URL ? new URL(BASE + path) : new URL(BASE + path, window.location.origin);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v != null) url.searchParams.set(k, v);
  }

  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  // Attach Bearer token for cross-origin SPA requests
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const supportToken = getSupportSessionToken();
  if (supportToken) {
    headers['X-Support-Session'] = supportToken;
  }

  if (
    WRITE.has(method) &&
    ![
      '/auth/login',
      '/auth/register',
      '/auth/accept-invite',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/mfa/verify',
    ].includes(path)
  ) {
    const csrf = getCsrfToken();
    if (csrf) {
      headers['X-CSRF-Token'] = decodeURIComponent(csrf);
    }
  }

  return fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
  });
}

let refreshing = null; // one refresh shared by every request that hit 401
export const refreshSession = () =>
(refreshing ??= (async () => {
  try {
    const rf = getRefreshToken();
    const res = await send('/auth/refresh', {
      method: 'POST',
      body: rf ? { refreshToken: rf } : undefined,
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => null);
    if (data?.accessToken || data?.refreshToken) {
      setAuthTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    }
    if (data?.csrfToken || data?.csrf_token) {
      setCsrfToken(data.csrfToken || data.csrf_token);
    }
    return true;
  } catch {
    return false;
  } finally {
    refreshing = null;
  }
})());

export async function api(path, options = {}) {
  let res = await send(path, options);
  const isAuthCall = [
    '/auth/login',
    '/auth/register',
    '/auth/confirm-email',
    '/auth/resend-confirmation',
    '/auth/accept-invite',
    '/auth/refresh',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/verify-reset-token',
    '/auth/mfa/verify',
  ].includes(path);

  // Automatically capture CSRF token if returned in header
  const csrfHeader = res.headers.get('X-CSRF-Token') || res.headers.get('x-csrf-token');
  if (csrfHeader) {
    setCsrfToken(csrfHeader);
  }

  // The support session ended or expired: back to the console, still signed in as staff.
  if (res.status === 401 && getSupportSessionToken()) {
    const peek = await res.clone().json().catch(() => null);
    if (peek?.error?.code === 'SUPPORT_SESSION_ENDED') {
      leaveSupportSession();
      throw new ApiError(401, peek, res.headers.get('X-Request-Id'));
    }
  }

  if (res.status === 401 && !isAuthCall && (await refreshSession())) {
    res = await send(path, options); // retry once with the new token
  }

  if (res.status === 401 && !isAuthCall) {
    clearAuthTokens();
    onSessionEnded();
  }

  const requestId = res.headers.get('X-Request-Id');
  const data = res.status === 204 ? null : await res.json().catch(() => null);

  // Automatically capture returned tokens & CSRF from response body
  if (data?.accessToken || data?.refreshToken) {
    setAuthTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
  }

  if (data?.csrfToken || data?.csrf_token) {
    setCsrfToken(data.csrfToken || data.csrf_token);
  }

  // The workspace started requiring two-factor sign-in: send the person to turn it on.
  if (res.status === 403 && data?.error?.code === 'WORKSPACE_MFA_REQUIRED' && window.location.pathname !== '/profile') {
    window.location.assign('/profile?tab=security');
  }

  if (!res.ok) {
    throw new ApiError(res.status, data, requestId);
  }

  return data;
}

/**
 * Downloads a file from the API (e.g. a CSV export) and saves it in the browser.
 * Returns the response headers, so callers can read things like X-Export-Rows.
 */
export async function apiDownload(path, { query, filename } = {}) {
  let res = await send(path, { query });
  if (res.status === 401 && (await refreshSession())) res = await send(path, { query });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(res.status, data, res.headers.get('X-Request-Id'));
  }
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? filename ?? 'download';
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return res.headers;
}

/**
 * Utility to map details.fields from 400 VALIDATION_FAILED to input field errors
 * Strips the 'body.' prefix so field names match form inputs directly.
 */
export function mapValidationErrors(details) {
  if (!details?.fields || !Array.isArray(details.fields)) return {};
  const errors = {};
  for (const item of details.fields) {
    const fieldName = item.field?.replace(/^(body|query|params)\./, '') || item.field;
    if (fieldName) {
      errors[fieldName] = item.message;
    }
  }
  return errors;
}
