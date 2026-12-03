import axios from 'axios';
import { API_BASE_URL, getAuthToken } from './utils/apiClient';

const API = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
});

API.interceptors.request.use((config) => {
  if (!config.skipAuth) {
    const token = getAuthToken();
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export default API;