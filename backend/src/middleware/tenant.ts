import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import type { OrgRole } from "../generated/prisma/enums.js";
import { AppError } from "../utils/appError.js";

const uuidSchema = z.string().uuid();

export async function requireOrgMembership(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }

  const orgIdResult = uuidSchema.safeParse(req.params.orgId);
  if (!orgIdResult.success) {
    throw new AppError(400, "INVALID_ORG_ID", "Organization ID must be a valid UUID");
  }

  const organizationId = orgIdResult.data;
  const membership = await prisma.membership.findUnique({
    where: {
      organizationId_userId: {
        organizationId,
        userId: req.authUser.id,
      },
    },
  });

  if (!membership) {
    throw new AppError(403, "FORBIDDEN", "You do not have access to this organization");
  }

  req.orgContext = {
    organizationId,
    membershipId: membership.id,
    role: membership.role,
  };

  next();
}

export function requireOrgRole(...allowedRoles: OrgRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.orgContext) {
      throw new AppError(403, "FORBIDDEN", "Organization context required");
    }

    if (!allowedRoles.includes(req.orgContext.role)) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You do not have permission to perform this action in this organization",
      );
    }

    next();
  };
}
