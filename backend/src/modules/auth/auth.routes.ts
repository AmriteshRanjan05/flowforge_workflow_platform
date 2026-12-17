import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters } from "../../middleware/rateLimit.js";
import { loginHandler, logoutHandler, meHandler, registerHandler } from "./auth.controller.js";

export function createAuthRouter(limiters = createAuthRateLimiters()) {
  const router = Router();

  router.post("/register", limiters.authIpLimiter, registerHandler);
  router.post("/login", limiters.authIpLimiter, limiters.loginAccountLimiter, loginHandler);
  router.post("/logout", requireAuth, logoutHandler);
  router.get("/me", requireAuth, meHandler);

  return router;
}

export const authRouter = createAuthRouter();
