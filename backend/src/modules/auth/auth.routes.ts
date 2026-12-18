import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { createAuthRateLimiters, type AppRateLimiters } from "../../middleware/rateLimit.js";
import { loginHandler, logoutHandler, meHandler, registerHandler } from "./auth.controller.js";

export function createAuthRouter(limiters: AppRateLimiters = createAuthRateLimiters()) {
  const router = Router();

  router.post("/register", limiters.authRegisterIpLimiter, registerHandler);
  router.post("/login", limiters.authLoginIpLimiter, limiters.loginAccountLimiter, loginHandler);
  router.post("/logout", requireAuth, limiters.authSessionLimiter, logoutHandler);
  router.get("/me", requireAuth, limiters.authSessionLimiter, meHandler);

  return router;
}

export const authRouter = createAuthRouter();
