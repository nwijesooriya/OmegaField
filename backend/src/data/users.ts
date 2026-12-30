import bcrypt from "bcryptjs";
import { MongoServerError, ObjectId } from "mongodb";

import { env } from "../config/env";
import { mongoClient } from "../config/database";

export interface UserDocument {
  _id: ObjectId;
  username: string;
  usernameLower: string;
  email: string;
  passwordHash: string;
  role: "ADMIN" | "USER";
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
    email,
    passwordHash,
    role: "ADMIN",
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
  const document: UserDocument = {
    ...user,
    _id: new ObjectId(),
    usernameLower: user.username.toLowerCase(),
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
    email: user.email,
    role: user.role,
  };
}
