import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { findUserById } from "../data/users";

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Access denied, no token provided" });
    return;
  }

  let decoded: string | JwtPayload;
  try {
    decoded = jwt.verify(authHeader.slice("Bearer ".length), env.jwtSecret);
  } catch {
    res.status(401).json({ error: "Invalid token" });
    return;
  }
  if (typeof decoded === "string" || typeof decoded.id !== "string") {
    res.status(401).json({ error: "Invalid token" });
    return;
  }

  try {
    const user = await findUserById(decoded.id);
    if (!user || user.accountStatus === "disabled") {
      res.status(401).json({ error: "Account is unavailable" });
      return;
    }
    const tokenSessionVersion = typeof decoded.sessionVersion === "number" ? decoded.sessionVersion : 0;
    if (tokenSessionVersion !== (user.sessionVersion ?? 0)) {
      res.status(401).json({ error: "Session is no longer valid" });
      return;
    }

    req.user = {
      id: user._id.toHexString(),
      username: user.username,
      email: user.email,
      role: user.role,
      mustChangePassword: Boolean(user.mustChangePassword),
    };

    const allowedPasswordRoutes =
      req.baseUrl === "/api/auth" && ["/profile", "/change-password"].includes(req.path);
    if (user.mustChangePassword && !allowedPasswordRoutes) {
      res.status(403).json({ error: "Change the temporary password before continuing" });
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
};
