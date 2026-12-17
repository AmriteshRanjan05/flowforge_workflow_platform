import type { NextFunction, Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/appError.js";

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = typeof res.locals.requestId === "string" ? res.locals.requestId : "unknown";

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        requestId,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: err.flatten(),
        requestId,
      },
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({
        error: {
          code: "UNIQUE_CONSTRAINT_VIOLATION",
          message: "A record with that unique value already exists",
          requestId,
        },
      });
      return;
    }

    if (err.code === "P2003" || err.code === "P2025") {
      res.status(400).json({
        error: {
          code: "CONSTRAINT_ERROR",
          message: "Referenced record does not exist or violates a data constraint",
          requestId,
        },
      });
      return;
    }
  }

  logger.error({ err, requestId, path: req.originalUrl, method: req.method }, "Unhandled error");

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected internal error occurred",
      requestId,
    },
  });
}
