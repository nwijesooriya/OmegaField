import { NextFunction, Request, Response } from "express";
import multer from "multer";

export function errorHandler(
  error: Error & { statusCode?: number; status?: number },
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof multer.MulterError) {
    const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    res.status(statusCode).json({
      error: statusCode === 413 ? "Uploaded image exceeds the 5 MB limit" : "Image upload was rejected",
    });
    return;
  }

  const statusCode = error.statusCode ?? error.status ?? 500;
  if (statusCode >= 500) {
    console.error("Unhandled API error:", error);
  }

  res.status(statusCode).json({
    error: statusCode >= 500 ? "Internal server error" : "Invalid request",
  });
}