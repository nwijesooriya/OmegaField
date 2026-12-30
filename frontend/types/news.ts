export interface NewsArticle {
  id: string;
  slug?: string;
  title: string;
  shortDescription: string;
  content: string;
  image: string;
  imageAspectRatio?: ImageAspectRatio;
  imageFit?: ImageFit;
  imageCaption?: string;
  imageAltText?: string;
  author: string;
  categoryId?: string;
  category: string;
  categorySlug?: string;
  publishedDate: string;
  featured: boolean;
  status?: "draft" | "published" | "archived";
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id?: string;
  name: string;
  slug: string;
  description: string;
  active?: boolean;
}

export type AdPlacement = "homepage-sidebar" | "homepage-banner" | "category-sidebar" | "article-banner";
export type ImageAspectRatio = "auto" | "16:9" | "4:3" | "3:2" | "16:10" | "6:5" | "1:1" | "3:4" | "4:1";
export type ImageFit = "cover" | "contain";

export interface Advertisement {
  id: string;
  title: string;
  advertiser?: string;
  image?: string;
  imageAspectRatio?: ImageAspectRatio;
  imageFit?: ImageFit;
  imageAltText?: string;
  targetUrl?: string;
  placement: AdPlacement;
  startDate?: string;
  endDate?: string;
  active: boolean;
  priority?: number;
  createdAt?: string;
  updatedAt?: string;
  campaignStatus?: "paused" | "upcoming" | "expired" | "running";
}

export interface NewsApiResponse {
  data: NewsArticle[];
  total: number;
}

export interface CategoriesApiResponse {
  data: Category[];
  total: number;
}

export interface AdvertisementsApiResponse {
  data: Advertisement[];
  total: number;
}
