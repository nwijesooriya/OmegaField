import dotenv from "dotenv";

dotenv.config();

const mongoUri = process.env.MONGODB_URI?.trim();

if (!mongoUri) {
  throw new Error("Missing required environment variable: MONGODB_URI");
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET || "default_super_secret_jwt_key_123",
  mongoUri,
};