import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { usersCollection } from "../data/users";
import { articlesCollection } from "../data/articles";
import { categoriesCollection } from "../data/categories";

export const adminRouter = Router();

adminRouter.get("/dashboard", authMiddleware, authorizeRoles("ADMIN"), async (_req, res) => {
  const [totalArticles, totalUsers, categories] = await Promise.all([
    articlesCollection().countDocuments({ status: { $ne: "archived" } }),
    usersCollection().countDocuments(),
    categoriesCollection().countDocuments({ active: true }),
  ]);
  res.status(200).json({
    totalArticles,
    totalUsers,
    pendingComments: 0,
    categories,
  });
});
