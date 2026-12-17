import type { OrgRole } from "../generated/prisma/enums.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        email: string;
        name: string;
        sessionId: string;
      };
      orgContext?: {
        organizationId: string;
        membershipId: string;
        role: OrgRole;
      };
    }
  }
}

export {};
