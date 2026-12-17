import { prisma } from "../../config/prisma.js";

export async function getDashboardSummary(organizationId: string) {
  const now = new Date();

  const [
    totalInstances,
    pendingCount,
    completedCount,
    overdueCount,
    activeTemplatesCount,
    membersCount,
    priorityGroups,
    stageGroups,
    recentActivity,
  ] = await Promise.all([
    prisma.workflowInstance.count({ where: { organizationId } }),
    prisma.workflowInstance.count({ where: { organizationId, completedAt: null } }),
    prisma.workflowInstance.count({ where: { organizationId, completedAt: { not: null } } }),
    prisma.workflowInstance.count({
      where: { organizationId, completedAt: null, dueAt: { lt: now } },
    }),
    prisma.workflowTemplate.count({ where: { organizationId, status: "ACTIVE" } }),
    prisma.membership.count({ where: { organizationId } }),
    prisma.workflowInstance.groupBy({
      by: ["priority"],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.workflowInstance.groupBy({
      by: ["currentStageId"],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.activityEvent.findMany({
      where: { organizationId },
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, name: true, email: true } },
        instance: { select: { id: true, title: true } },
      },
    }),
  ]);

  const stageIds = stageGroups.map((g) => g.currentStageId);
  const stages = stageIds.length
    ? await prisma.workflowStage.findMany({
        where: { organizationId, id: { in: stageIds } },
        select: { id: true, name: true, isTerminal: true },
      })
    : [];

  const stageById = new Map(stages.map((s) => [s.id, s]));

  const byStage = stageGroups.map((g) => {
    const stage = stageById.get(g.currentStageId);
    return {
      stageId: g.currentStageId,
      stageName: stage?.name ?? "Unknown",
      isTerminal: stage?.isTerminal ?? false,
      count: g._count._all,
    };
  });

  const byPriority = priorityGroups.map((g) => ({
    priority: g.priority,
    count: g._count._all,
  }));

  const onTrackPending = Math.max(0, pendingCount - overdueCount);

  return {
    metrics: {
      totalInstances,
      pendingCount,
      completedCount,
      overdueCount,
      activeTemplatesCount,
      membersCount,
    },
    byStatus: [
      { status: "On Track", count: onTrackPending },
      { status: "Overdue", count: overdueCount },
      { status: "Completed", count: completedCount },
    ],
    byStage,
    byPriority,
    recentActivity,
  };
}
