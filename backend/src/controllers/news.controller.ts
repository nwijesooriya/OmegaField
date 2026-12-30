import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { articlesCollection, sanitizeArticleContent, toPublicArticle } from "../data/articles";
import { categoriesCollection } from "../data/categories";
import { isRecord } from "../utils/request";
import { isImageAspectRatio, isImageFit } from "../utils/image-display";

const ARTICLE_CONTENT_LIMIT = 500_000;

function slugify(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function positiveInt(value: unknown, fallback: number): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validImageUrl(value: string): boolean {
  if (value.length > 2048) return false;
  if (value.startsWith("/uploads/") && !value.includes("..")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function parseTags(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20 || value.some((tag) => typeof tag !== "string")) return null;
  const tags = value.map((tag: string) => tag.trim()).filter(Boolean);
  return tags.every((tag) => tag.length <= 40) ? [...new Set(tags)] : null;
}

function validText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function hasMeaningfulContent(content: string): boolean {
  return content.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim().length > 0;
}

function duplicateSlug(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function getNews(req: Request, res: Response): Promise<void> {
  const page = Math.min(positiveInt(req.query.page, 1), 100_000);
  const limit = Math.min(positiveInt(req.query.limit, 20), 100);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = { status: "published" };

  if (typeof req.query.category === "string") {
    const category = await categoriesCollection().findOne({
      $or: [{ slug: req.query.category }, { name: req.query.category }],
    });
    if (!category || !category.active) {
      res.status(200).json({ data: [], total: 0, page, limit });
      return;
    }
    filter.categoryId = category._id;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = escapeRegex(req.query.search.trim().slice(0, 100));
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
  const body = isRecord(req.body) ? req.body : {};
  const title = body.title;
  const shortDescription = body.shortDescription;
  const content = body.content;
  const image = body.image;
  const imageAspectRatio = body.imageAspectRatio ?? "auto";
  const imageFit = body.imageFit ?? "cover";
  const categoryId = body.categoryId;
  const categoryName = body.category;
  const status = body.status ?? "published";
  const featured = body.featured ?? false;
  const tags = parseTags(body.tags);

  if (
    !validText(title, 180) ||
    !validText(shortDescription, 500) ||
    !validText(content, ARTICLE_CONTENT_LIMIT) ||
    typeof image !== "string" ||
    !validImageUrl(image.trim()) ||
    !isImageAspectRatio(imageAspectRatio) ||
    !isImageFit(imageFit) ||
    !["draft", "published", "archived"].includes(String(status)) ||
    typeof featured !== "boolean" ||
    !tags ||
    (body.imageCaption !== undefined && (typeof body.imageCaption !== "string" || body.imageCaption.length > 300)) ||
    (body.imageAltText !== undefined && (typeof body.imageAltText !== "string" || body.imageAltText.length > 300)) ||
    (body.seoTitle !== undefined && (typeof body.seoTitle !== "string" || body.seoTitle.length > 180)) ||
    (body.seoDescription !== undefined && (typeof body.seoDescription !== "string" || body.seoDescription.length > 320))
  ) {
    res.status(400).json({ error: "Article fields are invalid or exceed their allowed length" });
    return;
  }

  let category = null;
  if (typeof categoryId === "string" && ObjectId.isValid(categoryId)) {
    category = await categoriesCollection().findOne({ _id: new ObjectId(categoryId), active: true });
  } else if (typeof categoryName === "string") {
    category = await categoriesCollection().findOne({
      $or: [{ name: categoryName.trim() }, { slug: categoryName.trim() }],
      active: true,
    });
  }
  if (!category) {
    res.status(400).json({ error: "A valid active category is required" });
    return;
  }
  const author = req.user?.username;
  if (!author) {
    res.status(401).json({ error: "Authentication is required" });
    return;
  }

  const slug = slugify(typeof body.slug === "string" && body.slug.trim() ? body.slug : title);
  if (!slug || slug.length > 180) {
    res.status(400).json({ error: "A valid article slug is required" });
    return;
  }
  const sanitizedContent = sanitizeArticleContent(content);
  if (!hasMeaningfulContent(sanitizedContent)) {
    res.status(400).json({ error: "Article content must include readable text" });
    return;
  }
  const now = new Date();
  try {
    const result = await articlesCollection().insertOne({
      title: title.trim(),
      slug,
      shortDescription: shortDescription.trim(),
      content: sanitizedContent,
      image: image.trim(),
      imageAspectRatio,
      imageFit,
      imageCaption: typeof body.imageCaption === "string" ? body.imageCaption.trim() : "",
      imageAltText: typeof body.imageAltText === "string" ? body.imageAltText.trim() : title.trim(),
      author,
      categoryId: category._id,
      category: category.name,
      categorySlug: category.slug,
      tags,
      status: status as "draft" | "published" | "archived",
      featured,
      publishedDate: status === "published" ? now.toISOString() : null,
      seoTitle: typeof body.seoTitle === "string" ? body.seoTitle.trim() : "",
      seoDescription: typeof body.seoDescription === "string" ? body.seoDescription.trim() : "",
      createdAt: now,
      updatedAt: now,
    });
    const article = await articlesCollection().findOne({ _id: result.insertedId });
    res.status(201).json(article ? toPublicArticle(article) : { id: result.insertedId.toHexString() });
  } catch (error) {
    if (duplicateSlug(error)) {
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

  if (!isRecord(req.body)) {
    res.status(400).json({ error: "Article update must be a JSON object" });
    return;
  }
  const body = req.body;
  const update: Record<string, unknown> = {};
  const stringLimits: Record<string, number> = {
    title: 180,
    shortDescription: 500,
    content: ARTICLE_CONTENT_LIMIT,
    imageCaption: 300,
    imageAltText: 300,
    seoTitle: 180,
    seoDescription: 320,
  };

  for (const [field, maxLength] of Object.entries(stringLimits)) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== "string" || body[field].length > maxLength) {
      res.status(400).json({ error: `Invalid ${field}` });
      return;
    }
    if (["title", "shortDescription", "content"].includes(field) && !String(body[field]).trim()) {
      res.status(400).json({ error: `${field} is required` });
      return;
    }
    update[field] = field === "content"
      ? sanitizeArticleContent(String(body[field]))
      : String(body[field]).trim();
    if (field === "content" && !hasMeaningfulContent(String(update[field]))) {
      res.status(400).json({ error: "Article content must include readable text" });
      return;
    }
  }

  if (body.image !== undefined) {
    if (typeof body.image !== "string" || !validImageUrl(body.image.trim())) {
      res.status(400).json({ error: "A valid image URL is required" });
      return;
    }
    update.image = body.image.trim();
  }
  if (body.imageAspectRatio !== undefined) {
    if (!isImageAspectRatio(body.imageAspectRatio)) {
      res.status(400).json({ error: "Invalid image aspect ratio" });
      return;
    }
    update.imageAspectRatio = body.imageAspectRatio;
  }
  if (body.imageFit !== undefined) {
    if (!isImageFit(body.imageFit)) {
      res.status(400).json({ error: "Invalid image fit" });
      return;
    }
    update.imageFit = body.imageFit;
  }
  if (body.slug !== undefined || body.title !== undefined) {
    const slugSource = body.slug ?? body.title;
    if (typeof slugSource !== "string") {
      res.status(400).json({ error: "Invalid article slug" });
      return;
    }
    const slug = slugify(slugSource);
    if (!slug || slug.length > 180) {
      res.status(400).json({ error: "A valid article slug is required" });
      return;
    }
    update.slug = slug;
  }
  if (body.status !== undefined) {
    if (!["draft", "published", "archived"].includes(String(body.status))) {
      res.status(400).json({ error: "Invalid publication status" });
      return;
    }
    update.status = body.status;
  }
  if (body.featured !== undefined) {
    if (typeof body.featured !== "boolean") {
      res.status(400).json({ error: "Invalid featured value" });
      return;
    }
    update.featured = body.featured;
  }
  if (body.tags !== undefined) {
    const tags = parseTags(body.tags);
    if (!tags) {
      res.status(400).json({ error: "Tags must be a list of up to 20 short text values" });
      return;
    }
    update.tags = tags;
  }
  if (body.categoryId !== undefined) {
    if (typeof body.categoryId !== "string" || !ObjectId.isValid(body.categoryId)) {
      res.status(400).json({ error: "Invalid category" });
      return;
    }
    const category = await categoriesCollection().findOne({
      _id: new ObjectId(body.categoryId),
      active: true,
    });
    if (!category) {
      res.status(400).json({ error: "Category not found or inactive" });
      return;
    }
    update.categoryId = category._id;
    update.category = category.name;
    update.categorySlug = category.slug;
  }

  const current = await articlesCollection().findOne({ _id: new ObjectId(id) });
  if (!current) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  const nextStatus = (update.status ?? current.status) as string;
  if (nextStatus === "published") {
    update.publishedDate = current.status === "published" && current.publishedDate
      ? current.publishedDate
      : new Date().toISOString();
  } else {
    update.publishedDate = null;
  }
  update.updatedAt = new Date();

  try {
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
  } catch (error) {
    if (duplicateSlug(error)) {
      res.status(409).json({ error: "An article with this slug already exists" });
      return;
    }
    throw error;
  }
}

export async function deleteNews(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  const result = await articlesCollection().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status: "archived", publishedDate: null, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Article not found" });
    return;
  }
  res.status(200).json({ message: "Article archived successfully", article: toPublicArticle(result) });
}

export async function getCategories(_req: Request, res: Response): Promise<void> {
  const categories = await categoriesCollection().find({ active: true }).sort({ name: 1 }).toArray();
  res.status(200).json({
    data: categories.map((category) => ({
      id: category._id.toHexString(),
      name: category.name,
      slug: category.slug,
      description: category.description,
      active: category.active,
    })),
    total: categories.length,
  });
}
