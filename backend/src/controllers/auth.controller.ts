import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  createUser,
  findUserById,
  findUserByIdentifier,
  isDuplicateUserError,
  toPublicUser,
} from "../data/users";
import { env } from "../config/env";

export const signup = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password, confirmPassword } = req.body;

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
      email: normalizedEmail,
      passwordHash,
      role: "USER",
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
    const identifier =
      typeof req.body.identifier === "string" ? req.body.identifier : req.body.email;
    const { password } = req.body;

    if (typeof identifier !== "string" || !identifier.trim() || typeof password !== "string" || !password) {
      res.status(400).json({ error: "Email or username and password are required" });
      return;
    }

    const user = await findUserByIdentifier(identifier);
    if (!user) {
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
    };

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
  // Since JWTs are stateless, we can't easily invalidate them on the server without a blacklist.
  // For now, we just send a success response and rely on the client to remove the token.
  res.status(200).json({ message: "Logged out successfully" });
};

export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    // req.user is populated by the authMiddleware
    const userId = (req as any).user?.id;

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
