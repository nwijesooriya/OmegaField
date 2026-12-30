import { Router } from "express";
import { ObjectId } from "mongodb";
import { usersCollection, toPublicUser } from "../data/users";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import {
  createAdminUser,
  deleteAdminUser,
  getAdminUser,
  listAdminUsers,
  updateAdminUser,
} from "../controllers/admin-users.controller";
import { isRecord } from "../utils/request";

export const userRouter = Router();

userRouter.get("/dashboard", authMiddleware, authorizeRoles("USER", "ADMIN"), (req, res) => {
  const user = req.user;
  res.status(200).json({
    message: `Welcome back, ${user?.username ?? "member"}!`,
    savedArticlesCount: 0,
    commentHistoryCount: 0,
  });
});

userRouter.put("/profile", authMiddleware, async (req, res) => {
  const user = req.user;
  if (!user || !ObjectId.isValid(user.id)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!isRecord(req.body)) {
    res.status(400).json({ error: "Profile update must be a JSON object" });
    return;
  }
  const body = req.body;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (body.username !== undefined) {
    if (typeof body.username !== "string" || !body.username.trim() || body.username.trim().length > 32) {
      res.status(400).json({ error: "Username must be between 1 and 32 characters" });
      return;
    }
    update.username = body.username.trim();
    update.usernameLower = String(update.username).toLowerCase();
  }
  if (body.email !== undefined) {
    if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) || body.email.trim().length > 254) {
      res.status(400).json({ error: "A valid email address is required" });
      return;
    }
    update.email = body.email.trim().toLowerCase();
  }
  if (Object.keys(update).length === 1) {
    res.status(400).json({ error: "No permitted profile fields supplied" });
    return;
  }
  try {
    const result = await usersCollection().findOneAndUpdate(
      { _id: new ObjectId(user.id) },
      { $set: update },
      { returnDocument: "after" },
    );
    if (!result) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.status(200).json(toPublicUser(result));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      res.status(409).json({ error: "Email or username already in use" });
      return;
    }
    throw error;
  }
});

userRouter.get("/", authMiddleware, authorizeRoles("ADMIN"), listAdminUsers);
userRouter.post("/", authMiddleware, authorizeRoles("ADMIN"), createAdminUser);
userRouter.get("/:id", authMiddleware, authorizeRoles("ADMIN"), getAdminUser);
userRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), updateAdminUser);
userRouter.delete("/profile", authMiddleware, async (req, res) => {
  const user = req.user;
  if (!user || !ObjectId.isValid(user.id)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const collection = usersCollection();
  const current = await collection.findOne({ _id: new ObjectId(user.id) });
  if (!current) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (current.role === "ADMIN" && current.accountStatus !== "disabled" &&
      await collection.countDocuments({ role: "ADMIN", accountStatus: { $ne: "disabled" } }) <= 1) {
    res.status(409).json({ error: "The last active administrator cannot be deleted" });
    return;
  }
  const result = await collection.deleteOne({ _id: new ObjectId(user.id) });
  if (!result.deletedCount) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json({ message: "Account deleted successfully" });
});
userRouter.delete("/:id", authMiddleware, authorizeRoles("ADMIN"), deleteAdminUser);
