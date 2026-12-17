import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership, requireOrgRole } from "../../middleware/tenant.js";
import {
  createOrgHandler,
  getOrgHandler,
  listOrgsHandler,
  updateOrgHandler,
} from "./organizations.controller.js";

export const organizationsRouter = Router();

organizationsRouter.use(requireAuth);

organizationsRouter.post("/", createOrgHandler);
organizationsRouter.get("/", listOrgsHandler);
organizationsRouter.get("/:orgId", requireOrgMembership, getOrgHandler);
organizationsRouter.patch(
  "/:orgId",
  requireOrgMembership,
  requireOrgRole("OWNER", "ADMIN"),
  updateOrgHandler,
);
