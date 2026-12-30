import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";
import { authorizeRoles } from "../middleware/role.middleware";
import { ObjectId } from "mongodb";
import { usersCollection, toPublicUser } from "../data/users";

export const userRouter = Router();

userRouter.get("/dashboard", authMiddleware, authorizeRoles("USER", "ADMIN"), (req, res) => {
  const user = (req as any).user;
  res.status(200).json({
    message: `Welcome back, ${user.username}!`,
    savedArticlesCount: 0,
    commentHistoryCount: 0
  });
});

userRouter.put("/profile", authMiddleware, async (req, res) => {
  const user = (req as any).user;
  if (!ObjectId.isValid(user.id)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const update: Record<string, unknown> = {};
  if (typeof req.body.username === "string" && req.body.username.trim()) update.username = req.body.username.trim();
  if (typeof req.body.email === "string" && req.body.email.trim()) update.email = req.body.email.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(update, "username")) update.usernameLower = String(update.username).toLowerCase();
  if (!Object.keys(update).length) {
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
    if ((error as { code?: number }).code === 11000) {
      res.status(409).json({ error: "Email or username already in use" });
      return;
    }
    throw error;
  }
});

userRouter.get("/", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const users = await usersCollection().find().sort({ usernameLower: 1 }).toArray();
  res.status(200).json({ data: users.map(toPublicUser), total: users.length });
});

userRouter.put("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const update: Record<string, unknown> = {};
  if (typeof req.body.username === "string" && req.body.username.trim()) update.username = req.body.username.trim();
  if (typeof req.body.email === "string" && req.body.email.trim()) update.email = req.body.email.trim().toLowerCase();
  if (req.body.role === "ADMIN" || req.body.role === "USER") update.role = req.body.role;
  if (Object.prototype.hasOwnProperty.call(update, "username")) update.usernameLower = String(update.username).toLowerCase();
  const result = await usersCollection().findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: update },
    { returnDocument: "after" },
  );
  if (!result) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json(toPublicUser(result));
});

userRouter.delete("/profile", authMiddleware, async (req, res) => {
  const user = (req as any).user;
  if (!ObjectId.isValid(user.id)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const result = await usersCollection().deleteOne({ _id: new ObjectId(user.id) });
  if (!result.deletedCount) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json({ message: "Account deleted successfully" });
});

userRouter.delete("/:id", authMiddleware, authorizeRoles("ADMIN"), async (req, res) => {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const result = await usersCollection().deleteOne({ _id: new ObjectId(id) });
  if (!result.deletedCount) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json({ message: "User deleted successfully" });
});
