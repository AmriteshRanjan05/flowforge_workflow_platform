import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { getDashboardHandler } from "./dashboard.controller.js";

export const dashboardRouter = Router({ mergeParams: true });

dashboardRouter.use(requireAuth, requireOrgMembership);
dashboardRouter.get("/", getDashboardHandler);
