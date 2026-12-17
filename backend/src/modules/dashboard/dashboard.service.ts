import * as dashboardRepo from "./dashboard.repository.js";

export async function getOrgDashboard(organizationId: string) {
  return dashboardRepo.getDashboardSummary(organizationId);
}
