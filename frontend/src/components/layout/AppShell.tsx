import {
  Activity,
  Bell,
  Building2,
  CheckSquare,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { notificationsApi } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { Badge } from "../ui/Badge";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/tasks", label: "Tasks", icon: CheckSquare },
  { to: "/workflows", label: "Workflows", icon: GitBranch },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/team", label: "Team", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, organizations, activeOrg, selectOrg, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!activeOrg) return;
    let active = true;
    notificationsApi
      .list(activeOrg.id, { page: 1, limit: 1, unreadOnly: "true" })
      .then((res) => {
        if (active) {
          setUnreadCount(res.meta?.unreadCount ?? 0);
        }
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => {
      active = false;
    };
  }, [activeOrg]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Mobile top bar */}
      <div className="md:hidden bg-slate-950 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-sm">
            FF
          </div>
          <span className="font-semibold">FlowForge</span>
        </Link>
        <button
          type="button"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="p-2 rounded-lg text-slate-300 hover:bg-slate-800"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileOpen ? "flex" : "hidden"
        } md:flex w-full md:w-64 bg-slate-950 text-slate-100 flex-col border-b md:border-b-0 md:border-r border-slate-800 shrink-0`}
      >
        <div className="hidden md:flex px-5 py-5 border-b border-slate-800 items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-500 flex items-center justify-center font-bold text-white">
            FF
          </div>
          <div>
            <p className="font-semibold tracking-tight text-white">FlowForge</p>
            <p className="text-xs text-slate-400">Multi-Tenant Workflows</p>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-slate-800 space-y-2">
          <label
            htmlFor="org-switcher"
            className="text-[11px] uppercase tracking-wider text-slate-400 flex items-center gap-1.5"
          >
            <Building2 className="h-3.5 w-3.5 text-indigo-400" />
            Active Organization
          </label>
          {organizations.length > 0 ? (
            <select
              id="org-switcher"
              value={activeOrg?.id ?? ""}
              onChange={(e) => {
                selectOrg(e.target.value);
                setMobileOpen(false);
              }}
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.role})
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-400">No organization selected</p>
          )}
          <Link
            to="/workspaces"
            onClick={() => setMobileOpen(false)}
            className="inline-block text-xs text-indigo-300 hover:text-indigo-200 underline"
          >
            Manage / Switch Workspaces
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="p-3 flex-1 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-indigo-600/20 text-indigo-200 border border-indigo-500/30 font-medium"
                      : "text-slate-300 hover:bg-slate-900 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <p className="font-medium text-white truncate">{user?.name}</p>
            <p className="text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-900">
              {activeOrg ? activeOrg.name : "Workspace Setup"}
            </span>
            {activeOrg && <Badge tone="indigo">{activeOrg.role}</Badge>}
          </div>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Bell className="h-3.5 w-3.5 text-slate-500" />
            Notifications
            {unreadCount > 0 && <Badge tone="amber">{unreadCount}</Badge>}
          </Link>
        </header>
        <main className="flex-1 p-6 max-w-6xl w-full">{children}</main>
      </div>
    </div>
  );
}
