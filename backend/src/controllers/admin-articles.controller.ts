import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { articlesCollection, toPublicArticle } from "../data/articles";
import { categoriesCollection } from "../data/categories";

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseCategoryIdFilter(value: unknown): ObjectId | null | undefined {
  if (typeof value !== "string" || !value || value === "all") return undefined;
  return ObjectId.isValid(value) ? new ObjectId(value) : null;
}

export async function listAdminArticles(req: Request, res: Response): Promise<void> {
  const page = positiveInt(req.query.page, 1, 100_000);
  const limit = positiveInt(req.query.limit, 20, 100);
  const filter: Record<string, unknown> = {};

  if (typeof req.query.status === "string" && req.query.status !== "all") {
    if (!["draft", "published", "archived"].includes(req.query.status)) {
      res.status(400).json({ error: "Invalid article status filter" });
      return;
    }
    filter.status = req.query.status;
  }
  const categoryId = parseCategoryIdFilter(req.query.categoryId);
  if (categoryId === null) {
    res.status(400).json({ error: "Invalid category filter" });
    return;
  }
  if (categoryId) {
    filter.categoryId = categoryId;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = escapeRegex(req.query.search.trim().slice(0, 100));
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { shortDescription: { $regex: search, $options: "i" } },
      { tags: { $regex: search, $options: "i" } },
    ];
  }

  const [articles, total] = await Promise.all([
    articlesCollection().find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).toArray(),
    articlesCollection().countDocuments(filter),
  ]);
  res.status(200).json({ data: articles.map(toPublicArticle), total, page, limit });
}

export async function getAdminArticle(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  const article = await articlesCollection().findOne({ _id: new ObjectId(id) });
  if (!article) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(200).json(toPublicArticle(article));
}
