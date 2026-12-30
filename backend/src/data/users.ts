import bcrypt from "bcryptjs";
import { MongoServerError, ObjectId } from "mongodb";

import { env } from "../config/env";
import { mongoClient } from "../config/database";

export interface UserDocument {
  _id: ObjectId;
  username: string;
  usernameLower: string;
  fullName?: string;
  email: string;
  passwordHash: string;
  role: "ADMIN" | "USER";
  accountStatus?: "active" | "disabled";
  mustChangePassword?: boolean;
  sessionVersion?: number;
  createdAt?: Date;
  updatedAt?: Date;
  lastLoginAt?: Date | null;
}

export function usersCollection() {
  return mongoClient.db().collection<UserDocument>("users");
}

export async function initializeUsers(): Promise<void> {
  const collection = usersCollection();
  await collection.createIndex({ email: 1 }, { unique: true });
  await collection.createIndex({ usernameLower: 1 }, { unique: true });

  if (!env.adminEmail || !env.adminPassword) {
    console.info("Admin bootstrap skipped; configure ADMIN_EMAIL and ADMIN_PASSWORD to create an admin.");
    return;
  }

  const email = env.adminEmail.toLowerCase();
  const existingAdmin = await collection.findOne({
    $or: [{ email }, { usernameLower: "admin" }],
  });

  if (existingAdmin) {
    return;
  }

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  await collection.insertOne({
    _id: new ObjectId(),
    username: "admin",
    usernameLower: "admin",
    fullName: "Administrator",
    email,
    passwordHash,
    role: "ADMIN",
    accountStatus: "active",
    mustChangePassword: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  console.log("Admin account initialized.");
}

export function findUserByIdentifier(identifier: string): Promise<UserDocument | null> {
  const normalized = identifier.trim().toLowerCase();

  return usersCollection().findOne({
    $or: [{ email: normalized }, { usernameLower: normalized }],
  });
}

export async function findUserById(id: string): Promise<UserDocument | null> {
  if (!ObjectId.isValid(id)) {
    return null;
  }

  return usersCollection().findOne({ _id: new ObjectId(id) });
}

export async function createUser(
  user: Omit<UserDocument, "_id" | "usernameLower">,
): Promise<UserDocument> {
  const now = new Date();
  const document: UserDocument = {
    ...user,
    _id: new ObjectId(),
    usernameLower: user.username.toLowerCase(),
    createdAt: user.createdAt ?? now,
    updatedAt: user.updatedAt ?? now,
  };

  await usersCollection().insertOne(document);
  return document;
}

export function isDuplicateUserError(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}

export function toPublicUser(user: UserDocument) {
  return {
    id: user._id.toHexString(),
    username: user.username,
    fullName: user.fullName ?? user.username,
    email: user.email,
    role: user.role,
    mustChangePassword: Boolean(user.mustChangePassword),
  };
}

export function toAdminUser(user: UserDocument) {
  return {
    ...toPublicUser(user),
    accountStatus: user.accountStatus ?? "active",
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}
