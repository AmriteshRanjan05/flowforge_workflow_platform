import type { Request, Response } from "express";
import { parseWithSchema } from "../../utils/validation.js";
import {
  createInvitationSchema,
  listMembersQuerySchema,
  updateMemberRoleSchema,
  uuidParamSchema,
} from "./memberships.schemas.js";
import * as membersService from "./memberships.service.js";

export async function listMembersHandler(req: Request, res: Response): Promise<void> {
  const query = parseWithSchema(listMembersQuerySchema, req.query);
  const { items, meta } = await membersService.listOrgMembers(
    req.orgContext!.organizationId,
    query,
  );
  res.status(200).json({ data: items, meta });
}

export async function createInvitationHandler(req: Request, res: Response): Promise<void> {
  const input = parseWithSchema(createInvitationSchema, req.body);
  const result = await membersService.inviteMember(
    req.orgContext!.organizationId,
    req.authUser!.id,
    input,
  );
  res.status(201).json({ data: result });
}

export async function listInvitationsHandler(req: Request, res: Response): Promise<void> {
  const invitations = await membersService.listOrgInvitations(req.orgContext!.organizationId);
  res.status(200).json({ data: invitations });
}

export async function revokeInvitationHandler(req: Request, res: Response): Promise<void> {
  const invitationId = parseWithSchema(uuidParamSchema, req.params.invitationId);
  const result = await membersService.revokeOrgInvitation(
    req.orgContext!.organizationId,
    invitationId,
  );
  res.status(200).json({ data: result });
}

export async function acceptInvitationHandler(req: Request, res: Response): Promise<void> {
  const token = String(req.params.token ?? "");
  const result = await membersService.acceptInvitation(token, {
    id: req.authUser!.id,
    email: req.authUser!.email,
  });
  res.status(200).json({ data: result });
}

export async function updateMemberRoleHandler(req: Request, res: Response): Promise<void> {
  const membershipId = parseWithSchema(uuidParamSchema, req.params.membershipId);
  const input = parseWithSchema(updateMemberRoleSchema, req.body);
  const updated = await membersService.updateMemberRole(
    req.orgContext!.organizationId,
    membershipId,
    req.authUser!.id,
    input,
  );
  res.status(200).json({ data: updated });
}

export async function removeMemberHandler(req: Request, res: Response): Promise<void> {
  const membershipId = parseWithSchema(uuidParamSchema, req.params.membershipId);
  await membersService.removeMember(
    req.orgContext!.organizationId,
    membershipId,
    req.authUser!.id,
    req.orgContext!.role,
  );
  res.status(200).json({ data: { removed: true } });
}
