import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { workflowsApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { OrgRole } from "../types/api";

interface StageDraft {
  name: string;
  position: number;
  isInitial: boolean;
  isTerminal: boolean;
}

interface TransitionDraft {
  fromStageName: string;
  toStageName: string;
  allowedRoles: OrgRole[];
}

const ALL_ROLES: OrgRole[] = ["OWNER", "ADMIN", "MEMBER"];

export function WorkflowEditorPage() {
  const { workflowId } = useParams();
  const isEditing = Boolean(workflowId);
  const { activeOrg } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [initialStatus, setInitialStatus] = useState<"DRAFT" | "ACTIVE">("ACTIVE");
  const [instancesCount, setInstancesCount] = useState(0);
  const [stages, setStages] = useState<StageDraft[]>([
    { name: "Intake", position: 1, isInitial: true, isTerminal: false },
    { name: "In Review", position: 2, isInitial: false, isTerminal: false },
    { name: "Completed", position: 3, isInitial: false, isTerminal: true },
  ]);
  const [transitions, setTransitions] = useState<TransitionDraft[]>([
    {
      fromStageName: "Intake",
      toStageName: "In Review",
      allowedRoles: ["OWNER", "ADMIN", "MEMBER"],
    },
    { fromStageName: "In Review", toStageName: "Completed", allowedRoles: ["OWNER", "ADMIN"] },
  ]);
  const [loading, setLoading] = useState(Boolean(isEditing && workflowId && activeOrg));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing || !workflowId || !activeOrg) return;

    let active = true;
    workflowsApi
      .get(activeOrg.id, workflowId)
      .then((res) => {
        if (!active) return;
        const wf = res.data;
        setName(wf.name);
        setDescription(wf.description ?? "");
        setInstancesCount(wf._count?.instances ?? 0);
        setStages(
          wf.stages.map((s) => ({
            name: s.name,
            position: s.position,
            isInitial: s.isInitial,
            isTerminal: s.isTerminal,
          })),
        );
        if (wf.transitions) {
          setTransitions(
            wf.transitions.map((t) => ({
              fromStageName: t.fromStage?.name ?? "",
              toStageName: t.toStage?.name ?? "",
              allowedRoles: t.allowedRoles,
            })),
          );
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load workflow.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, isEditing, workflowId]);

  const addStage = () => {
    const nextPos = stages.length + 1;
    setStages((prev) => [
      ...prev,
      { name: `Stage ${nextPos}`, position: nextPos, isInitial: false, isTerminal: false },
    ]);
  };

  const removeStage = (idx: number) => {
    setStages((prev) =>
      prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, position: i + 1 })),
    );
  };

  const toggleRole = (idx: number, role: OrgRole) => {
    setTransitions((prev) =>
      prev.map((t, i) => {
        if (i !== idx) return t;
        const exists = t.allowedRoles.includes(role);
        const next = exists ? t.allowedRoles.filter((r) => r !== role) : [...t.allowedRoles, role];
        return { ...t, allowedRoles: next };
      }),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg) return;
    setError(null);

    if (name.trim().length < 2) {
      setError("Workflow name must be at least 2 characters.");
      return;
    }

    const structureLocked = isEditing && instancesCount > 0;
    if (!structureLocked) {
      const initialCount = stages.filter((s) => s.isInitial).length;
      const terminalCount = stages.filter((s) => s.isTerminal).length;
      if (stages.length < 2 || initialCount !== 1 || terminalCount < 1) {
        setError(
          "Define at least 2 stages, exactly 1 initial stage, and at least 1 terminal stage.",
        );
        return;
      }
      if (transitions.length < 1 || transitions.some((t) => t.allowedRoles.length === 0)) {
        setError("Define at least 1 transition with at least one allowed role.");
        return;
      }
    }

    setSaving(true);
    try {
      if (isEditing && workflowId) {
        await workflowsApi.update(activeOrg.id, workflowId, {
          name: name.trim(),
          description: description.trim() || null,
          ...(structureLocked ? {} : { stages, transitions }),
        });
      } else {
        await workflowsApi.create(activeOrg.id, {
          name: name.trim(),
          description: description.trim() || undefined,
          status: initialStatus,
          stages,
          transitions,
        });
      }
      navigate("/workflows");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to save workflow.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState label="Loading workflow template..." />;

  const structureLocked = isEditing && instancesCount > 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isEditing ? "Edit Workflow Template" : "Create Workflow Template"}
          </h1>
          <p className="text-sm text-slate-500">
            Configure ordered stages and directed role-gated transitions.
          </p>
        </div>
        <Link to="/workflows">
          <Button variant="secondary" size="sm">
            Back to Workflows
          </Button>
        </Link>
      </div>

      {error && <Alert variant="error" message={error} />}
      {structureLocked && (
        <Alert
          variant="info"
          message={`This template already has ${instancesCount} active/historical instance(s), so stages and transitions are locked while name and description remain editable.`}
        />
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Template Details</h2>
          <div>
            <label htmlFor="wf-name" className="block text-sm font-medium text-slate-700">
              Workflow name
            </label>
            <input
              id="wf-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Customer Escalation Review"
            />
          </div>

          <div>
            <label htmlFor="wf-desc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="wf-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Describe how work moves through this workflow..."
            />
          </div>

          {!isEditing && (
            <div>
              <label htmlFor="wf-status" className="block text-sm font-medium text-slate-700">
                Initial template status
              </label>
              <select
                id="wf-status"
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as "DRAFT" | "ACTIVE")}
                className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ACTIVE">ACTIVE (ready for instances)</option>
                <option value="DRAFT">DRAFT (configure before launch)</option>
              </select>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Stages</h2>
            {!structureLocked && (
              <Button type="button" variant="secondary" size="sm" onClick={addStage}>
                <Plus className="h-3.5 w-3.5" />
                Add Stage
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {stages.map((stage, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 p-3 bg-slate-50"
              >
                <span className="text-xs font-mono text-slate-500 w-6">#{stage.position}</span>
                <input
                  type="text"
                  disabled={structureLocked}
                  aria-label={`Stage ${idx + 1} name`}
                  value={stage.name}
                  onChange={(e) =>
                    setStages((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)),
                    )
                  }
                  className="flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-60"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    disabled={structureLocked}
                    checked={stage.isInitial}
                    onChange={(e) =>
                      setStages((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, isInitial: e.target.checked }
                            : { ...s, isInitial: false },
                        ),
                      )
                    }
                  />
                  Initial
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    disabled={structureLocked}
                    checked={stage.isTerminal}
                    onChange={(e) =>
                      setStages((prev) =>
                        prev.map((s, i) =>
                          i === idx ? { ...s, isTerminal: e.target.checked } : s,
                        ),
                      )
                    }
                  />
                  Terminal
                </label>
                {!structureLocked && stages.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove stage ${stage.name}`}
                    onClick={() => removeStage(idx)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Allowed Transitions</h2>
            {!structureLocked && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  setTransitions((prev) => [
                    ...prev,
                    {
                      fromStageName: stages[0]?.name ?? "",
                      toStageName: stages[1]?.name ?? "",
                      allowedRoles: ["OWNER", "ADMIN"],
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add Transition
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {transitions.map((t, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 p-3 bg-slate-50 flex flex-wrap items-center gap-3"
              >
                <select
                  disabled={structureLocked}
                  aria-label={`Transition ${idx + 1} from stage`}
                  value={t.fromStageName}
                  onChange={(e) =>
                    setTransitions((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, fromStageName: e.target.value } : row,
                      ),
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-60"
                >
                  {stages.map((s) => (
                    <option key={s.position} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-500">to</span>
                <select
                  disabled={structureLocked}
                  aria-label={`Transition ${idx + 1} to stage`}
                  value={t.toStageName}
                  onChange={(e) =>
                    setTransitions((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, toStageName: e.target.value } : row,
                      ),
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-60"
                >
                  {stages.map((s) => (
                    <option key={s.position} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 ml-2">
                  {ALL_ROLES.map((role) => (
                    <label
                      key={role}
                      className="inline-flex items-center gap-1 text-xs text-slate-700"
                    >
                      <input
                        type="checkbox"
                        disabled={structureLocked}
                        checked={t.allowedRoles.includes(role)}
                        onChange={() => toggleRole(idx, role)}
                      />
                      {role}
                    </label>
                  ))}
                </div>

                {!structureLocked && transitions.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove transition ${idx + 1}`}
                    onClick={() => setTransitions((prev) => prev.filter((_, i) => i !== idx))}
                    className="ml-auto p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Workflow Template"}
          </Button>
          <Link to="/workflows">
            <Button type="button" variant="secondary">
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
