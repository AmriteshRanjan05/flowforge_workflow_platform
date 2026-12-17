import { MailPlus, Search, Trash2, UserX } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { membersApi } from "../api/endpoints";
import { ApiClientError } from "../api/http";
import { Alert } from "../components/ui/Alert";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Pagination } from "../components/ui/Pagination";
import { EmptyState, LoadingState } from "../components/ui/States";
import { useAuth } from "../context/AuthContext";
import type { InvitationItem, OrgMember, OrgRole, PaginationMeta } from "../types/api";

export function TeamPage() {
  const { activeOrg, user } = useAuth();
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const canInviteOrRemove = activeOrg?.role === "OWNER" || activeOrg?.role === "ADMIN";
  const isOwner = activeOrg?.role === "OWNER";

  useEffect(() => {
    if (!activeOrg) return;

    let active = true;
    const tasks: Array<Promise<void>> = [
      membersApi
        .list(activeOrg.id, { page, limit: 15, search: search.trim() || undefined })
        .then((res) => {
          if (active) {
            setMembers(res.data);
            setMeta(res.meta);
          }
        }),
    ];

    if (canInviteOrRemove) {
      tasks.push(
        membersApi.listInvitations(activeOrg.id).then((res) => {
          if (active) setInvitations(res.data);
        }),
      );
    }

    Promise.all(tasks)
      .then(() => {
        if (active) setError(null);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof ApiClientError ? err.message : "Failed to load team.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeOrg, page, search, canInviteOrRemove, refreshTick]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeOrg || !inviteEmail.trim()) return;
    setError(null);
    setFeedback(null);
    setCreatedToken(null);
    setBusy(true);
    try {
      const res = await membersApi.invite(activeOrg.id, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail("");
      setCreatedToken(res.data.inviteToken);
      setFeedback(`Invitation created for ${res.data.invitation.email}.`);
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to send invitation.");
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (membershipId: string, role: OrgRole) => {
    if (!activeOrg) return;
    setError(null);
    setFeedback(null);
    try {
      await membersApi.updateRole(activeOrg.id, membershipId, role);
      setFeedback("Member role updated.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update role.");
    }
  };

  const handleRemoveMember = async (membershipId: string) => {
    if (!activeOrg) return;
    setError(null);
    setFeedback(null);
    try {
      await membersApi.remove(activeOrg.id, membershipId);
      setFeedback("Member removed from organization.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to remove member.");
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    if (!activeOrg) return;
    setError(null);
    setFeedback(null);
    try {
      await membersApi.revokeInvitation(activeOrg.id, invitationId);
      setFeedback("Invitation revoked.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to revoke invitation.");
    }
  };

  if (!activeOrg) {
    return (
      <EmptyState
        title="Select a workspace"
        description="Choose an organization first to manage team members."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Team Management</h1>
        <p className="text-sm text-slate-500">
          Members, role-based access control, and invitations for {activeOrg.name}
        </p>
      </div>

      {error && <Alert variant="error" message={error} />}
      {feedback && <Alert variant="success" message={feedback} />}
      {createdToken && (
        <Alert
          variant="info"
          title="Share this one-time invitation token with the invited user:"
          message={createdToken}
        />
      )}

      {canInviteOrRemove && (
        <form
          onSubmit={(e) => void handleInvite(e)}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <MailPlus className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Invite Team Member</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <input
              type="email"
              required
              aria-label="Invitee email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              aria-label="Invitee role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="MEMBER">MEMBER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <Button type="submit" disabled={busy}>
              Create Invitation
            </Button>
          </div>
        </form>
      )}

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="search"
          aria-label="Search team members"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Filter members..."
          className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {loading ? (
        <LoadingState label="Loading team members..." />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
                {canInviteOrRemove && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {m.name} {m.userId === user?.id ? "(You)" : ""}
                    </p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    {isOwner ? (
                      <select
                        aria-label={`Role for ${m.name}`}
                        value={m.role}
                        onChange={(e) => void handleRoleChange(m.id, e.target.value as OrgRole)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                      >
                        <option value="OWNER">OWNER</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="MEMBER">MEMBER</option>
                      </select>
                    ) : (
                      <Badge tone={m.role === "OWNER" ? "indigo" : "slate"}>{m.role}</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(m.createdAt).toLocaleDateString()}
                  </td>
                  {canInviteOrRemove && (
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove ${m.name}`}
                        onClick={() => void handleRemoveMember(m.id)}
                      >
                        <UserX className="h-4 w-4 text-rose-600" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 pb-4">
            <Pagination meta={meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      {canInviteOrRemove && invitations.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Invitations</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {invitations.map((inv) => (
              <li key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <span className="font-medium text-slate-900">{inv.email}</span>{" "}
                  <Badge tone="slate">{inv.role}</Badge>{" "}
                  <Badge tone={inv.status === "PENDING" ? "amber" : "slate"}>{inv.status}</Badge>
                </div>
                {inv.status === "PENDING" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleRevokeInvitation(inv.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
