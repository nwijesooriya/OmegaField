import cors from "cors";
import express from "express";
import { uploadDirectory } from "./middleware/upload.middleware";

import { errorHandler } from "./middleware/error.middleware";
import { notFound } from "./middleware/notFound.middleware";
import { registerRoutes } from "./routes";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.use(cors());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use("/uploads", express.static(uploadDirectory, {
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
    setHeaders: (response) => response.setHeader("X-Content-Type-Options", "nosniff"),
  }));

  app.get("/api", (req, res) => {
    res.status(200).json({
      message: "Fieldline Sports API is running.",
      status: "ok",
    });
  });

  registerRoutes(app);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}