import { AlertCircle, CheckCircle2, Database, RefreshCw, Server } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchHealth, type HealthData } from "../api/client";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; data: HealthData }
  | { status: "error"; message: string };

export function StatusPage() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((data) => {
        if (active) {
          setState({ status: "ready", data });
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setState({
            status: "error",
            message: err instanceof Error ? err.message : "Unable to reach FlowForge API",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setState({ status: "loading" });
    setRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Backend & MySQL Connectivity</h2>
            <p className="text-sm text-slate-500 mt-1">
              Live check against{" "}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                /api/v1/health
              </code>
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh Status
          </button>
        </div>

        <div className="mt-5">
          {state.status === "loading" && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Checking API and database health...
            </div>
          )}

          {state.status === "error" && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-rose-900"
            >
              <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-medium">API Unavailable</p>
                <p className="text-sm text-rose-700 mt-0.5">{state.message}</p>
              </div>
            </div>
          )}

          {state.status === "ready" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                <Server className="h-5 w-5 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
                    API Service
                  </p>
                  <p className="text-sm font-semibold text-emerald-950 flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {state.data.service} ({state.data.status})
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
                <Database className="h-5 w-5 text-emerald-700 shrink-0" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">
                    MySQL Database
                  </p>
                  <p className="text-sm font-semibold text-emerald-950 mt-0.5">
                    Status: {state.data.database}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-xl bg-white border border-slate-200 p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Phase Roadmap</h2>
        <p className="text-sm text-slate-500 mt-1">
          Features are implemented sequentially with MySQL integration tests before UI wiring.
        </p>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="font-medium text-slate-900">Phase 2 — Backend & Multi-Tenancy</p>
            <p className="text-slate-600 mt-1">
              Prisma schema, Argon2 cookie auth, Owner/Admin/Member RBAC, workflow templates,
              transactional stage transitions, comments, audit events, and OpenAPI docs.
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="font-medium text-slate-900">Phase 3 — SaaS Frontend</p>
            <p className="text-slate-600 mt-1">
              Workspace switcher, live operational dashboard, template builder, instance task views,
              activity timeline, team management, and settings.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
