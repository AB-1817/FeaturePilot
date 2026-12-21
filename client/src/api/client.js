import axios from 'axios';

export const apiClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.message) {
    return error.response.data.error.message;
  }
  if (error?.message) {
    return error.message;
  }
  return fallback;
}

export const authApi = {
  login: async (credentials) => {
    const res = await apiClient.post('/auth/login', credentials);
    return res.data.data;
  },
  logout: async () => {
    const res = await apiClient.post('/auth/logout');
    return res.data.data;
  },
  me: async () => {
    const res = await apiClient.get('/auth/me');
    return res.data.data;
  },
};

export const dashboardApi = {
  getSummary: async () => {
    const res = await apiClient.get('/dashboard/summary');
    return res.data.data;
  },
};

export const projectsApi = {
  list: async () => {
    const res = await apiClient.get('/projects');
    return res.data.data.projects;
  },
  get: async (projectId) => {
    const res = await apiClient.get(`/projects/${projectId}`);
    return res.data.data.project;
  },
  create: async (payload) => {
    const res = await apiClient.post('/projects', payload);
    return res.data.data; // { project, apiKeys }
  },
  update: async (projectId, payload) => {
    const res = await apiClient.patch(`/projects/${projectId}`, payload);
    return res.data.data.project;
  },
  remove: async (projectId) => {
    const res = await apiClient.delete(`/projects/${projectId}`);
    return res.data.data;
  },
  rotateKey: async (projectId, environment) => {
    const res = await apiClient.post(`/projects/${projectId}/keys/${environment}/rotate`);
    return res.data.data; // { environment, prefix, rotatedAt, apiKey }
  },
  getAuditLogs: async (projectId, params = {}) => {
    const res = await apiClient.get(`/projects/${projectId}/audit-logs`, { params });
    return res.data.data;
  },
  evaluate: async (projectId, payload) => {
    const res = await apiClient.post(`/projects/${projectId}/evaluate`, payload);
    return res.data.data;
  },
};

export const flagsApi = {
  list: async (projectId, params = {}) => {
    const res = await apiClient.get(`/projects/${projectId}/flags`, { params });
    return res.data.data; // { items, pagination }
  },
  get: async (projectId, flagId) => {
    const res = await apiClient.get(`/projects/${projectId}/flags/${flagId}`);
    return res.data.data.flag;
  },
  create: async (projectId, payload) => {
    const res = await apiClient.post(`/projects/${projectId}/flags`, payload);
    return res.data.data.flag;
  },
  update: async (projectId, flagId, payload) => {
    const res = await apiClient.patch(`/projects/${projectId}/flags/${flagId}`, payload);
    return res.data.data.flag;
  },
  remove: async (projectId, flagId) => {
    const res = await apiClient.delete(`/projects/${projectId}/flags/${flagId}`);
    return res.data.data;
  },
};
