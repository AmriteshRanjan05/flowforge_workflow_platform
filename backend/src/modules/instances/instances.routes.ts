import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import {
  createInstanceHandler,
  getInstanceHandler,
  listInstancesHandler,
  transitionInstanceHandler,
  updateInstanceHandler,
} from "./instances.controller.js";

export const instancesRouter = Router({ mergeParams: true });

instancesRouter.use(requireAuth, requireOrgMembership);

instancesRouter.get("/", listInstancesHandler);
instancesRouter.post("/", createInstanceHandler);
instancesRouter.get("/:instanceId", getInstanceHandler);
instancesRouter.patch("/:instanceId", updateInstanceHandler);
instancesRouter.post("/:instanceId/transition", transitionInstanceHandler);
