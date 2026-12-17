import { AppError } from "../../utils/appError.js";
import { slugify } from "../../utils/validation.js";
import * as orgRepo from "./organizations.repository.js";
import type { CreateOrgInput, UpdateOrgInput } from "./organizations.schemas.js";

export async function createOrganization(userId: string, input: CreateOrgInput) {
  const baseSlug = input.slug || slugify(input.name);
  if (baseSlug.length < 2) {
    throw new AppError(400, "INVALID_SLUG", "Organization name must produce a valid slug");
  }

  let slug = baseSlug;
  const existing = await orgRepo.findOrgBySlug(slug);
  if (existing) {
    if (input.slug) {
      throw new AppError(409, "SLUG_IN_USE", "Organization slug is already taken");
    }
    slug = `${baseSlug.slice(0, 70)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  return orgRepo.createOrgWithOwner({
    name: input.name,
    slug,
    userId,
  });
}

export async function listUserOrganizations(userId: string) {
  return orgRepo.findUserOrgs(userId);
}

export async function getOrganization(organizationId: string, role: string) {
  const org = await orgRepo.findOrgById(organizationId);
  if (!org) {
    throw new AppError(404, "NOT_FOUND", "Organization not found");
  }
  return { ...org, role };
}

export async function updateOrganization(
  organizationId: string,
  actorId: string,
  input: UpdateOrgInput,
) {
  return orgRepo.updateOrgName({
    organizationId,
    actorId,
    name: input.name,
  });
}
