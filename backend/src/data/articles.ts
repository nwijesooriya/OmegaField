import { ObjectId, WithId } from "mongodb";
import { mongoClient } from "../config/database";

export type ArticleStatus = "draft" | "published" | "archived";

export interface ArticleDocument {
  title: string;
  slug: string;
  shortDescription: string;
  content: string;
  image: string;
  author: string;
  categoryId: ObjectId;
  category: string;
  status: ArticleStatus;
  featured: boolean;
  publishedDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function articlesCollection() {
  return mongoClient.db().collection<ArticleDocument>("articles");
}

export async function initializeArticles(): Promise<void> {
  const collection = articlesCollection();
  await collection.createIndex({ slug: 1 }, { unique: true });
  await collection.createIndex({ status: 1, publishedDate: -1 });
  await collection.createIndex({ categoryId: 1, status: 1 });
}

export function toPublicArticle(article: WithId<ArticleDocument>) {
  return {
    id: article._id.toHexString(),
    slug: article.slug,
    title: article.title,
    shortDescription: article.shortDescription,
    content: article.content,
    image: article.image,
    author: article.author,
    category: article.category,
    status: article.status,
    featured: article.featured,
    publishedDate: article.publishedDate,
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}
