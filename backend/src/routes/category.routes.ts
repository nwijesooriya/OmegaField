import { Router } from "express";
import { ObjectId, WithId } from "mongodb";
import { getCategories } from "../controllers/news.controller";
import { CategoryDocument, categoriesCollection } from "../data/categories";
import { articlesCollection } from "../data/articles";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { isRecord } from "../utils/request";

export const categoryRouter = Router();

function duplicateCategoryError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

categoryRouter.get("/", getCategories);

categoryRouter.get("/admin", authMiddleware, authorizeRoles("ADMIN"), async (_req, res) => {
  const categories = await categoriesCollection().find().sort({ name: 1 }).toArray();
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
});

categoryRouter.get("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  const category = await categoriesCollection().findOne({ _id: new ObjectId(id) });
  if (!category) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  res.status(200).json({
    id: category._id.toHexString(),
    name: category.name,
    slug: category.slug,
    description: category.description,
    active: category.active,
  });
});

categoryRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const { name, slug, description } = body;
  if (
    typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
    typeof slug !== "string" || !slug.trim() || slug.trim().length > 100 ||
    (description !== undefined && (typeof description !== "string" || description.length > 300)) ||
    (body.active !== undefined && typeof body.active !== "boolean")
  ) {
    res.status(400).json({ error: "Category name, slug, description or status is invalid" });
    return;
  }
  const normalizedSlug = slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!normalizedSlug) {
    res.status(400).json({ error: "A valid category slug is required" });
    return;
  }
  const now = new Date();
  try {
    const result = await categoriesCollection().insertOne({
      name: name.trim(),
      slug: normalizedSlug,
      description: typeof description === "string" ? description.trim() : "",
      active: body.active !== false,
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json({ id: result.insertedId.toHexString(), name: name.trim(), slug: normalizedSlug, description: typeof description === "string" ? description.trim() : "" });
  } catch (error) {
    if (duplicateCategoryError(error)) {
      res.status(409).json({ error: "Category name or slug already exists" });
      return;
    }
    throw error;
  }
});

categoryRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  if (!isRecord(req.body)) {
    res.status(400).json({ error: "Category update must be a JSON object" });
    return;
  }
  const body = req.body;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 80) {
      res.status(400).json({ error: "Invalid category name" });
      return;
    }
    update.name = body.name.trim();
  }
  if (body.slug !== undefined) {
    if (typeof body.slug !== "string" || !body.slug.trim() || body.slug.trim().length > 100) {
      res.status(400).json({ error: "Invalid category slug" });
      return;
    }
    update.slug = body.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!update.slug) {
      res.status(400).json({ error: "Invalid category slug" });
      return;
    }
  }
  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 300) {
      res.status(400).json({ error: "Invalid category description" });
      return;
    }
    update.description = body.description.trim();
  }
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean") {
      res.status(400).json({ error: "Invalid category status" });
      return;
    }
    update.active = body.active;
  }
  const categoryId = new ObjectId(id);
  if (update.active === false && await articlesCollection().findOne({ categoryId, status: "published" })) {
    res.status(409).json({ error: "Category cannot be deactivated while published articles are linked to it" });
    return;
  }
  let result: WithId<CategoryDocument> | null;
  try {
    result = await categoriesCollection().findOneAndUpdate({ _id: categoryId }, { $set: update }, { returnDocument: "after" });
  } catch (error) {
    if (duplicateCategoryError(error)) {
      res.status(409).json({ error: "Category name or slug already exists" });
      return;
    }
    throw error;
  }
  if (!result) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  await articlesCollection().updateMany(
    { categoryId },
    { $set: { category: result.name, categorySlug: result.slug, updatedAt: new Date() } },
  );
  res.status(200).json({ id: result._id.toHexString(), name: result.name, slug: result.slug, description: result.description, active: result.active });
});

categoryRouter.delete("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  const categoryId = new ObjectId(id);
  const linkedArticle = await articlesCollection().findOne({ categoryId });
  if (linkedArticle) {
    res.status(409).json({ error: "Category cannot be deleted because articles are linked to it" });
    return;
  }
  const result = await categoriesCollection().findOneAndUpdate(
    { _id: categoryId },
    { $set: { active: false, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
  res.status(200).json({ message: "Category archived successfully" });
});