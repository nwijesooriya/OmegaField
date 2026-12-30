import { ObjectId, WithId } from "mongodb";
import sanitizeHtml from "sanitize-html";
import { mongoClient } from "../config/database";
import type { ImageAspectRatio, ImageFit } from "../utils/image-display";

export type ArticleStatus = "draft" | "published" | "archived";

export interface ArticleDocument {
  title: string;
  slug: string;
  shortDescription: string;
  content: string;
  image: string;
  imageAspectRatio?: ImageAspectRatio;
  imageFit?: ImageFit;
  imageCaption?: string;
  imageAltText?: string;
  author: string;
  categoryId: ObjectId;
  category: string;
  categorySlug?: string;
  tags?: string[];
  status: ArticleStatus;
  featured: boolean;
  publishedDate: string | null;
  seoTitle?: string;
  seoDescription?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function sanitizeArticleContent(content: string): string {
  return sanitizeHtml(content, {
    allowedTags: [
      "p", "br", "hr", "strong", "b", "em", "i", "u", "s", "del",
      "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "a",
      "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel"],
      p: ["style"],
      h2: ["style"],
      h3: ["style"],
      h4: ["style"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedStyles: {
      "*": {
        "text-align": [/^(left|center|right|justify)$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }, true),
    },
  });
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
    content: sanitizeArticleContent(article.content),
    image: article.image,
    imageAspectRatio: article.imageAspectRatio ?? "auto",
    imageFit: article.imageFit ?? "cover",
    imageCaption: article.imageCaption ?? "",
    imageAltText: article.imageAltText ?? article.title,
    author: article.author,
    categoryId: article.categoryId?.toHexString() ?? "",
    category: article.category,
    categorySlug: article.categorySlug ?? article.category.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    tags: article.tags ?? [],
    status: article.status,
    featured: article.featured,
    publishedDate: article.publishedDate,
    seoTitle: article.seoTitle ?? "",
    seoDescription: article.seoDescription ?? "",
    createdAt: article.createdAt,
    updatedAt: article.updatedAt,
  };
}
