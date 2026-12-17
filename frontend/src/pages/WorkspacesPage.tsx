import { Building2, KeyRound, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { orgsApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";

export function WorkspacesPage() {
  const { organizations, activeOrg, selectOrg, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [inviteToken, setInviteToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleCreateOrg = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (orgName.trim().length < 2) {
      setError("Organization name must be at least 2 characters.");
      return;
    }

    setBusy(true);
    try {
      const res = await orgsApi.create({
        name: orgName.trim(),
        ...(orgSlug.trim() ? { slug: orgSlug.trim().toLowerCase() } : {}),
      });
      await refreshProfile();
      selectOrg(res.data.id);
      setOrgName("");
      setOrgSlug("");
      setSuccess(`Workspace "${res.data.name}" created.`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create workspace.");
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!inviteToken.trim()) {
      setError("Enter an invitation token.");
      return;
    }

    setBusy(true);
    try {
      const res = await orgsApi.acceptInvitation(inviteToken.trim());
      await refreshProfile();
      selectOrg(res.data.organization.id);
      setInviteToken("");
      setSuccess(`Joined "${res.data.organization.name}".`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to accept invitation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Organizations & Workspaces</h1>
        <p className="text-sm text-slate-500 mt-1">
          Select a tenant workspace, create a new organization, or accept a team invitation.
        </p>
      </div>

      {error && <Alert variant="error" message={error} />}
      {success && <Alert variant="success" message={success} />}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Your Workspaces
        </h2>
        {organizations.length === 0 ? (
          <EmptyState
            title="No organization memberships yet"
            description="Create a new organization below or accept an invitation token from your team."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {organizations.map((org) => {
              const isSelected = activeOrg?.id === org.id;
              return (
                <div
                  key={org.id}
                  className={`rounded-xl border bg-white p-5 flex items-center justify-between gap-4 ${
                    isSelected ? "border-indigo-500 ring-2 ring-indigo-500/15" : "border-slate-200"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-indigo-600 shrink-0" />
                      <p className="font-semibold text-slate-900 truncate">{org.name}</p>
                      <Badge tone={org.role === "OWNER" ? "indigo" : "slate"}>{org.role}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-mono">{org.slug}</p>
                  </div>
                  <Button
                    type="button"
                    variant={isSelected ? "secondary" : "primary"}
                    size="sm"
                    onClick={() => {
                      selectOrg(org.id);
                      navigate("/dashboard");
                    }}
                  >
                    {isSelected ? "Open Dashboard" : "Switch"}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={(e) => void handleCreateOrg(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Create Organization</h2>
          </div>

          <div>
            <label htmlFor="org-name" className="block text-sm font-medium text-slate-700">
              Organization name
            </label>
            <input
              id="org-name"
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Platform Engineering"
            />
          </div>

          <div>
            <label htmlFor="org-slug" className="block text-sm font-medium text-slate-700">
              Slug (optional)
            </label>
            <input
              id="org-slug"
              type="text"
              value={orgSlug}
              onChange={(e) => setOrgSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              placeholder="platform-engineering"
            />
          </div>

          <Button type="submit" disabled={busy}>
            Create Workspace
          </Button>
        </form>

        <form
          onSubmit={(e) => void handleAcceptInvite(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Accept Invitation Token</h2>
          </div>

          <div>
            <label htmlFor="invite-token" className="block text-sm font-medium text-slate-700">
              Invitation token
            </label>
            <input
              id="invite-token"
              type="text"
              required
              value={inviteToken}
              onChange={(e) => setInviteToken(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              placeholder="Paste invitation token..."
            />
          </div>

          <Button type="submit" variant="secondary" disabled={busy}>
            Join Organization
          </Button>
        </form>
      </div>
    </div>
  );
}
