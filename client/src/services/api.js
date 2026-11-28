import axios from "axios";
import { useAuthStore } from "../store/authStore";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// Request interceptor
api.interceptors.request.use((config) => {
  // basahin ang token mula sa useAuthStore.getState().token
  const token = useAuthStore.getState().token;
  // kung may token, i-set ang config.headers.Authorization = `Bearer ${token}`
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // i-return ang config
  return config;
});

// Response interceptor
api.interceptors.response.use(
  // i-return ang response
  (response) => response,
  // kung error
  (error) => {
    const url = error.config?.url ?? "";
    const isAuthRequest =
      url.includes("/auth/login") || url.includes("/auth/register");

    if (error.response?.status === 401 && !isAuthRequest) {
      useAuthStore.getState().logout();
      window.location.href = "/login";
    }
    // i-reject ang error
    return Promise.reject(error);
  },
);

export default api;
