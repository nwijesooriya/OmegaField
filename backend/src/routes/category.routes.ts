import { Router } from "express";
import { ObjectId } from "mongodb";
import { getCategories } from "../controllers/news.controller";
import { categoriesCollection } from "../data/categories";
import { articlesCollection } from "../data/articles";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";

export const categoryRouter = Router();

categoryRouter.get("/", getCategories);

categoryRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const { name, slug, description } = req.body;
  if (!name || !slug) {
    res.status(400).json({ error: "Name and slug are required" });
    return;
  }
  const now = new Date();
  try {
    const result = await categoriesCollection().insertOne({
      name: String(name).trim(),
      slug: String(slug).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      description: typeof description === "string" ? description.trim() : "",
      active: req.body.active !== false,
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json({ id: result.insertedId.toHexString(), name, slug, description });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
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
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (typeof req.body.name === "string") update.name = req.body.name.trim();
  if (typeof req.body.slug === "string") update.slug = req.body.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (typeof req.body.description === "string") update.description = req.body.description.trim();
  if (typeof req.body.active === "boolean") update.active = req.body.active;
  const result = await categoriesCollection().findOneAndUpdate({ _id: new ObjectId(id) }, { $set: update }, { returnDocument: "after" });
  if (!result) {
    res.status(404).json({ error: "Category not found" });
    return;
  }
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