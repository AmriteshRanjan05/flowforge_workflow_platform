import type { Request } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import { compileTrustedProxyCidrs, resolveClientIp } from "../utils/clientIp.js";
import { hashToken } from "../utils/crypto.js";

export interface AuthRateLimitOptions {
  windowMs?: number;
  authIpMax?: number;
  authRegisterIpMax?: number;
  authLoginIpMax?: number;
  loginAccountMax?: number;
  inviteAcceptMax?: number;
  authSessionMax?: number;
  orgCreateMax?: number;
  apiWindowMs?: number;
  orgWriteMax?: number;
  orgTenantWriteMax?: number;
  orgReadMax?: number;
  expensiveReadMax?: number;
  trustProxy?: number;
  trustedProxyCidrs?: string[];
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

const API_RATE_LIMIT_BODY = {
  error: {
    code: "RATE_LIMITED",
    message: "Too many API requests, please slow down and try again shortly",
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

function makeClientIpKey(
  req: Request,
  trustProxy: number,
  blockList: ReturnType<typeof compileTrustedProxyCidrs>,
): string {
  const clientIp = resolveClientIp(req, {
    trustProxy,
    compiledBlockList: blockList,
  });
  return ipKeyGenerator(clientIp);
}

function userOrIpKey(
  req: Request,
  prefix: string,
  trustProxy: number,
  blockList: ReturnType<typeof compileTrustedProxyCidrs>,
): string {
  if (req.authUser?.id) {
    return `${prefix}:user:${req.authUser.id}`;
  }
  return `${prefix}:ip:${makeClientIpKey(req, trustProxy, blockList)}`;
}

function userOrgOrIpKey(
  req: Request,
  prefix: string,
  trustProxy: number,
  blockList: ReturnType<typeof compileTrustedProxyCidrs>,
): string {
  if (req.authUser?.id && req.orgContext?.organizationId) {
    return `${prefix}:org:${req.orgContext.organizationId}:user:${req.authUser.id}`;
  }
  return userOrIpKey(req, prefix, trustProxy, blockList);
}

export function createAuthRateLimiters(opts: AuthRateLimitOptions = {}) {
  const windowMs = opts.windowMs ?? 15 * 60 * 1000;
  const authRegisterIpMax = opts.authRegisterIpMax ?? opts.authIpMax ?? 15;
  const authLoginIpMax = opts.authLoginIpMax ?? opts.authIpMax ?? 40;
  const loginAccountMax = opts.loginAccountMax ?? 15;
  const inviteAcceptMax = opts.inviteAcceptMax ?? 20;
  const authSessionMax = opts.authSessionMax ?? 60;
  const orgCreateMax = opts.orgCreateMax ?? 15;

  const apiWindowMs = opts.apiWindowMs ?? 60 * 1000;
  const orgWriteMax = opts.orgWriteMax ?? 60;
  const orgTenantWriteMax = opts.orgTenantWriteMax ?? 200;
  const orgReadMax = opts.orgReadMax ?? 120;
  const expensiveReadMax = opts.expensiveReadMax ?? 30;

  const trustProxy = opts.trustProxy ?? env.TRUST_PROXY;
  const blockList = compileTrustedProxyCidrs(opts.trustedProxyCidrs ?? env.TRUSTED_PROXY_CIDRS);

  const authRegisterIpLimiter = rateLimit({
    windowMs,
    max: authRegisterIpMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => `reg:${makeClientIpKey(req, trustProxy, blockList)}`,
    message: RATE_LIMIT_BODY,
  });

  const authLoginIpLimiter = rateLimit({
    windowMs,
    max: authLoginIpMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => `login:${makeClientIpKey(req, trustProxy, blockList)}`,
    message: RATE_LIMIT_BODY,
  });

  const loginAccountLimiter = rateLimit({
    windowMs,
    max: loginAccountMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => {
      const emailKey = hashNormalizedEmailKey((req.body as { email?: unknown } | undefined)?.email);
      return emailKey ?? `login-fallback:${makeClientIpKey(req, trustProxy, blockList)}`;
    },
    message: RATE_LIMIT_BODY,
  });

  const inviteAcceptLimiter = rateLimit({
    windowMs,
    max: inviteAcceptMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => `invite:${makeClientIpKey(req, trustProxy, blockList)}`,
    message: INVITE_RATE_LIMIT_BODY,
  });

  const authSessionLimiter = rateLimit({
    windowMs,
    max: authSessionMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => userOrIpKey(req, "session", trustProxy, blockList),
    message: RATE_LIMIT_BODY,
  });

  const orgCreateLimiter = rateLimit({
    windowMs,
    max: orgCreateMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => userOrIpKey(req, "org-create", trustProxy, blockList),
    message: API_RATE_LIMIT_BODY,
  });

  const orgWriteLimiter = rateLimit({
    windowMs: apiWindowMs,
    max: orgWriteMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => userOrgOrIpKey(req, "org-write", trustProxy, blockList),
    message: API_RATE_LIMIT_BODY,
  });

  const orgTenantWriteLimiter = rateLimit({
    windowMs: apiWindowMs,
    max: orgTenantWriteMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) =>
      req.orgContext?.organizationId
        ? `tenant-write:${req.orgContext.organizationId}`
        : userOrIpKey(req, "tenant-write", trustProxy, blockList),
    message: API_RATE_LIMIT_BODY,
  });

  const orgReadLimiter = rateLimit({
    windowMs: apiWindowMs,
    max: orgReadMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => userOrgOrIpKey(req, "org-read", trustProxy, blockList),
    message: API_RATE_LIMIT_BODY,
  });

  const expensiveReadLimiter = rateLimit({
    windowMs: apiWindowMs,
    max: expensiveReadMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { keyGeneratorIpFallback: false },
    keyGenerator: (req) => userOrgOrIpKey(req, "org-expensive-read", trustProxy, blockList),
    message: API_RATE_LIMIT_BODY,
  });

  return {
    authIpLimiter: authLoginIpLimiter,
    authRegisterIpLimiter,
    authLoginIpLimiter,
    loginAccountLimiter,
    inviteAcceptLimiter,
    authSessionLimiter,
    orgCreateLimiter,
    orgWriteLimiter,
    orgTenantWriteLimiter,
    orgReadLimiter,
    expensiveReadLimiter,
  };
}

export type AppRateLimiters = ReturnType<typeof createAuthRateLimiters>;
