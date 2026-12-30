import { cache } from "react";
import { getNewsArticles } from "@/lib/api";
import { articleSlug } from "@/lib/categories";

export const getPublishedArticles = cache(async () => {
  try {
    const articles = await getNewsArticles();
    return [...articles].sort((a, b) => Date.parse(b.publishedDate) - Date.parse(a.publishedDate));
  } catch (error) {
    console.error("Unable to load published articles", error);
    return [];
  }
});

export async function getArticleBySlug(slug: string) {
  return (await getPublishedArticles()).find((article) => articleSlug(article) === slug);
}
