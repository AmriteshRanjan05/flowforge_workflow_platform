import { Bell, Check, Server } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { healthApi, notificationsApi, orgsApi } from "../api/endpoints";
import { API_BASE_URL, ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { HealthData, NotificationItem } from "../types/api";

export function SettingsPage() {
  const { activeOrg, refreshProfile } = useAuth();
  const [orgNameDraft, setOrgNameDraft] = useState<string | null>(null);
  const orgName = orgNameDraft ?? activeOrg?.name ?? "";
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [health, setHealth] = useState<HealthData | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const canEditOrg = activeOrg?.role === "OWNER" || activeOrg?.role === "ADMIN";

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    Promise.all([notificationsApi.list(activeOrg.id, { page: 1, limit: 30 }), healthApi.check()])
      .then(([notifRes, healthRes]) => {
        if (!active) return;
        setNotifications(notifRes.data);
        setHealth(healthRes.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load settings.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, refreshTick]);

  const handleSaveOrg = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg || orgName.trim().length < 2) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      await orgsApi.update(activeOrg.id, { name: orgName.trim() });
      await refreshProfile();
      setOrgNameDraft(null);
      setFeedback("Organization settings saved.");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update organization.");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    if (!activeOrg) return;
    await notificationsApi.markRead(activeOrg.id, id);
    setRefreshTick((n) => n + 1);
  };

  const handleMarkAllRead = async () => {
    if (!activeOrg) return;
    await notificationsApi.markAllRead(activeOrg.id);
    setFeedback("All notifications marked as read.");
    setRefreshTick((n) => n + 1);
  };

  if (!activeOrg) {
    return (
      <EmptyState
        title="Select a workspace"
        description="Choose an organization first to manage settings and notifications."
      />
    );
  }

  if (loading) return <LoadingState label="Loading settings..." />;

  const docsUrl = `${API_BASE_URL.replace(/\/api\/v1$/, "")}/api/docs`;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Settings & Notifications</h1>
        <p className="text-sm text-slate-500">
          Organization configuration, notification inbox, and API diagnostics.
        </p>
      </div>

      {error && <Alert variant="error" message={error} />}
      {feedback && <Alert variant="success" message={feedback} />}

      <form
        onSubmit={(e) => void handleSaveOrg(e)}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900">Organization Profile</h2>
        <div>
          <label htmlFor="settings-org-name" className="block text-sm font-medium text-slate-700">
            Organization name
          </label>
          <input
            id="settings-org-name"
            type="text"
            disabled={!canEditOrg}
            value={orgName}
            onChange={(e) => setOrgNameDraft(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
        </div>
        <p className="text-xs text-slate-500">
          Slug: <code className="font-mono">{activeOrg.slug}</code> · Your role:{" "}
          <Badge tone="indigo">{activeOrg.role}</Badge>
        </p>
        {canEditOrg && (
          <Button type="submit" size="sm" disabled={saving}>
            {saving ? "Saving..." : "Save Organization"}
          </Button>
        )}
      </form>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">In-App Notifications</h2>
          </div>
          {notifications.some((n) => !n.isRead) && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void handleMarkAllRead()}
            >
              Mark all read
            </Button>
          )}
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500">No notifications in this organization.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <li key={n.id} className="py-3 flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-slate-900">{n.title}</p>
                    {!n.isRead && <Badge tone="amber">Unread</Badge>}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
                {!n.isRead && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleMarkRead(n.id)}
                  >
                    <Check className="h-4 w-4" />
                    Read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-2">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">API & MySQL Status</h2>
        </div>
        {health && (
          <p className="text-sm text-slate-600">
            Service: <span className="font-mono">{health.service}</span> ({health.status}) ·
            Database: <span className="font-semibold text-emerald-700">{health.database}</span>
          </p>
        )}
        <a
          href={docsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-xs font-medium text-indigo-600 hover:underline"
        >
          Open Swagger OpenAPI Documentation ({docsUrl})
        </a>
      </section>
    </div>
  );
}
