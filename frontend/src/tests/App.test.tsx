import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FlowForge base application shell", () => {
  it("renders shell and displays healthy API and MySQL status", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            status: "ok",
            service: "flowforge-api",
            database: "up",
            timestamp: "2026-12-17T14:00:00.000Z",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App />);

    expect(screen.getByText("FlowForge")).toBeInTheDocument();
    expect(screen.getByText("Platform Initialization Status")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/flowforge-api \(ok\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Status: up/i)).toBeInTheDocument();
  });

  it("renders a clear alert when the health check fails", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Network down"));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText("Network down")).toBeInTheDocument();
  });
});
