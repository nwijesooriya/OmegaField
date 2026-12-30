import { AdvertisementsApiResponse, CategoriesApiResponse, NewsApiResponse } from "@/types/news";

const backendBaseUrl =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  process.env.NEXT_PUBLIC_BACKEND_API_URL ??
  "http://localhost:5000";

async function fetchJson<T>(path: string): Promise<T> {
  try {
    const response = await fetch(`${backendBaseUrl.replace(/\/$/, "")}${path}`, {
      cache: "no-store",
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
  const response = await fetchJson<CategoriesApiResponse>("/api/categories");
  return response.data;
}

export async function getActiveAdvertisements(placement: string) {
  try {
    const response = await fetchJson<AdvertisementsApiResponse>(`/api/advertisements/active?placement=${encodeURIComponent(placement)}`);
    return response.data;
  } catch {
    return [];
  }
}
