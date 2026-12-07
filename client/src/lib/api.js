import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

/** Origin that serves /uploads (same as the API origin when VITE_API_URL is absolute). */
export const ASSET_ORIGIN = /^https?:\/\//i.test(API_URL) ? new URL(API_URL).origin : '';

export const http = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 20000,
});

const isTimeout = (error) => error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';

/**
 * Turns any axios failure into an Error with a friendly .message, plus .status, .code and .errors.
 * An idempotent GET that times out or never reaches the server is retried once, because a
 * sleeping free-plan host can take a while to answer its first requests.
 */
http.interceptors.response.use(
  (res) => res,
  (error) => {
    const config = error.config;
    const canceled = axios.isCancel(error) || error.code === 'ERR_CANCELED';
    if (config && !error.response && !canceled && !config._retried && (config.method || 'get').toLowerCase() === 'get') {
      config._retried = true;
      return http.request(config);
    }

    const status = error.response?.status;
    const body = error.response?.data;
    let message = body?.message;
    if (!message) {
      if (isTimeout(error)) message = 'The server is waking up. Please try again in a moment.';
      else if (!error.response) message = "Can't reach the server. Check your connection and try again.";
      else message = 'Something went wrong. Please try again.';
    }
    const err = new Error(message);
    err.status = status;
    err.code = body?.code;
    err.errors = body?.errors || [];
    if (typeof window !== 'undefined') {
      if (status === 401) {
        window.dispatchEvent(new CustomEvent('hh:unauthorized'));
      } else if (status === 403 && body?.code === 'ACCOUNT_SUSPENDED') {
        // The account was suspended mid-session: AuthContext signs out and explains why.
        window.dispatchEvent(new CustomEvent('hh:unauthorized', { detail: { reason: 'suspended' } }));
      }
    }
    return Promise.reject(err);
  }
);

/** Returns `data` from the { success, data } envelope. */
export const unwrap = (res) => res.data.data;

/** Returns { items, meta } for paginated endpoints. */
export const unwrapPage = (res) => ({ items: res.data.data, meta: res.data.meta });

/** Builds FormData from a plain object. Arrays/objects are JSON-encoded; File lists appended. */
export function toFormData(fields = {}, files = {}) {
  const fd = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value) || (typeof value === 'object' && !(value instanceof Date))) {
      fd.append(key, JSON.stringify(value));
    } else if (value instanceof Date) {
      fd.append(key, value.toISOString());
    } else {
      fd.append(key, String(value));
    }
  });
  Object.entries(files).forEach(([key, value]) => {
    if (!value) return;
    const list = Array.isArray(value) ? value : [value];
    list.filter(Boolean).forEach((file) => fd.append(key, file));
  });
  return fd;
}
