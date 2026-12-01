/**
 * client/src/api/client.js
 *
 * Central Axios HTTP client for talking to the Express backend.
 * - Attaches the JWT from localStorage to every request.
 * - Redirects to Login (clears session) on 401 responses.
 */
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach Bearer token if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ims_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: handle 401 (expired/invalid token) globally
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    // Do not trigger redirect loop on /auth/login itself
    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('ims_token');
      localStorage.removeItem('ims_user');
      if (onUnauthorized) onUnauthorized();
    }
    return Promise.reject(error);
  }
);

/**
 * Extract a readable error message (including per-field validation errors)
 * from an Axios error response.
 */
export const getErrorMessage = (err) => {
  const data = err.response?.data;
  if (!data) return err.message || 'Network error';
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map((e) => `${e.field}: ${e.message}`).join(' | ');
  }
  return data.message || 'Request failed';
};

/**
 * Download an authenticated CSV or PDF file via Axios blob.
 */
export const downloadFile = async (url, fallbackFilename) => {
  const res = await api.get(url, { responseType: 'blob' });
  const disposition = res.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
  return filename;
};

// Lightweight in-memory Stale-While-Revalidate cache for Dashboard telemetry,
// keyed by userId so switching between Admin and Staff never leaks cached data.
const dashboardCache = new Map();

export const getDashboardCache = (userId) => {
  if (!userId) return null;
  return dashboardCache.get(String(userId)) || null;
};

export const setDashboardCache = (userId, patch) => {
  if (!userId) return;
  const key = String(userId);
  const current = dashboardCache.get(key) || {};
  dashboardCache.set(key, { ...current, ...patch, updatedAt: Date.now() });
};

export const invalidateDashboardCache = (userId = null) => {
  if (userId) {
    dashboardCache.delete(String(userId));
  } else {
    dashboardCache.clear();
  }
};

export default api;

