import dotenv from "dotenv";

dotenv.config();

const mongoUri = process.env.MONGODB_URI?.trim();
const nodeEnv = (process.env.NODE_ENV ?? "development").toLowerCase();
const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const configuredAdminPassword = process.env.ADMIN_PASSWORD;
const hasConfiguredAdminPassword = Boolean(configuredAdminPassword?.trim());
const configuredJwtSecret = process.env.JWT_SECRET?.trim();

if (!mongoUri) {
  throw new Error("Missing required environment variable: MONGODB_URI");
}

if (Boolean(configuredAdminEmail) !== hasConfiguredAdminPassword) {
  throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD to configure the admin account");
}

if (nodeEnv === "production" && (!configuredJwtSecret || configuredJwtSecret.length < 32)) {
  throw new Error("Set JWT_SECRET to at least 32 characters in production");
}

const useDevelopmentAdminDefaults =
  nodeEnv !== "production" && !configuredAdminEmail && !hasConfiguredAdminPassword;

export const env = {
  port: Number(process.env.PORT ?? 5000),
  jwtSecret: configuredJwtSecret || "default_super_secret_jwt_key_123",
  mongoUri,
  adminEmail:
    configuredAdminEmail ??
    (useDevelopmentAdminDefaults ? "admin@sportsnews.local" : undefined),
  adminPassword:
    (hasConfiguredAdminPassword ? configuredAdminPassword : undefined) ??
    (useDevelopmentAdminDefaults ? "admin123" : undefined),
};