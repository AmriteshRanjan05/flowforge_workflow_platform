import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppRoutes } from "../App";
import { AuthProvider } from "../context/AuthContext";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderWithRoute(initialRoute: string) {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FlowForge SaaS frontend", () => {
  it("redirects unauthenticated users to login and displays API error on invalid credentials", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return jsonResponse({ error: { code: "UNAUTHORIZED", message: "Auth required" } }, 401);
      }
      if (url.endsWith("/auth/login")) {
        return jsonResponse(
          { error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password" } },
          401,
        );
      }
      return jsonResponse({ error: { code: "NOT_FOUND", message: "Not found" } }, 404);
    });

    renderWithRoute("/dashboard");

    await waitFor(() => {
      expect(screen.getByText("Sign in to FlowForge")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "owner@acme.dev" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrongpass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password");
    });
  });

  it("renders authenticated dashboard KPIs, status distribution, and recent activity", async () => {
    const orgId = "11111111-1111-4111-8111-111111111111";
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return jsonResponse({
          data: {
            user: { id: "u1", email: "owner@acme.dev", name: "Amritesh Owner" },
            organizations: [
              {
                id: orgId,
                name: "Acme Operations",
                slug: "acme-operations",
                role: "OWNER",
                membershipId: "m1",
              },
            ],
          },
        });
      }
      if (url.includes("/notifications")) {
        return jsonResponse({
          data: [],
          meta: { page: 1, limit: 1, total: 0, totalPages: 1, unreadCount: 2 },
        });
      }
      if (url.endsWith(`/orgs/${orgId}/dashboard`)) {
        return jsonResponse({
          data: {
            metrics: {
              totalInstances: 7,
              pendingCount: 4,
              completedCount: 3,
              overdueCount: 1,
              activeTemplatesCount: 2,
              membersCount: 5,
            },
            byStatus: [
              { status: "On Track", count: 3 },
              { status: "Overdue", count: 1 },
              { status: "Completed", count: 3 },
            ],
            byStage: [{ stageId: "s1", stageName: "IT Provisioning", isTerminal: false, count: 4 }],
            byPriority: [{ priority: "HIGH", count: 2 }],
            recentActivity: [
              {
                id: "ev1",
                eventType: "INSTANCE_CREATED",
                metadata: {},
                createdAt: "2026-12-17T12:00:00.000Z",
                actor: { id: "u1", name: "Priya Admin", email: "admin@acme.dev" },
                instance: { id: "inst1", title: "Onboard Backend Intern" },
              },
            ],
          },
        });
      }
      return jsonResponse({ data: [] });
    });

    renderWithRoute("/dashboard");

    await waitFor(() => {
      expect(screen.getByText("Operational Dashboard")).toBeInTheDocument();
    });

    expect(screen.getByText("Total Instances")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("Onboard Backend Intern")).toBeInTheDocument();
    expect(screen.getByText("IT Provisioning: 4")).toBeInTheDocument();
  });

  it("renders workflow instance detail and executes a stage transition", async () => {
    const orgId = "11111111-1111-4111-8111-111111111111";
    const instId = "22222222-2222-4222-8222-222222222222";
    let transitioned = false;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return jsonResponse({
          data: {
            user: { id: "u1", email: "owner@acme.dev", name: "Amritesh Owner" },
            organizations: [
              {
                id: orgId,
                name: "Acme Operations",
                slug: "acme-operations",
                role: "OWNER",
                membershipId: "m1",
              },
            ],
          },
        });
      }
      if (url.includes("/notifications")) {
        return jsonResponse({
          data: [],
          meta: { page: 1, limit: 1, total: 0, totalPages: 1, unreadCount: 0 },
        });
      }
      if (
        url.endsWith(`/orgs/${orgId}/instances/${instId}/transition`) &&
        init?.method === "POST"
      ) {
        transitioned = true;
        return jsonResponse({ data: { id: instId } });
      }
      if (url.endsWith(`/orgs/${orgId}/instances/${instId}`)) {
        return jsonResponse({
          data: {
            id: instId,
            organizationId: orgId,
            title: "Provision VPN Access",
            description: "Need VPN for staging",
            priority: "HIGH",
            dueAt: null,
            completedAt: null,
            createdAt: "2026-12-17T10:00:00.000Z",
            updatedAt: "2026-12-17T10:00:00.000Z",
            template: {
              id: "wf1",
              name: "IT Provisioning",
              stages: [
                { id: "s1", name: "Intake", position: 1, isInitial: true, isTerminal: false },
                { id: "s2", name: "Approved", position: 2, isInitial: false, isTerminal: true },
              ],
            },
            currentStage: transitioned
              ? { id: "s2", name: "Approved", position: 2, isTerminal: true }
              : { id: "s1", name: "Intake", position: 1, isInitial: true, isTerminal: false },
            assignee: { id: "u1", name: "Amritesh Owner", email: "owner@acme.dev" },
            createdBy: { id: "u1", name: "Amritesh Owner", email: "owner@acme.dev" },
            availableTransitions: transitioned
              ? []
              : [
                  {
                    id: "tr1",
                    toStage: { id: "s2", name: "Approved", position: 2, isTerminal: true },
                  },
                ],
          },
        });
      }
      if (url.includes("/comments")) {
        return jsonResponse({ data: [], meta: { page: 1, limit: 50, total: 0, totalPages: 1 } });
      }
      if (url.includes("/activity")) {
        return jsonResponse({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } });
      }
      if (url.includes("/members")) {
        return jsonResponse({
          data: [
            {
              id: "m1",
              userId: "u1",
              name: "Amritesh Owner",
              email: "owner@acme.dev",
              role: "OWNER",
              createdAt: "2026-12-17T10:00:00.000Z",
            },
          ],
        });
      }
      return jsonResponse({ data: [] });
    });

    renderWithRoute(`/instances/${instId}`);

    await waitFor(() => {
      expect(screen.getByText("Provision VPN Access")).toBeInTheDocument();
    });
    expect(screen.getByText("Current: Intake")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Move to Approved/i }));

    await waitFor(() => {
      expect(screen.getByText("Current: Approved")).toBeInTheDocument();
    });
  });

  it("submits a new workflow template from WorkflowEditorPage", async () => {
    const orgId = "11111111-1111-4111-8111-111111111111";
    let createdWorkflow = false;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return jsonResponse({
          data: {
            user: { id: "u1", email: "owner@acme.dev", name: "Amritesh Owner" },
            organizations: [
              {
                id: orgId,
                name: "Acme Operations",
                slug: "acme-operations",
                role: "OWNER",
                membershipId: "m1",
              },
            ],
          },
        });
      }
      if (url.includes("/notifications")) {
        return jsonResponse({
          data: [],
          meta: { page: 1, limit: 1, total: 0, totalPages: 1, unreadCount: 0 },
        });
      }
      if (url.endsWith(`/orgs/${orgId}/workflows`) && init?.method === "POST") {
        createdWorkflow = true;
        return jsonResponse({ data: { id: "wf-new", name: "Incident Triage" } }, 201);
      }
      return jsonResponse({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } });
    });

    renderWithRoute("/workflows/new");

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Create Workflow Template" })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Workflow name"), {
      target: { value: "Incident Triage" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Workflow Template" }));

    await waitFor(() => {
      expect(createdWorkflow).toBe(true);
    });
  });

  it("creates a new workspace on WorkspacesPage", async () => {
    const orgId = "11111111-1111-4111-8111-111111111111";
    let orgCreated = false;

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/auth/me")) {
        return jsonResponse({
          data: {
            user: { id: "u1", email: "owner@acme.dev", name: "Amritesh Owner" },
            organizations: [
              {
                id: orgId,
                name: "Acme Operations",
                slug: "acme-operations",
                role: "OWNER",
                membershipId: "m1",
              },
            ],
          },
        });
      }
      if (url.includes("/notifications")) {
        return jsonResponse({
          data: [],
          meta: { page: 1, limit: 1, total: 0, totalPages: 1, unreadCount: 0 },
        });
      }
      if (url.endsWith("/orgs") && init?.method === "POST") {
        orgCreated = true;
        return jsonResponse(
          {
            data: {
              id: "33333333-3333-4333-8333-333333333333",
              name: "Security Ops",
              slug: "security-ops",
              role: "OWNER",
              membershipId: "m2",
            },
          },
          201,
        );
      }
      return jsonResponse({ data: [] });
    });

    renderWithRoute("/workspaces");

    await waitFor(() => {
      expect(screen.getByText("Organizations & Workspaces")).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText("Organization name"), {
      target: { value: "Security Ops" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Workspace" }));

    await waitFor(() => {
      expect(orgCreated).toBe(true);
      expect(screen.getByText('Workspace "Security Ops" created.')).toBeInTheDocument();
    });
  });
});
