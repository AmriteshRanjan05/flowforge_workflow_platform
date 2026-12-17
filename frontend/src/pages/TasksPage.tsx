import { Plus, Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { instancesApi, membersApi, workflowsApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Pagination } from "../components/ui/Pagination";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type {
  OrgMember,
  PaginationMeta,
  Priority,
  WorkflowInstance,
  WorkflowTemplate,
} from "../types/api";

export function TasksPage() {
  const { activeOrg, user } = useAuth();
  const [instances, setInstances] = useState<WorkflowInstance[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [templates, setTemplates] = useState<WorkflowTemplate[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<Priority | "">("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [assignedToMe, setAssignedToMe] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [showCreate, setShowCreate] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    Promise.all([
      workflowsApi.list(activeOrg.id, { status: "ACTIVE", limit: 50 }),
      membersApi.list(activeOrg.id, { limit: 100 }),
    ])
      .then(([wfRes, memRes]) => {
        if (!active) return;
        setTemplates(wfRes.data);
        setMembers(memRes.data);
        if (wfRes.data[0] && !templateId) {
          setTemplateId(wfRes.data[0].id);
        }
      })
      .catch(() => {
        // Handled by main loader if critical
      });

    return () => {
      active = false;
    };
  }, [activeOrg, templateId]);

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    instancesApi
      .list(activeOrg.id, {
        page,
        limit: 10,
        search: search.trim() || undefined,
        priority: priority || undefined,
        overdue: overdueOnly ? "true" : undefined,
        assigneeId: assignedToMe && user ? user.id : undefined,
      })
      .then((res) => {
        if (active) {
          setInstances(res.data);
          setMeta(res.meta);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load tasks.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, page, search, priority, overdueOnly, assignedToMe, user, refreshTick]);

  const handleCreateInstance = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setError(null);
    setSuccess(null);

    if (!templateId || title.trim().length < 2) {
      setError("Select an active template and enter a task title.");
      return;
    }

    setCreating(true);
    try {
      await instancesApi.create(activeOrg.id, {
        templateId,
        title: title.trim(),
        description: description.trim() || undefined,
        priority: newPriority,
        dueAt: dueDate ? new Date(`${dueDate}T17:00:00Z`).toISOString() : null,
        assigneeId: assigneeId || null,
      });
      setTitle("");
      setDescription("");
      setDueDate("");
      setAssigneeId("");
      setShowCreate(false);
      setSuccess("Workflow task created.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create task.");
    } finally {
      setCreating(false);
    }
  };

  if (!activeOrg) {
    return (
      <EmptyState
        title="Select a workspace"
        description="Choose an organization first to view and assign tasks."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Task Assignments</h1>
          <p className="text-sm text-slate-500">
            Track workflow instances, deadlines, and owners in {activeOrg.name}
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setShowCreate((prev) => !prev)}>
          <Plus className="h-4 w-4" />
          {showCreate ? "Close Form" : "New Workflow Task"}
        </Button>
      </div>

      {error && <Alert variant="error" message={error} />}
      {success && <Alert variant="success" message={success} />}

      {showCreate && (
        <form
          onSubmit={(e) => void handleCreateInstance(e)}
          className="rounded-xl border border-indigo-200 bg-white p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Launch Workflow Instance</h2>
          {templates.length === 0 ? (
            <Alert
              variant="info"
              message="No ACTIVE workflow templates exist yet. Activate a template in Workflows first."
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="inst-template"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Workflow template
                  </label>
                  <select
                    id="inst-template"
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inst-title" className="block text-sm font-medium text-slate-700">
                    Task title
                  </label>
                  <input
                    id="inst-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Provision workstation for new hire"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inst-priority"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Priority
                  </label>
                  <select
                    id="inst-priority"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as Priority)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="inst-assignee"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Assign to
                  </label>
                  <select
                    id="inst-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="inst-due" className="block text-sm font-medium text-slate-700">
                    Due date (optional)
                  </label>
                  <input
                    id="inst-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="inst-desc" className="block text-sm font-medium text-slate-700">
                    Description
                  </label>
                  <input
                    id="inst-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Context or acceptance details"
                  />
                </div>
              </div>
              <Button type="submit" disabled={creating}>
                {creating ? "Creating..." : "Create Workflow Task"}
              </Button>
            </>
          )}
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="search"
            aria-label="Search workflow tasks"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tasks by title or description..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value as Priority | "");
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All priorities</option>
          <option value="URGENT">Urgent</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              setPage(1);
            }}
          />
          Overdue only
        </label>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <input
            type="checkbox"
            checked={assignedToMe}
            onChange={(e) => {
              setAssignedToMe(e.target.checked);
              setPage(1);
            }}
          />
          Assigned to me
        </label>
      </div>

      {loading ? (
        <LoadingState label="Loading workflow tasks..." />
      ) : instances.length === 0 ? (
        <EmptyState
          title="No tasks match these filters"
          description="Try clearing filters or launch a new workflow instance from an active template."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Assignee</th>
                  <th className="px-4 py-3">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {instances.map((inst) => {
                  const isOverdue =
                    !inst.completedAt && inst.dueAt && new Date(inst.dueAt) < new Date();
                  return (
                    <tr key={inst.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/instances/${inst.id}`}
                          className="font-medium text-indigo-600 hover:underline block"
                        >
                          {inst.title}
                        </Link>
                        <span className="text-xs text-slate-500">{inst.template.name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={inst.currentStage.isTerminal ? "emerald" : "indigo"}>
                          {inst.currentStage.name}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            inst.priority === "URGENT"
                              ? "rose"
                              : inst.priority === "HIGH"
                                ? "amber"
                                : "slate"
                          }
                        >
                          {inst.priority}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {inst.assignee ? inst.assignee.name : "Unassigned"}
                      </td>
                      <td className="px-4 py-3">
                        {inst.dueAt ? (
                          <span
                            className={isOverdue ? "text-rose-600 font-medium" : "text-slate-600"}
                          >
                            {new Date(inst.dueAt).toLocaleDateString()}
                            {isOverdue ? " (Overdue)" : ""}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-4">
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        </div>
      )}
    </div>
  );
}
