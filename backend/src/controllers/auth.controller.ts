import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import {
  createUser,
  findUserById,
  findUserByIdentifier,
  isDuplicateUserError,
  usersCollection,
  toPublicUser,
} from "../data/users";
import { env } from "../config/env";
import { isRecord } from "../utils/request";

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = isRecord(req.body) ? req.body : {};
    const { username, email, password, confirmPassword } = body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof confirmPassword !== "string" ||
      !username.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }

    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (password !== confirmPassword) {
      res.status(400).json({ error: "Passwords do not match" });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      res.status(400).json({ error: "Invalid email format" });
      return;
    }

    const existingUser =
      (await findUserByIdentifier(normalizedEmail)) ??
      (await findUserByIdentifier(normalizedUsername));
    if (existingUser) {
      res.status(409).json({ error: "Email or username already in use" });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await createUser({
      username: normalizedUsername,
      fullName: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      role: "USER",
      accountStatus: "active",
      mustChangePassword: false,
    });

    res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    if (isDuplicateUserError(error)) {
      res.status(409).json({ error: "Email or username already in use" });
      return;
    }

    console.error("Signup error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = isRecord(req.body) ? req.body : {};
    const identifier =
      typeof body.identifier === "string" ? body.identifier : body.email;
    const { password } = body;

    if (typeof identifier !== "string" || !identifier.trim() || typeof password !== "string" || !password) {
      res.status(400).json({ error: "Email or username and password are required" });
      return;
    }

    const user = await findUserByIdentifier(identifier);
    if (!user || user.accountStatus === "disabled") {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const payload = {
      id: user._id.toHexString(),
      username: user.username,
      email: user.email,
      role: user.role,
      mustChangePassword: Boolean(user.mustChangePassword),
      sessionVersion: user.sessionVersion ?? 0,
    };

    await usersCollection().updateOne(
      { _id: user._id },
      { $set: { lastLoginAt: new Date(), updatedAt: new Date() } },
    );
    const token = jwt.sign(payload, env.jwtSecret, { expiresIn: "1d" });

    res.status(200).json({
      token,
      user: toPublicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user?.id;
  if (userId && ObjectId.isValid(userId)) {
    await usersCollection().updateOne(
      { _id: new ObjectId(userId) },
      { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date() } },
    );
  }
  res.status(200).json({ message: "Logged out successfully" });
};

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    // req.user is populated by the authMiddleware
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = await findUserById(userId);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.status(200).json(toPublicUser(user));
  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const changePassword = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user?.id;
  const body = isRecord(req.body) ? req.body : {};
  const { currentPassword, newPassword, confirmPassword } = body;
  if (
    !userId ||
    typeof currentPassword !== "string" ||
    typeof newPassword !== "string" ||
    typeof confirmPassword !== "string" ||
    !currentPassword ||
    !newPassword ||
    !confirmPassword
  ) {
    res.status(400).json({ error: "Current password, new password and confirmation are required" });
    return;
  }
  if (newPassword.length < 10) {
    res.status(400).json({ error: "New password must be at least 10 characters" });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: "New passwords do not match" });
    return;
  }
  try {
    const user = await findUserById(userId);
    if (!user || user.accountStatus === "disabled" || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      res.status(401).json({ error: "Current password is incorrect" });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ error: "Choose a new password different from the temporary password" });
      return;
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updatedUser = await usersCollection().findOneAndUpdate(
      { _id: user._id },
      {
        $set: { passwordHash, mustChangePassword: false, updatedAt: new Date() },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    );
    if (!updatedUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const token = jwt.sign({
      id: updatedUser._id.toHexString(),
      username: updatedUser.username,
      email: updatedUser.email,
      role: updatedUser.role,
      mustChangePassword: false,
      sessionVersion: updatedUser.sessionVersion ?? 0,
    }, env.jwtSecret, { expiresIn: "1d" });
    res.status(200).json({
      message: "Password changed successfully",
      token,
      user: toPublicUser(updatedUser),
    });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
