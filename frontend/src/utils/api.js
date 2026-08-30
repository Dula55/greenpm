// utils/api.js
// Centralized Axios instance. Attaches the JWT from localStorage to
// every request and redirects to login on a 401 (expired/invalid token).

import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('greenpm_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      localStorage.removeItem('greenpm_token');
      localStorage.removeItem('greenpm_user');
      // Full reload so App re-renders the login screen cleanly
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

export default api;
