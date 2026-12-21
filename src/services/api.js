const SESSION_KEY = 'erapor_session_v1';
const CACHE_KEY = 'erapor_data_cache_v2';
const QUEUE_KEY = 'erapor_offline_queue_v2';

export function getSavedSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(CACHE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getCachedData() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedData(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function getOfflineQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function pushOfflineQueue(item) {
  try {
    const q = getOfflineQueue();
    q.push(item);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {
    // ignore
  }
}

export function setOfflineQueue(items) {
  try {
    if (!items || items.length === 0) {
      localStorage.removeItem(QUEUE_KEY);
    } else {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
    }
  } catch {
    // ignore
  }
}

export function clearOfflineQueue() {
  try {
    localStorage.removeItem(QUEUE_KEY);
  } catch {
    // ignore
  }
}

async function request(path, options = {}, token = '') {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Terjadi kesalahan koneksi.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  login: (payload) => request('/api/login', { method: 'POST', body: JSON.stringify(payload) }),
  logout: (token) => request('/api/logout', { method: 'POST', body: '{}' }, token),
  changePin: (token, payload) =>
    request('/api/account/change-pin', { method: 'POST', body: JSON.stringify(payload) }, token),
  bootstrap: (token) => request('/api/bootstrap', { method: 'GET' }, token),
  getDayReport: (token, studentId, date) =>
    request(
      `/api/reports/day?studentId=${encodeURIComponent(studentId)}&date=${encodeURIComponent(date)}`,
      { method: 'GET' },
      token
    ),
  saveReport: (token, payload) =>
    request('/api/reports', { method: 'POST', body: JSON.stringify(payload) }, token),
  getSemesterDetail: (token, studentId, semesterKey) =>
    request(
      `/api/semester-reports/detail?studentId=${encodeURIComponent(studentId)}&semesterKey=${encodeURIComponent(semesterKey)}`,
      { method: 'GET' },
      token
    ),
  saveSemesterReport: (token, payload) =>
    request('/api/semester-reports', { method: 'POST', body: JSON.stringify(payload) }, token),
  uploadSemesterPdfToDrive: (token, payload) =>
    request('/api/semester-reports/drive-upload', { method: 'POST', body: JSON.stringify(payload) }, token),
  syncBatch: (token, items) =>
    request('/api/reports/batch', { method: 'POST', body: JSON.stringify({ items }) }, token),
  getMessages: (token) => request('/api/messages', { method: 'GET' }, token),
  sendMessage: (token, payload) =>
    request('/api/messages', { method: 'POST', body: JSON.stringify(payload) }, token),
  addStudent: (token, payload) =>
    request('/api/students', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateStudent: (token, id, payload) =>
    request(`/api/students/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),
  adminCreateAccount: (token, payload) =>
    request('/api/admin/accounts', { method: 'POST', body: JSON.stringify(payload) }, token),
  adminUpdateAccount: (token, accountType, id, payload) =>
    request(`/api/admin/accounts/${accountType}/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),
  adminDeleteAccount: (token, accountType, id) =>
    request(`/api/admin/accounts/${accountType}/${id}`, { method: 'DELETE' }, token),
  adminCreateStudent: (token, payload) =>
    request('/api/admin/students', { method: 'POST', body: JSON.stringify(payload) }, token),
  adminUpdateStudent: (token, id, payload) =>
    request(`/api/admin/students/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),
  adminDeleteStudent: (token, id) =>
    request(`/api/admin/students/${id}`, { method: 'DELETE' }, token),
  adminUpdateSchoolSettings: (token, payload) =>
    request('/api/admin/school-settings', { method: 'PATCH', body: JSON.stringify(payload) }, token),
};
