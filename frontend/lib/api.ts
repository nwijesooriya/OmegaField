import { AdvertisementsApiResponse, CategoriesApiResponse, Category, NewsApiResponse } from "@/types/news";

const backendBaseUrl =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_BACKEND_API_URL ??
  "http://localhost:5000";

const categoryCacheDuration = 15_000;
let categoryCache: { expiresAt: number; promise: Promise<Category[]> } | undefined;

async function fetchJson<T>(path: string): Promise<T> {
  try {
    const response = await fetch(`${backendBaseUrl.replace(/\/$/, "")}${path}`, {
      next: { revalidate: 10 },
    });

    if (!response.ok) {
      throw new Error(`Request failed for ${path}`);
    }

    return (await response.json()) as T;
  } catch {
    throw new Error(`Request failed for ${path}`);
  }
}

export async function getNewsArticles() {
  const response = await fetchJson<NewsApiResponse>("/api/news");
  return response.data;
}

export async function getNewsCategories() {
  if (categoryCache && categoryCache.expiresAt > Date.now()) return categoryCache.promise;

  const request = fetchJson<CategoriesApiResponse>("/api/categories").then((response) => response.data);
  const pendingCache = { expiresAt: Number.POSITIVE_INFINITY, promise: request };
  categoryCache = pendingCache;
  try {
    const result = await request;
    if (categoryCache === pendingCache) {
      categoryCache = { expiresAt: Date.now() + categoryCacheDuration, promise: Promise.resolve(result) };
    }
    return result;
  } catch (error) {
    if (categoryCache === pendingCache) categoryCache = undefined;
    throw error;
  }
}

export async function getActiveAdvertisements(placement: string) {
  try {
    const response = await fetchJson<AdvertisementsApiResponse>(`/api/advertisements/active?placement=${encodeURIComponent(placement)}`);
    return response.data;
  } catch {
    return [];
  }
}
