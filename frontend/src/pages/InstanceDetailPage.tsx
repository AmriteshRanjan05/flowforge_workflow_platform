import { ArrowRight, MessageSquare } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { activityApi, commentsApi, instancesApi, membersApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type {
  ActivityEventItem,
  CommentItem,
  OrgMember,
  Priority,
  WorkflowInstance,
} from "../types/api";

export function InstanceDetailPage() {
  const { instanceId } = useParams();
  const { activeOrg } = useAuth();
  const [instance, setInstance] = useState<WorkflowInstance | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [activity, setActivity] = useState<ActivityEventItem[]>([]);
  const [members, setMembers] = useState<OrgMember[]>([]);

  const [note, setNote] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [editPriority, setEditPriority] = useState<Priority>("MEDIUM");
  const [editAssigneeId, setEditAssigneeId] = useState("");

  const [loading, setLoading] = useState(Boolean(activeOrg && instanceId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!activeOrg || !instanceId) return;

    let active = true;
    Promise.all([
      instancesApi.get(activeOrg.id, instanceId),
      commentsApi.list(activeOrg.id, instanceId, { limit: 50 }),
      activityApi.list(activeOrg.id, { instanceId, limit: 20 }),
      membersApi.list(activeOrg.id, { limit: 100 }),
    ])
      .then(([instRes, comRes, actRes, memRes]) => {
        if (!active) return;
        setInstance(instRes.data);
        setEditPriority(instRes.data.priority);
        setEditAssigneeId(instRes.data.assignee?.id ?? "");
        setComments(comRes.data);
        setActivity(actRes.data);
        setMembers(memRes.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load task details.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, instanceId, refreshTick]);

  const handleTransition = async (toStageId: string) => {
    if (!activeOrg || !instanceId) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await instancesApi.transition(activeOrg.id, instanceId, {
        toStageId,
        note: note.trim() || undefined,
      });
      setNote("");
      setFeedback("Stage updated successfully.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Transition rejected.");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDetails = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !instanceId) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await instancesApi.update(activeOrg.id, instanceId, {
        priority: editPriority,
        assigneeId: editAssigneeId || null,
      });
      setFeedback("Task assignment and priority updated.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update task.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !instanceId || !commentBody.trim()) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      await commentsApi.create(activeOrg.id, instanceId, commentBody.trim());
      setCommentBody("");
      setFeedback("Comment posted.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to post comment.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="Loading workflow instance..." />;
  if (!instance) {
    return (
      <div className="space-y-4">
        {error && <Alert variant="error" message={error} />}
        <Link to="/tasks">
          <Button variant="secondary" size="sm">
            Back to Tasks
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">
            {instance.template.name}
          </p>
          <h1 className="text-xl font-bold text-slate-900 mt-1">{instance.title}</h1>
          {instance.description && (
            <p className="text-sm text-slate-600 mt-1">{instance.description}</p>
          )}
        </div>
        <Link to="/tasks">
          <Button variant="secondary" size="sm">
            Back to Tasks
          </Button>
        </Link>
      </div>

      {error && <Alert variant="error" message={error} />}
      {feedback && <Alert variant="success" message={feedback} />}

      {/* Stage Strip & Transitions */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Workflow Stage</h2>
          <Badge tone={instance.currentStage.isTerminal ? "emerald" : "indigo"}>
            Current: {instance.currentStage.name}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {instance.template.stages?.map((stage) => (
            <Badge
              key={stage.id}
              tone={
                stage.id === instance.currentStage.id
                  ? "indigo"
                  : stage.isTerminal
                    ? "emerald"
                    : "slate"
              }
            >
              {stage.position}. {stage.name}
            </Badge>
          ))}
        </div>

        {instance.availableTransitions && instance.availableTransitions.length > 0 ? (
          <div className="pt-3 border-t border-slate-100 space-y-3">
            <input
              type="text"
              aria-label="Transition note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional transition note for audit history..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap gap-2">
              {instance.availableTransitions.map((tr) => (
                <Button
                  key={tr.id}
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={() => void handleTransition(tr.toStage.id)}
                >
                  Move to {tr.toStage.name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            No further stage transitions available for your role from this stage.
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Comments */}
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Comments ({comments.length})</h2>
          </div>

          {comments.length === 0 ? (
            <p className="text-sm text-slate-500">No comments yet.</p>
          ) : (
            <ul className="space-y-3">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{c.author.name}</span>
                    <span>{new Date(c.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{c.body}</p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={(e) => void handleAddComment(e)} className="space-y-2 pt-2">
            <label htmlFor="comment-body" className="block text-xs font-medium text-slate-700">
              Add a comment
            </label>
            <textarea
              id="comment-body"
              rows={2}
              required
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Share status updates or handoff notes..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit" size="sm" disabled={busy}>
              Post Comment
            </Button>
          </form>
        </section>

        {/* Assignment & Audit */}
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleUpdateDetails(e)}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <h2 className="text-sm font-semibold text-slate-900">Assignment & Priority</h2>
            <div>
              <label htmlFor="detail-priority" className="block text-xs font-medium text-slate-600">
                Priority
              </label>
              <select
                id="detail-priority"
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value as Priority)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <div>
              <label htmlFor="detail-assignee" className="block text-xs font-medium text-slate-600">
                Assignee
              </label>
              <select
                id="detail-assignee"
                value={editAssigneeId}
                onChange={(e) => setEditAssigneeId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="sm" variant="secondary" disabled={busy}>
              Save Assignment
            </Button>
          </form>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Audit Trail</h2>
            {activity.length === 0 ? (
              <p className="text-xs text-slate-500">No events recorded.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {activity.map((ev) => (
                  <li key={ev.id} className="border-l-2 border-indigo-200 pl-2.5">
                    <p className="font-medium text-slate-800">{ev.eventType}</p>
                    <p className="text-slate-500">
                      {ev.actor.name} · {new Date(ev.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
