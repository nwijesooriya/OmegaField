import { Router } from "express";
import { signup, login, logout, getProfile, changePassword } from "../controllers/auth.controller";
import { authMiddleware } from "../middleware/auth.middleware";

const router = Router();

router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", authMiddleware, logout);
router.get("/profile", authMiddleware, getProfile);
router.post("/change-password", authMiddleware, changePassword);

export default router;
