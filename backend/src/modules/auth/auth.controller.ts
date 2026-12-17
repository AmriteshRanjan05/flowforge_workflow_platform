import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env.js";
import { parseWithSchema } from "../../utils/validation.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";

function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    path: "/",
  };
}

export async function registerHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(registerSchema, req.body);
  const { user, organizations, sessionToken } = await authService.registerUser(input);

  res.cookie(env.COOKIE_NAME, sessionToken, cookieOptions());
  res.status(201).json({
    data: {
      user,
      organizations,
    },
  });
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(loginSchema, req.body);
  const { user, organizations, sessionToken } = await authService.loginUser(input);

  res.cookie(env.COOKIE_NAME, sessionToken, cookieOptions());
  res.status(200).json({
    data: {
      user,
      organizations,
    },
  });
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  if (req.authUser) {
    await authService.logoutSession(req.authUser.sessionId);
  }

  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
  });
  res.status(200).json({
    data: { loggedOut: true },
  });
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  const profile = await authService.getCurrentUserProfile({
    id: req.authUser!.id,
    email: req.authUser!.email,
    name: req.authUser!.name,
  });

  res.status(200).json({ data: profile });
}
