import { env } from "../../config/env.js";
import { AppError } from "../../utils/appError.js";
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "../../utils/crypto.js";
import * as authRepo from "./auth.repository.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

function sessionExpiryDate(): Date {
  return new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
}

export async function registerUser(input: RegisterInput) {
  const normalizedEmail = input.email.toLowerCase();
  const existing = await authRepo.findUserByEmail(normalizedEmail);
  if (existing) {
    throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await authRepo.createUser({
    email: normalizedEmail,
    name: input.name,
    passwordHash,
  });

  const sessionToken = generateOpaqueToken();
  await authRepo.createSession({
    userId: user.id,
    tokenHash: hashToken(sessionToken),
    expiresAt: sessionExpiryDate(),
  });

  return {
    user,
    organizations: [],
    sessionToken,
  };
}

export async function loginUser(input: LoginInput) {
  const normalizedEmail = input.email.toLowerCase();
  const userRecord = await authRepo.findUserByEmail(normalizedEmail);

  if (!userRecord) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const passwordValid = await verifyPassword(userRecord.passwordHash, input.password);
  if (!passwordValid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const sessionToken = generateOpaqueToken();
  await authRepo.createSession({
    userId: userRecord.id,
    tokenHash: hashToken(sessionToken),
    expiresAt: sessionExpiryDate(),
  });

  const organizations = await authRepo.findUserOrganizations(userRecord.id);

  return {
    user: {
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      createdAt: userRecord.createdAt,
    },
    organizations,
    sessionToken,
  };
}

export async function logoutSession(sessionId: string): Promise<void> {
  await authRepo.deleteSessionById(sessionId);
}

export async function getCurrentUserProfile(user: { id: string; email: string; name: string }) {
  const organizations = await authRepo.findUserOrganizations(user.id);
  return {
    user,
    organizations,
  };
}
