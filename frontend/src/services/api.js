import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('empl_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally — clear session and redirect
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('empl_token');
      localStorage.removeItem('empl_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  me: () => api.get('/auth/me'),
};

// ── Employee ──────────────────────────────────────────────────────────────────
export const employeeAPI = {
  register: (data) => api.post('/employees', data),
  list: () => api.get('/employees'),
  get: (id) => api.get(`/employees/${id}`),
};

// ── Experience ────────────────────────────────────────────────────────────────
export const experienceAPI = {
  issue: (data) => api.post('/experience', data),
  getByEmployee: (employeeId) => api.get(`/experience/employee/${employeeId}`),
  getByEmployer: (employerId) => api.get(`/experience/employer/${employerId}`),
  get: (certId) => api.get(`/experience/${certId}`),
  verify: (certId) => api.post(`/experience/${certId}/verify`),
  revoke: (certId, reason) => api.post(`/experience/${certId}/revoke`, { reason }),
};

// ── ZK Proofs ─────────────────────────────────────────────────────────────────
export const zkAPI = {
  generate: (data) => api.post('/zk/generate', data),
  verify: (proofId) => api.post('/zk/verify', { proofId }),
  get: (proofId) => api.get(`/zk/${proofId}`),
};

// ── Identity ──────────────────────────────────────────────────────────────────
export const identityAPI = {
  resolve: (did) => api.get(`/identity/${encodeURIComponent(did)}`),
};

// ── Audit ─────────────────────────────────────────────────────────────────────
export const auditAPI = {
  query: (params) => api.get('/audit', { params }),
};

// ── Explorer ──────────────────────────────────────────────────────────────────
export const explorerAPI = {
  info:        ()           => api.get('/explorer/info'),
  stats:       ()           => api.get('/explorer/stats'),
  blocks:      (params)     => api.get('/explorer/blocks', { params }),
  block:       (num)        => api.get(`/explorer/blocks/${num}`),
  transaction: (txId)       => api.get(`/explorer/transactions/${txId}`),
};

export default api;
