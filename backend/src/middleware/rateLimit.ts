import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { hashToken } from "../utils/crypto.js";

export interface AuthRateLimitOptions {
  windowMs?: number;
  authIpMax?: number;
  loginAccountMax?: number;
  inviteAcceptMax?: number;
}

const RATE_LIMIT_BODY = {
  error: {
    code: "RATE_LIMITED",
    message: "Too many authentication requests, please try again later",
  },
};

const INVITE_RATE_LIMIT_BODY = {
  error: {
    code: "RATE_LIMITED",
    message: "Too many invitation requests, please try again later",
  },
};

export function hashNormalizedEmailKey(rawEmail: unknown): string | null {
  if (typeof rawEmail !== "string") {
    return null;
  }
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized) {
    return null;
  }
  return `acct:${hashToken(`email:${normalized}`)}`;
}

export function createAuthRateLimiters(opts: AuthRateLimitOptions = {}) {
  const windowMs = opts.windowMs ?? 15 * 60 * 1000;
  const authIpMax = opts.authIpMax ?? 60;
  const loginAccountMax = opts.loginAccountMax ?? 15;
  const inviteAcceptMax = opts.inviteAcceptMax ?? 30;

  const authIpLimiter = rateLimit({
    windowMs,
    max: authIpMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: RATE_LIMIT_BODY,
  });

  const loginAccountLimiter = rateLimit({
    windowMs,
    max: loginAccountMax,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      const emailKey = hashNormalizedEmailKey((req.body as { email?: unknown } | undefined)?.email);
      return emailKey ?? ipKeyGenerator(req.ip ?? "127.0.0.1");
    },
    message: RATE_LIMIT_BODY,
  });

  const inviteAcceptLimiter = rateLimit({
    windowMs,
    max: inviteAcceptMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: INVITE_RATE_LIMIT_BODY,
  });

  return {
    authIpLimiter,
    loginAccountLimiter,
    inviteAcceptLimiter,
  };
}
