import axios from "axios";

const backendOrigin =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window === "undefined"
    ? "http://localhost:5000"
    : `${window.location.protocol}//${window.location.hostname}:5000`);

// Create an Axios instance
const api = axios.create({
  baseURL: `${backendOrigin.replace(/\/$/, "")}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add a request interceptor to attach the JWT token
api.interceptors.request.use(
  (config) => {
    // Only access localStorage if in browser environment
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
