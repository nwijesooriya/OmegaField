import axios from "axios";
import type { AxiosRequestConfig, AxiosResponse } from "axios";

const backendOrigin =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window === "undefined"
    ? "http://localhost:5000"
    : `${window.location.protocol}//${window.location.hostname}:5000`);

// Create an Axios instance
const api = axios.create({
  baseURL: `${backendOrigin.replace(/\/$/, "")}/api`,
});

const getCacheLifetime = 15_000;
const getResponseCache = new Map<string, { expiresAt: number; promise: Promise<AxiosResponse<unknown>> }>();

export function cachedGet<T>(url: string, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
  const now = Date.now();
  for (const [key, entry] of getResponseCache) {
    if (entry.expiresAt <= now) getResponseCache.delete(key);
  }

  const token = typeof window === "undefined" ? "" : localStorage.getItem("token") ?? "";
  const uri = api.getUri({ ...config, baseURL: config?.baseURL ?? api.defaults.baseURL, url });
  const key = `${token}:${uri}`;
  const cached = getResponseCache.get(key);
  if (cached && cached.expiresAt > now) return cached.promise as Promise<AxiosResponse<T>>;

  const promise = api.get<T>(url, config);
  const entry = { expiresAt: Number.POSITIVE_INFINITY, promise: promise as Promise<AxiosResponse<unknown>> };
  getResponseCache.set(key, entry);
  void promise.then(
    () => {
      if (getResponseCache.get(key) === entry) entry.expiresAt = Date.now() + getCacheLifetime;
    },
    () => {
      if (getResponseCache.get(key) === entry) getResponseCache.delete(key);
    },
  );
  return promise;
}

// Add a request interceptor to attach the JWT token
api.interceptors.request.use(
  (config) => {
    if (config.method && config.method.toLowerCase() !== "get") getResponseCache.clear();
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
