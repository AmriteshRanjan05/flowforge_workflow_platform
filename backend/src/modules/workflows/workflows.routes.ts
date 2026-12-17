import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership, requireOrgRole } from "../../middleware/tenant.js";
import {
  createWorkflowHandler,
  getWorkflowHandler,
  listWorkflowsHandler,
  updateWorkflowHandler,
  updateWorkflowStatusHandler,
} from "./workflows.controller.js";

export const workflowsRouter = Router({ mergeParams: true });

workflowsRouter.use(requireAuth, requireOrgMembership);

workflowsRouter.get("/", listWorkflowsHandler);
workflowsRouter.get("/:workflowId", getWorkflowHandler);
workflowsRouter.post("/", requireOrgRole("OWNER", "ADMIN"), createWorkflowHandler);
workflowsRouter.patch("/:workflowId", requireOrgRole("OWNER", "ADMIN"), updateWorkflowHandler);
workflowsRouter.patch(
  "/:workflowId/status",
  requireOrgRole("OWNER", "ADMIN"),
  updateWorkflowStatusHandler,
);
