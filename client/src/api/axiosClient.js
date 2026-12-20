import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Normalize API errors into a predictable shape for UI components & toasts.
axiosClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const serverPayload = error.response?.data;
    const normalized = {
      status: error.response?.status || 0,
      message:
        serverPayload?.message ||
        (error.code === 'ECONNABORTED'
          ? 'Request timed out while contacting the PulseGuard server.'
          : 'Unable to reach the PulseGuard API server. Verify it is running.'),
      errors: Array.isArray(serverPayload?.errors) ? serverPayload.errors : [],
    };
    return Promise.reject(normalized);
  }
);

export default axiosClient;
