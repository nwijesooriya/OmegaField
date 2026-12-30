import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import {
  UserDocument,
  createUser,
  isDuplicateUserError,
  toAdminUser,
} from "../data/users";
import { usersCollection } from "../data/users";
import { isRecord } from "../utils/request";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function positiveInt(value: unknown, fallback: number, max: number): number {
  const parsed = Number.parseInt(String(value), 10);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function activeAdminCount(): Promise<number> {
  return usersCollection().countDocuments({ role: "ADMIN", accountStatus: { $ne: "disabled" } });
}

function targetIsActiveAdmin(user: UserDocument): boolean {
  return user.role === "ADMIN" && user.accountStatus !== "disabled";
}

export async function listAdminUsers(req: Request, res: Response): Promise<void> {
  const page = positiveInt(req.query.page, 1, 100_000);
  const limit = positiveInt(req.query.limit, 20, 100);
  const filter: Record<string, unknown> = {};
  if (typeof req.query.status === "string" && req.query.status !== "all") {
    if (!["active", "disabled"].includes(req.query.status)) {
      res.status(400).json({ error: "Invalid account status filter" });
      return;
    }
    filter.accountStatus = req.query.status === "active" ? { $ne: "disabled" } : "disabled";
  }
  if (typeof req.query.role === "string" && req.query.role !== "all") {
    if (!["ADMIN", "USER"].includes(req.query.role)) {
      res.status(400).json({ error: "Invalid role filter" });
      return;
    }
    filter.role = req.query.role;
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const search = escapeRegex(req.query.search.trim().slice(0, 100));
    filter.$or = [
      { fullName: { $regex: search, $options: "i" } },
      { username: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  const [users, total] = await Promise.all([
    usersCollection().find(filter, { projection: { passwordHash: 0 } })
      .sort({ createdAt: -1, usernameLower: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    usersCollection().countDocuments(filter),
  ]);
  res.status(200).json({ data: users.map(toAdminUser), total, page, limit });
}

export async function getAdminUser(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const user = await usersCollection().findOne({ _id: new ObjectId(id) }, { projection: { passwordHash: 0 } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json(toAdminUser(user));
}

export async function createAdminUser(req: Request, res: Response): Promise<void> {
  const body = isRecord(req.body) ? req.body : {};
  const fullName = body.fullName;
  const email = body.email;
  const role = body.role ?? "USER";
  if (
    typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 120 ||
    typeof email !== "string" || !emailPattern.test(email.trim()) || email.trim().length > 254 ||
    (role !== "USER" && role !== "ADMIN")
  ) {
    res.status(400).json({ error: "A valid full name, email and role are required" });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const temporaryPassword = randomBytes(18).toString("base64url");
  const localPart = normalizedEmail.split("@")[0].replace(/[^a-z0-9]/g, "").slice(0, 18) || "user";
  const username = `${localPart}-${randomBytes(3).toString("hex")}`;
  const now = new Date();
  try {
    const user = await createUser({
      username,
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(temporaryPassword, 12),
      role,
      accountStatus: "active",
      mustChangePassword: true,
      sessionVersion: 0,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: null,
    });
    res.status(201).json({ user: toAdminUser(user), temporaryPassword });
  } catch (error) {
    if (isDuplicateUserError(error)) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    throw error;
  }
}

export async function updateAdminUser(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const users = usersCollection();
  const objectId = new ObjectId(id);
  const current = await users.findOne({ _id: objectId });
  if (!current) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (!isRecord(req.body)) {
    res.status(400).json({ error: "User update must be a JSON object" });
    return;
  }
  const body = req.body;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (body.fullName !== undefined) {
    if (typeof body.fullName !== "string" || !body.fullName.trim() || body.fullName.trim().length > 120) {
      res.status(400).json({ error: "Full name must be between 1 and 120 characters" });
      return;
    }
    update.fullName = body.fullName.trim();
  }
  if (body.email !== undefined) {
    if (typeof body.email !== "string" || !emailPattern.test(body.email.trim()) || body.email.trim().length > 254) {
      res.status(400).json({ error: "A valid email address is required" });
      return;
    }
    update.email = body.email.trim().toLowerCase();
  }
  if (body.role !== undefined) {
    if (body.role !== "USER" && body.role !== "ADMIN") {
      res.status(400).json({ error: "Invalid account role" });
      return;
    }
    update.role = body.role;
  }
  if (body.accountStatus !== undefined) {
    if (body.accountStatus !== "active" && body.accountStatus !== "disabled") {
      res.status(400).json({ error: "Invalid account status" });
      return;
    }
    update.accountStatus = body.accountStatus;
  }
  if (Object.keys(update).length === 1) {
    res.status(400).json({ error: "No editable user fields were supplied" });
    return;
  }

  const nextRole = (update.role ?? current.role) as UserDocument["role"];
  const nextStatus = (update.accountStatus ?? current.accountStatus ?? "active") as "active" | "disabled";
  if (targetIsActiveAdmin(current) && (nextRole !== "ADMIN" || nextStatus === "disabled")) {
    if (req.user?.id === id) {
      res.status(409).json({ error: "You cannot demote or disable your own administrator account" });
      return;
    }
    if (await activeAdminCount() <= 1) {
      res.status(409).json({ error: "The last active administrator cannot be demoted or disabled" });
      return;
    }
  }
  try {
    const updated = await users.findOneAndUpdate(
      { _id: objectId },
      { $set: update },
      { returnDocument: "after", projection: { passwordHash: 0 } },
    );
    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.status(200).json(toAdminUser(updated));
  } catch (error) {
    if (isDuplicateUserError(error)) {
      res.status(409).json({ error: "Email already in use" });
      return;
    }
    throw error;
  }
}

export async function deleteAdminUser(req: Request, res: Response): Promise<void> {
  const id = typeof req.params.id === "string" ? req.params.id : "";
  if (!ObjectId.isValid(id)) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (req.user?.id === id) {
    res.status(409).json({ error: "You cannot delete your own administrator account" });
    return;
  }
  const user = await usersCollection().findOne({ _id: new ObjectId(id) });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (targetIsActiveAdmin(user) && await activeAdminCount() <= 1) {
    res.status(409).json({ error: "The last active administrator cannot be deleted" });
    return;
  }
  const result = await usersCollection().deleteOne({ _id: new ObjectId(id) });
  if (!result.deletedCount) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.status(200).json({ message: "User deleted successfully" });
}
