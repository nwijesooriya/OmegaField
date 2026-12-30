import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { usersCollection, toPublicUser } from "../data/users";
import { articlesCollection, toPublicArticle } from "../data/articles";
import { categoriesCollection } from "../data/categories";
import { advertisementsCollection, toPublicAdvertisement } from "../data/advertisements";
import { createNews, deleteNews, updateNews } from "../controllers/news.controller";
import { getAdminArticle, listAdminArticles } from "../controllers/admin-articles.controller";
import { imageUpload } from "../middleware/upload.middleware";

export const adminRouter = Router();

adminRouter.get("/articles", authMiddleware, authorizeRoles("ADMIN"), listAdminArticles);
adminRouter.get("/articles/:id", authMiddleware, authorizeRoles("ADMIN"), getAdminArticle);
adminRouter.post("/articles", authMiddleware, authorizeRoles("ADMIN"), createNews);
adminRouter.put("/articles/:id", authMiddleware, authorizeRoles("ADMIN"), updateNews);
adminRouter.delete("/articles/:id", authMiddleware, authorizeRoles("ADMIN"), deleteNews);
adminRouter.post("/uploads", authMiddleware, authorizeRoles("ADMIN"), imageUpload.single("image"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "Select a supported image file (JPEG, PNG, WebP or GIF, up to 5 MB)" });
    return;
  }
  res.status(201).json({ url: `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}` });
});

adminRouter.get("/dashboard", authMiddleware, authorizeRoles("ADMIN"), async (_req, res) => {
  const now = new Date();
  const [totalArticles, totalUsers, categories, activeAdvertisements, recentArticles, recentUsers, currentAdvertisements] = await Promise.all([
    articlesCollection().countDocuments(),
    usersCollection().countDocuments(),
    categoriesCollection().countDocuments({ active: true }),
    advertisementsCollection().countDocuments({
      active: true,
      deletedAt: null,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
      ],
    }),
    articlesCollection().find().sort({ updatedAt: -1 }).limit(5).toArray(),
    usersCollection().find({}, { projection: { passwordHash: 0 } }).sort({ createdAt: -1 }).limit(5).toArray(),
    advertisementsCollection().find({
      active: true,
      deletedAt: null,
      $and: [
        { $or: [{ startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: null }, { endDate: { $gte: now } }] },
      ],
    }).sort({ createdAt: -1 }).limit(5).toArray(),
  ]);
  res.status(200).json({
    totalArticles,
    totalUsers,
    categories,
    activeAdvertisements,
    recentArticles: recentArticles.map(toPublicArticle),
    recentUsers: recentUsers.map((user) => ({
      ...toPublicUser(user),
      createdAt: user.createdAt ?? null,
    })),
    activeAdvertisementList: currentAdvertisements.map(toPublicAdvertisement),
  });
});
