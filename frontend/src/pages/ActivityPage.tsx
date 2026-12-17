import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { activityApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Pagination } from "../components/ui/Pagination";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { ActivityEventItem, PaginationMeta } from "../types/api";

export function ActivityPage() {
  const { activeOrg } = useAuth();
  const [items, setItems] = useState<ActivityEventItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    activityApi
      .list(activeOrg.id, { page, limit: 15, eventType: eventType || undefined })
      .then((res) => {
        if (active) {
          setItems(res.data);
          setMeta(res.meta);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load activity.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, page, eventType]);

  if (!activeOrg) {
    return (
      <EmptyState
        title="Select a workspace"
        description="Choose an organization first to inspect audit history."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Activity & Audit History</h1>
          <p className="text-sm text-slate-500">
            Immutable operational audit trail for {activeOrg.name}
          </p>
        </div>

        <select
          aria-label="Filter by event type"
          value={eventType}
          onChange={(e) => {
            setEventType(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All event types</option>
          <option value="INSTANCE_CREATED">Instance Created</option>
          <option value="INSTANCE_STAGE_CHANGED">Stage Changed</option>
          <option value="INSTANCE_UPDATED">Instance Updated</option>
          <option value="COMMENT_ADDED">Comment Added</option>
          <option value="WORKFLOW_CREATED">Workflow Created</option>
          <option value="WORKFLOW_STATUS_CHANGED">Workflow Status Changed</option>
          <option value="MEMBER_INVITED">Member Invited</option>
          <option value="MEMBER_JOINED">Member Joined</option>
        </select>
      </div>

      {error && <Alert variant="error" message={error} />}

      {loading ? (
        <LoadingState label="Loading activity history..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No activity events yet"
          description="Actions across workflows, tasks, comments, and team members appear here."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <ul className="divide-y divide-slate-100">
            {items.map((ev) => (
              <li key={ev.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="indigo">{ev.eventType}</Badge>
                    <span className="text-sm font-medium text-slate-900">{ev.actor.name}</span>
                    <span className="text-xs text-slate-500">({ev.actor.email})</span>
                  </div>
                  {ev.instance && (
                    <Link
                      to={`/instances/${ev.instance.id}`}
                      className="text-xs text-indigo-600 hover:underline inline-block"
                    >
                      Task: {ev.instance.title}
                    </Link>
                  )}
                  <p className="text-xs font-mono text-slate-500">{JSON.stringify(ev.metadata)}</p>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(ev.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
          <Pagination meta={meta} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
