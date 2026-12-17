import { Archive, CheckCircle2, Edit3, GitBranch, Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { workflowsApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button, buttonClasses } from "../components/ui/Button";
import { Pagination } from "../components/ui/Pagination";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { PaginationMeta, TemplateStatus, WorkflowTemplate } from "../types/api";

export function WorkflowsPage() {
  const { activeOrg } = useAuth();
  const [items, setItems] = useState<WorkflowTemplate[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TemplateStatus | "">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const canManage = activeOrg?.role === "OWNER" || activeOrg?.role === "ADMIN";

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    workflowsApi
      .list(activeOrg.id, {
        page,
        limit: 10,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
      })
      .then((res) => {
        if (active) {
          setItems(res.data);
          setMeta(res.meta);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load workflows.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, page, search, statusFilter, refreshTick]);

  const handleStatusChange = async (workflowId: string, nextStatus: TemplateStatus) => {
    if (!activeOrg) return;
    setError(null);
    setFeedback(null);
    try {
      await workflowsApi.updateStatus(activeOrg.id, workflowId, nextStatus);
      setFeedback(`Workflow status updated to ${nextStatus}.`);
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update workflow status.");
    }
  };

  if (!activeOrg) {
    return (
      <EmptyState
        title="Select a workspace"
        description="Choose an organization first to view workflow templates."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Workflow Templates</h1>
          <p className="text-sm text-slate-500">
            Configure stages, allowed transitions, and role rules for {activeOrg.name}
          </p>
        </div>
        {canManage && (
          <Link to="/workflows/new" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" />
            Create Workflow
          </Link>
        )}
      </div>

      {error && <Alert variant="error" message={error} />}
      {feedback && <Alert variant="success" message={feedback} />}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            aria-label="Search workflow templates"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search templates..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Filter by template status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as TemplateStatus | "");
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {loading ? (
        <LoadingState label="Loading workflow templates..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No workflow templates found"
          description="Create an active workflow template so team members can launch workflow instances."
          action={
            canManage ? (
              <Link to="/workflows/new" className={buttonClasses("primary", "sm")}>
                Create Workflow
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {items.map((wf) => (
            <article
              key={wf.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <GitBranch className="h-4 w-4 text-indigo-600" />
                    <h2 className="text-base font-semibold text-slate-900">{wf.name}</h2>
                    <Badge
                      tone={
                        wf.status === "ACTIVE"
                          ? "emerald"
                          : wf.status === "DRAFT"
                            ? "amber"
                            : "slate"
                      }
                    >
                      {wf.status}
                    </Badge>
                  </div>
                  {wf.description && (
                    <p className="text-sm text-slate-600 mt-1">{wf.description}</p>
                  )}
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/workflows/${wf.id}/edit`}
                      className={buttonClasses("secondary", "sm")}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                    {wf.status !== "ACTIVE" && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void handleStatusChange(wf.id, "ACTIVE")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Activate
                      </Button>
                    )}
                    {wf.status !== "ARCHIVED" && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void handleStatusChange(wf.id, "ARCHIVED")}
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs font-medium text-slate-500">Stages:</span>
                {wf.stages.map((stage) => (
                  <Badge key={stage.id} tone={stage.isTerminal ? "emerald" : "slate"}>
                    {stage.position}. {stage.name}
                    {stage.isInitial ? " (Initial)" : ""}
                    {stage.isTerminal ? " (Terminal)" : ""}
                  </Badge>
                ))}
                <span className="ml-auto text-xs text-slate-500">
                  {wf._count?.instances ?? 0} instance(s)
                </span>
              </div>
            </article>
          ))}
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
