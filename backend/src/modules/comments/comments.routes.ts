import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { requireOrgMembership } from "../../middleware/tenant.js";
import { createCommentHandler, listCommentsHandler } from "./comments.controller.js";

export const commentsRouter = Router({ mergeParams: true });

commentsRouter.use(requireAuth, requireOrgMembership);

commentsRouter.get("/", listCommentsHandler);
commentsRouter.post("/", createCommentHandler);
