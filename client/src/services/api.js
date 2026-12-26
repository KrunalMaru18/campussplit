import { Capacitor } from '@capacitor/core';

export const isNativeApp = () => {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch (e) {}
  return (
    window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && !window.location.port)
  );
};

// Default backend URL fallback (Permanent Render Cloud URL)
export const DEFAULT_SERVER_URL = import.meta.env.VITE_API_URL || 'https://campussplit-vskl.onrender.com';

export function getServerBaseUrl() {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem('campussplit_server_url');
    if (custom) {
      const cleaned = custom.trim().replace(/\/+$/, '');
      const isHttpsWeb = window.location.protocol === 'https:' && !isNativeApp();
      const isLocalOverride = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned);
      // Prevent a stale localhost override saved in mobile localStorage from breaking live HTTPS web logins
      if (!(isHttpsWeb && isLocalOverride)) {
        return cleaned;
      }
      localStorage.removeItem('campussplit_server_url');
    }
    if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '');
    if (isNativeApp()) return DEFAULT_SERVER_URL;
  }
  return import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '') : '';
}

export function setServerBaseUrl(url) {
  if (typeof window !== 'undefined') {
    if (url && url.trim()) {
      localStorage.setItem('campussplit_server_url', url.trim().replace(/\/+$/, ''));
    } else {
      localStorage.removeItem('campussplit_server_url');
    }
  }
}

function getAuthToken(endpoint = '') {
  if (endpoint.startsWith('/admin')) {
    return localStorage.getItem('campussplit_admin_token') || localStorage.getItem('campussplit_token');
  }
  return localStorage.getItem('campussplit_token') || localStorage.getItem('campussplit_admin_token');
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem('campussplit_token', token);
  } else {
    localStorage.removeItem('campussplit_token');
  }
}

// Timeout duration in milliseconds (Render Free Tier cold starts can take 15-45s)
const REQUEST_TIMEOUT_MS = 45000;

async function executeFetch(url, options) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Request timed out. The server took too long to respond.');
      timeoutErr.isTimeout = true;
      timeoutErr.isNetworkError = true;
      throw timeoutErr;
    }
    throw err;
  }
}

async function request(endpoint, options = {}, retries = 1) {
  const token = getAuthToken(endpoint);
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const baseUrl = `${getServerBaseUrl()}/api`;
  const fullUrl = `${baseUrl}${endpoint}`;
  let response;

  try {
    response = await executeFetch(fullUrl, {
      ...options,
      headers,
    });
  } catch (err) {
    // Retry once for GET requests on transient network drops
    const isGet = !options.method || options.method.toUpperCase() === 'GET';
    if (retries > 0 && isGet && !err.isTimeout) {
      await new Promise((r) => setTimeout(r, 1000));
      return request(endpoint, options, retries - 1);
    }

    const currentServer = getServerBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const msg = isOffline
      ? 'Please check your internet connection and try again.'
      : err.isTimeout
      ? 'The server is waking up or taking longer than expected. Please try again in a moment.'
      : 'Unable to connect to server.';
    const netErr = new Error(msg);
    netErr.isNetworkError = true;
    netErr.isTimeout = Boolean(err.isTimeout);
    netErr.serverUrl = currentServer;
    throw netErr;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (
      response.status === 401 &&
      !endpoint.includes('/auth/login') &&
      !endpoint.includes('/auth/register') &&
      !endpoint.includes('/admin/login') &&
      !endpoint.includes('/groups/join-with-auth')
    ) {
      // Session expired or invalid token
      if (endpoint.startsWith('/admin')) {
        localStorage.removeItem('campussplit_admin_token');
        localStorage.removeItem('campussplit_admin_user');
      } else {
        localStorage.removeItem('campussplit_token');
        localStorage.removeItem('campussplit_user');
        localStorage.removeItem('campussplit_admin_token');
        localStorage.removeItem('campussplit_admin_user');
        window.dispatchEvent(new Event('auth-logout'));
      }
    }
    const isAuthEndpoint =
      endpoint.includes('/auth/') ||
      endpoint.includes('/admin/login') ||
      endpoint.includes('/groups/join-with-auth');
    let fallbackError = 'Network request failed';
    if (response.status === 403) {
      fallbackError = 'Access denied. You do not have permission for this action.';
    } else if (response.status === 502 || response.status === 504) {
      fallbackError = 'Server is waking up or temporarily unavailable. Please wait a moment and try again.';
    } else if (response.status === 503) {
      fallbackError = isAuthEndpoint
        ? 'A temporary authentication service error occurred.'
        : 'Server is waking up or temporarily unavailable. Please wait a moment and try again.';
    } else if (response.status >= 500) {
      fallbackError = isAuthEndpoint
        ? 'A temporary authentication service error occurred.'
        : 'A temporary server error occurred. Please try again.';
    }
    const error = new Error(data.error || fallbackError);
    error.status = response.status;
    error.code = data.code;
    throw error;
  }

  return data;
}

