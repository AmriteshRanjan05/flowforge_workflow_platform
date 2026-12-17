import { AlertTriangle, CheckCircle2, Clock, Layers, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { dashboardApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { buttonClasses } from "../components/ui/Button";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { DashboardSummary } from "../types/api";

export function DashboardPage() {
  const { activeOrg } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    dashboardApi
      .get(activeOrg.id)
      .then((res) => {
        if (active) {
          setSummary(res.data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load dashboard.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg]);

  if (!activeOrg) {
    return (
      <EmptyState
        title="No workspace selected"
        description="Create or join an organization workspace to view workflow operations."
        action={
          <Link to="/workspaces" className={buttonClasses("primary", "md")}>
            Go to Workspaces
          </Link>
        }
      />
    );
  }

  if (loading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) return <Alert variant="error" message={error} />;
  if (!summary) return null;

  const { metrics } = summary;
  const maxStatusCount = Math.max(1, ...summary.byStatus.map((s) => s.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Operational Dashboard</h1>
          <p className="text-sm text-slate-500">
            Live workflow metrics from MySQL for {activeOrg.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/tasks" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" />
            New Workflow Task
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Total Instances</span>
            <Layers className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{metrics.totalInstances}</p>
          <p className="mt-1 text-xs text-slate-500">
            {metrics.activeTemplatesCount} active template(s)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Pending Work</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{metrics.pendingCount}</p>
          <p className="mt-1 text-xs text-slate-500">In progress across active stages</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Completed Work</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{metrics.completedCount}</p>
          <p className="mt-1 text-xs text-slate-500">Reached terminal stage</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase">
            <span>Overdue Work</span>
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{metrics.overdueCount}</p>
          <p className="mt-1 text-xs text-slate-500">Past due & incomplete</p>
        </div>
      </div>

      {/* Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Work Distribution by Status</h2>
          <div className="space-y-3">
            {summary.byStatus.map((item) => {
              const pct = Math.round((item.count / maxStatusCount) * 100);
              const barColor =
                item.status === "Completed"
                  ? "bg-emerald-500"
                  : item.status === "Overdue"
                    ? "bg-rose-500"
                    : "bg-indigo-500";
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{item.status}</span>
                    <span className="text-slate-600">{item.count}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${item.count === 0 ? 0 : Math.max(pct, 6)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {summary.byStage.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                By Stage
              </h3>
              <div className="flex flex-wrap gap-2">
                {summary.byStage.map((s) => (
                  <Badge key={s.stageId} tone={s.isTerminal ? "emerald" : "slate"}>
                    {s.stageName}: {s.count}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
            <Link to="/activity" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {summary.recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {summary.recentActivity.map((event) => (
                <li
                  key={event.id}
                  className="py-2.5 text-sm flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800">
                      {event.actor.name}{" "}
                      <span className="font-normal text-slate-500">
                        ({event.eventType.toLowerCase().replaceAll("_", " ")})
                      </span>
                    </p>
                    {event.instance && (
                      <Link
                        to={`/instances/${event.instance.id}`}
                        className="text-xs text-indigo-600 hover:underline truncate block"
                      >
                        {event.instance.title}
                      </Link>
                    )}
                  </div>
                  <span className="text-xs text-slate-400 shrink-0">
                    {new Date(event.createdAt).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
