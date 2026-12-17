import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/appError.js";
import { hashToken } from "../utils/crypto.js";

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = req.cookies?.[env.COOKIE_NAME];
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date()) {
    throw new AppError(401, "UNAUTHORIZED", "Session is invalid or expired");
  }

  req.authUser = {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    sessionId: session.id,
  };

  next();
}