// Auth API
export const authApi = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
  register: (userData) => request('/auth/register', { method: 'POST', body: JSON.stringify(userData) }),
  getMe: () => request('/auth/me'),
  updateProfile: (profileData) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(profileData) }),
};

// Groups API
export const groupsApi = {
  getAll: () => request('/groups'),
  getById: (groupId) => request(`/groups/${groupId}`),
  create: (groupData) => request('/groups', { method: 'POST', body: JSON.stringify(groupData) }),
  update: (groupId, groupData) => request(`/groups/${groupId}`, { method: 'PUT', body: JSON.stringify(groupData) }),
  delete: (groupId) => request(`/groups/${groupId}`, { method: 'DELETE' }),
  joinByCode: (inviteCode) => request('/groups/join', { method: 'POST', body: JSON.stringify({ inviteCode }) }),
  getGroupPreview: (inviteCode) => request(`/groups/preview/${inviteCode}`),
  joinWithAuth: (data) => request('/groups/join-with-auth', { method: 'POST', body: JSON.stringify(data) }),
  getNetworkInfo: () => request('/network-info'),
  addMember: (groupId, email) => request(`/groups/${groupId}/members`, { method: 'POST', body: JSON.stringify({ email }) }),
};

// Expenses API
export const expensesApi = {
  create: (groupId, expenseData) => request(`/expenses/group/${groupId}`, { method: 'POST', body: JSON.stringify(expenseData) }),
  update: (expenseId, expenseData) => request(`/expenses/${expenseId}`, { method: 'PUT', body: JSON.stringify(expenseData) }),
  delete: (expenseId) => request(`/expenses/${expenseId}`, { method: 'DELETE' }),
  getGroupExpenses: (groupId, params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/expenses/group/${groupId}${query ? '?' + query : ''}`);
  },
};

// Settlements API
export const settlementsApi = {
  create: (groupId, settlementData) => request(`/settlements/group/${groupId}`, { method: 'POST', body: JSON.stringify(settlementData) }),
  delete: (settlementId) => request(`/settlements/${settlementId}`, { method: 'DELETE' }),
  getGroupSettlements: (groupId) => request(`/settlements/group/${groupId}`),
};

// Analytics API
export const analyticsApi = {
  getDashboard: () => request('/analytics/dashboard'),
  getReports: (groupId = 'all') => request(`/analytics/reports?groupId=${groupId}`),
};

// Admin API
export const adminApi = {
  login: (credentials) => request('/admin/login', { method: 'POST', body: JSON.stringify(credentials) }),
  getStats: () => request('/admin/stats'),
  getUsers: () => request('/admin/users'),
  toggleAdminRole: (userId, isAdmin) => request(`/admin/users/${userId}/role`, { method: 'PUT', body: JSON.stringify({ isAdmin }) }),
  updateUserPassword: (userId, newPassword) => request(`/admin/users/${userId}/password`, { method: 'PUT', body: JSON.stringify({ newPassword }) }),
  updateUserDetails: (userId, data) => request(`/admin/users/${userId}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (userId) => request(`/admin/users/${userId}`, { method: 'DELETE' }),
  getGroups: () => request('/admin/groups'),
  deleteGroup: (groupId) => request(`/admin/groups/${groupId}`, { method: 'DELETE' }),
  getActivity: () => request('/admin/activity'),
  clearAllTransactions: () => request('/admin/clear-transactions', { method: 'POST' }),
};

