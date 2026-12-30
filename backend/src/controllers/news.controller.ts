import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { articlesCollection, toPublicArticle } from "../data/articles";
import { categoriesCollection } from "../data/categories";

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function positiveInt(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export async function getNews(req: Request, res: Response): Promise<void> {
  const page = positiveInt(req.query.page, 1);
  const limit = Math.min(positiveInt(req.query.limit, 20), 100);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = { status: "published" };
  if (typeof req.query.category === "string") {
    const category = await categoriesCollection().findOne({ $or: [{ slug: req.query.category }, { name: req.query.category }] });
    if (category) filter.categoryId = category._id;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = req.query.search.trim();
    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { shortDescription: { $regex: search, $options: "i" } },
    ];
  }
  const [articles, total] = await Promise.all([
    articlesCollection().find(filter).sort({ publishedDate: -1 }).skip(skip).limit(limit).toArray(),
    articlesCollection().countDocuments(filter),
  ]);
  res.status(200).json({ data: articles.map(toPublicArticle), total, page, limit });
}

export async function getNewsById(req: Request, res: Response): Promise<void> {
  const articles = articlesCollection();
  const id = typeof req.params.id === "string" ? req.params.id : "";
  const article = ObjectId.isValid(id)
    ? await articles.findOne({ _id: new ObjectId(id), status: "published" })
    : await articles.findOne({ slug: id, status: "published" });
  if (!article) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(200).json(toPublicArticle(article));
}

export async function createNews(req: Request, res: Response): Promise<void> {
  const { title, shortDescription, content, image, author, categoryId, category, status, featured, publishedDate } = req.body;
  if (!title || !shortDescription || !content || !image || !author || (!categoryId && !category)) {
    res.status(400).json({ error: "Title, summary, content, image, author and category are required" });
    return;
  }
  let categoryDocument = null;
  if (categoryId && ObjectId.isValid(categoryId)) {
    categoryDocument = await categoriesCollection().findOne({ _id: new ObjectId(categoryId), active: true });
  } else if (typeof category === "string") {
    categoryDocument = await categoriesCollection().findOne({ $or: [{ name: category }, { slug: category }] });
  }
  if (!categoryDocument) {
    res.status(400).json({ error: "Valid category is required" });
    return;
  }
  const now = new Date();
  const articleStatus = status === "draft" || status === "archived" ? status : "published";
  const slug = slugify(String(req.body.slug || title));
  try {
    const result = await articlesCollection().insertOne({
      title: String(title).trim(),
      slug,
      shortDescription: String(shortDescription).trim(),
      content: String(content).trim(),
      image: String(image).trim(),
      author: String(author).trim(),
      categoryId: categoryDocument._id,
      category: categoryDocument.name,
      status: articleStatus,
      featured: Boolean(featured),
      publishedDate: articleStatus === "published" ? (publishedDate ? new Date(publishedDate).toISOString() : now.toISOString()) : null,
      createdAt: now,
      updatedAt: now,
    });
    const article = await articlesCollection().findOne({ _id: result.insertedId });
    res.status(201).json(article ? toPublicArticle(article) : { id: result.insertedId.toHexString() });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      res.status(409).json({ error: "An article with this slug already exists" });
      return;
    }
    throw error;
  }
}

export async function updateNews(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  const allowed = ["title", "shortDescription", "content", "image", "author", "status", "featured", "publishedDate", "slug", "categoryId"];
  const update: Record<string, unknown> = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) update[key] = req.body[key];
  }
  if (update.slug) update.slug = slugify(String(update.slug));
  if (update.title) update.title = String(update.title).trim();
  if (update.status && !["draft", "published", "archived"].includes(String(update.status))) {
    res.status(400).json({ error: "Invalid publication status" });
    return;
  }
  if (update.categoryId) {
    if (!ObjectId.isValid(String(update.categoryId))) {
      res.status(400).json({ error: "Invalid category" });
      return;
    }
    const category = await categoriesCollection().findOne({ _id: new ObjectId(String(update.categoryId)), active: true });
    if (!category) {
      res.status(400).json({ error: "Category not found" });
      return;
    }
    update.categoryId = category._id;
    update.category = category.name;
  }
  if (update.status === "published" && update.publishedDate === undefined) update.publishedDate = new Date().toISOString();
  if (update.status !== "published") update.publishedDate = null;
  update.updatedAt = new Date();
  const result = await articlesCollection().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: update },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(200).json(toPublicArticle(result));
}

export async function deleteNews(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  const result = await articlesCollection().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status: "archived", updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(200).json({ message: "Article archived successfully", article: toPublicArticle(result) });
}

export async function getCategories(req: Request, res: Response): Promise<void> {
  const categories = await categoriesCollection().find({ active: true }).sort({ name: 1 }).toArray();
  res.status(200).json({ data: categories.map((category) => ({ id: category._id.toHexString(), name: category.name, slug: category.slug, description: category.description })), total: categories.length });
}