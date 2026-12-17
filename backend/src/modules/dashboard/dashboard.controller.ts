import type { Request, Response } from "express";
import * as dashboardService from "./dashboard.service.js";

export async function getDashboardHandler(req: Request, res: Response): Promise<void> {
  const summary = await dashboardService.getOrgDashboard(req.orgContext!.organizationId);
  res.status(200).json({ data: summary });
}
