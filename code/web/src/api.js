const BASE = '/api/v1';

const TOKEN_KEY = 'gongtu_token';
const USER_KEY = 'gongtu_user';

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setUser(user) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function logout() {
  setToken('');
  setUser(null);
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const t = token || getToken();
  if (t) headers.Authorization = `Bearer ${t}`;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let json;
  try {
    json = await res.json();
  } catch {
    throw new Error(`请求失败 (${res.status})`);
  }
  return { status: res.status, ...json };
}

export const api = {
  login: (studentNo, password) => request('/auth/login', { method: 'POST', body: { studentNo, password } }),
  changePassword: (oldPassword, newPassword, tempToken) =>
    request('/auth/change-password', { method: 'POST', body: { oldPassword, newPassword }, token: tempToken }),
  me: () => request('/auth/me'),

  myPlacement: () => request('/placements/mine'),
  students: () => request('/placements/students'),

  reports: (page = 1, size = 20) => request(`/reports?page=${page}&size=${size}`),
  report: (id) => request(`/reports/${id}`),
  submitReport: (payload) => request('/reports', { method: 'POST', body: payload }),

  alerts: (status = '') => request(`/alerts${status ? `?status=${status}` : ''}`),
  alert: (id) => request(`/alerts/${id}`),
  confirmAlert: (id, note) => request(`/alerts/${id}/confirm`, { method: 'POST', body: { note } }),
  alertAction: (id, action, note) => request(`/alerts/${id}/actions`, { method: 'POST', body: { action, note } }),

  checkin: (payload) => request('/checkins', { method: 'POST', body: payload }),
};
