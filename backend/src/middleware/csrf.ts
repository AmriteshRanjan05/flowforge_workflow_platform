import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

const UNSAFE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);

const BODYLESS_MUTATION_PATTERNS = [
  /^\/api\/v1\/auth\/logout$/,
  /^\/api\/v1\/invitations\/[^/]+\/accept$/,
  /^\/api\/v1\/orgs\/[^/]+\/notifications\/read-all$/,
  /^\/api\/v1\/orgs\/[^/]+\/notifications\/[^/]+\/read$/,
];

function parseAllowedOrigins(raw: string): Set<string> {
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );
}

function extractRefererOrigin(referer: string): string | null {
  try {
    const parsed = new URL(referer);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

/**
 * Origin + Fetch Metadata CSRF guard for cookie-authenticated unsafe methods.
 *
 * Missing Origin/Referer behavior: non-browser API clients (CLI/curl/Supertest) do not emit
 * Origin or Sec-Fetch-Site headers and are allowed. Browser requests declaring Sec-Fetch-Site:
 * cross-site, mismatched Origin/Referer, or same-site without matching Origin when carrying a
 * session cookie are rejected with 403 CSRF_FORBIDDEN.
 */
export function createCsrfOriginMiddleware(allowedOriginRaw = env.CORS_ORIGIN) {
  const allowedOrigins = parseAllowedOrigins(allowedOriginRaw);

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!UNSAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    const secFetchSite = req.get("sec-fetch-site")?.trim().toLowerCase() ?? "";
    if (secFetchSite === "cross-site") {
      throw new AppError(403, "CSRF_FORBIDDEN", "Cross-site state-changing request rejected");
    }

    const originHeader = req.get("origin")?.trim().replace(/\/+$/, "") ?? "";
    if (originHeader) {
      if (!allowedOrigins.has(originHeader)) {
        throw new AppError(403, "CSRF_FORBIDDEN", "Request origin is not permitted");
      }
      next();
      return;
    }

    const refererHeader = req.get("referer")?.trim() ?? "";
    if (refererHeader) {
      const refOrigin = extractRefererOrigin(refererHeader);
      if (!refOrigin || !allowedOrigins.has(refOrigin)) {
        throw new AppError(403, "CSRF_FORBIDDEN", "Request referer origin is not permitted");
      }
      next();
      return;
    }

    const hasSessionCookie = typeof req.cookies?.[env.COOKIE_NAME] === "string";
    if (secFetchSite === "same-site" && hasSessionCookie) {
      throw new AppError(
        403,
        "CSRF_FORBIDDEN",
        "Origin header required for same-site cookie-authenticated request",
      );
    }

    next();
  };
}

/**
 * Enforces application/json on mutating endpoints that require JSON request bodies,
 * while permitting intentional bodyless POST/PATCH action endpoints.
 */
export function requireJsonContentType(req: Request, _res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method !== "POST" && method !== "PATCH" && method !== "PUT") {
    next();
    return;
  }

  const normalizedPath = req.path.replace(/\/+$/, "");
  if (BODYLESS_MUTATION_PATTERNS.some((pattern) => pattern.test(normalizedPath))) {
    next();
    return;
  }

  if (!req.is("application/json")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json");
  }

  next();
}
