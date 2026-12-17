import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { listActivityHandler } from "./activity.controller.js";

export const activityRouter = Router({ mergeParams: true });

activityRouter.use(requireAuth, requireOrgMembership);
activityRouter.get("/", listActivityHandler);
