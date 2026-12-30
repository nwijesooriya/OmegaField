import { Router } from "express";

import { createNews, deleteNews, getNews, getNewsById, updateNews } from "../controllers/news.controller";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";

export const newsRouter = Router();

// Public routes
newsRouter.get("/", getNews);
newsRouter.get("/:id", getNewsById);

// Protected ADMIN routes
newsRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), createNews);
newsRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), updateNews);
newsRouter.delete("/:id", authMiddleware, authorizeRoles("ADMIN"), deleteNews);