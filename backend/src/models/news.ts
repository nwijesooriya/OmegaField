export interface NewsArticle {
  _id?: string;
  id?: string;
  title: string;
  shortDescription: string;
  content: string;
  image: string;
  author: string;
  category: string;
  slug?: string;
  status?: "draft" | "published" | "archived";
  featured: boolean;
  publishedDate: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T> {
  data: T;
  total: number;
}