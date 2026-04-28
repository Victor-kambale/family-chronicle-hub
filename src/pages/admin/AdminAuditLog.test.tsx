import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// ---- Mock supabase client ----
const fixedNow = new Date("2026-04-28T10:15:30Z").toISOString();
const auditRows = [
  { id: "a1", user_id: "u1", action: "saved_view_applied",  target_type: "saved_view", target_id: "v1", details: { name: "Pending verification" }, created_at: fixedNow },
  { id: "a2", user_id: "u1", action: "saved_view_pinned",   target_type: "saved_view", target_id: "v1", details: { name: "Pending verification" }, created_at: fixedNow },
  { id: "a3", user_id: "u2", action: "saved_view_shared_team", target_type: "saved_view", target_id: "v2", details: { name: "Refunded this month" }, created_at: fixedNow },
  { id: "a4", user_id: "u2", action: "saved_view_shared_public", target_type: "saved_view", target_id: "v2", details: { name: "Refunded this month" }, created_at: fixedNow },
  { id: "a5", user_id: "u1", action: "saved_view_deleted", target_type: "saved_view", target_id: "v3", details: { name: "Failed last 7 days" }, created_at: fixedNow },
];
const profileRows = [
  { user_id: "u1", email: "kambaleushi@gmail.com" },
  { user_id: "u2", email: "softwaredevelopper01@gmail.com" },
];

vi.mock("@/integrations/supabase/client", () => {
  const buildLogsQuery = () => {
    const q: Record<string, unknown> = {};
    q.select = vi.fn().mockReturnValue(q);
    q.in = vi.fn().mockReturnValue(q);
    q.order = vi.fn().mockReturnValue(q);
    q.limit = vi.fn().mockResolvedValue({ data: auditRows, error: null });
    return q;
  };
  const buildProfilesQuery = () => {
    const q: Record<string, unknown> = {};
    q.select = vi.fn().mockReturnValue(q);
    q.in = vi.fn().mockResolvedValue({ data: profileRows, error: null });
    return q;
  };
  return {
    supabase: {
      from: (table: string) => (table === "activity_logs" ? buildLogsQuery() : buildProfilesQuery()),
    },
  };
});

import AdminAuditLog from "@/pages/admin/AdminAuditLog";

describe("AdminAuditLog (saved-view e2e)", () => {
  beforeEach(() => vi.clearAllMocks());

  const renderPage = () =>
    render(
      <MemoryRouter>
        <AdminAuditLog />
      </MemoryRouter>,
    );

  it("renders entries for apply, pin, share-team, share-public and delete with timestamps + admin attribution", async () => {
    renderPage();

    // Wait for at least one row to appear
    await waitFor(() => {
      expect(screen.getByTestId("audit-row-saved_view_applied")).toBeInTheDocument();
    });

    // All saved-view actions present
    expect(screen.getByTestId("audit-row-saved_view_applied")).toBeInTheDocument();
    expect(screen.getByTestId("audit-row-saved_view_pinned")).toBeInTheDocument();
    expect(screen.getByTestId("audit-row-saved_view_shared_team")).toBeInTheDocument();
    expect(screen.getByTestId("audit-row-saved_view_shared_public")).toBeInTheDocument();
    expect(screen.getByTestId("audit-row-saved_view_deleted")).toBeInTheDocument();

    // Result count chip
    expect(screen.getByTestId("audit-count")).toHaveTextContent("5 entries");

    // Actor attribution joined from profiles
    const actors = screen.getAllByTestId("audit-actor").map((n) => n.textContent);
    expect(actors).toContain("kambaleushi@gmail.com");
    expect(actors).toContain("softwaredevelopper01@gmail.com");

    // Timestamps render in tabular form (non-empty)
    const stamps = screen.getAllByTestId("audit-timestamp");
    expect(stamps.length).toBe(5);
    stamps.forEach((s) => expect(s.textContent?.trim().length ?? 0).toBeGreaterThan(0));

    // Saved view names from details JSON appear
    expect(screen.getAllByText("Pending verification").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Refunded this month").length).toBeGreaterThan(0);
    expect(screen.getByText("Failed last 7 days")).toBeInTheDocument();
  });
});
