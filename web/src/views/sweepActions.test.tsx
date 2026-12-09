import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { httpTransport, setTransport, type Transport } from "../api/client";
import type { Group, SweepResult } from "../api/types";
import SweepView from "./Sweep";

afterEach(() => setTransport(httpTransport));
vi.mock("../components/EChart", async (orig) => ({ ...(await orig<object>()), EChart: () => null }));

const grp = (id: string, status: string): Group => ({ id, kind: "sweep", created_at: 1e9, status, params: { tol: 50 }, result: null });
const sweep = (gid: string, status: SweepResult["status"]): SweepResult => ({ group_id: gid, knob: "clock_period", tol: 50, points: [], status });

function serve(groups: Group[], sweeps: Record<string, SweepResult> = {}) {
  const calls: string[] = [];
  const t: Transport = {
    request: async (method, path) => {
      calls.push(`${method} ${path}`);
      if (path === "/api/groups") return groups;
      const m = /^\/api\/sweeps\/(.+)$/.exec(path);
      if (m) return sweeps[m[1]];
      if (method === "POST" && path.endsWith("/cancel")) return { group_id: path.split("/")[3], cancelling: true };
      if (method === "DELETE") return { deleted: path.split("/")[3], runs: [], changed: [] };
      return [];
    },
  };
  setTransport(t, true);
  return calls;
}

describe("sweep stop and remove", () => {
  it("list: running sweeps offer Stop, finished ones Remove, each behind a confirmation", async () => {
    const calls = serve([grp("g_0002", "running"), grp("g_0001", "cancelled")]);
    render(<SweepView />);
    fireEvent.click(await screen.findByLabelText("Stop sweep g_0002"));
    const dlg = screen.getByRole("alertdialog");
    expect(dlg.textContent).toContain("Finished runs are kept");
    fireEvent.click(within(dlg).getByRole("button", { name: "Stop sweep" }));
    await waitFor(() => expect(calls).toContain("POST /api/groups/g_0002/cancel"));
    expect(screen.getByText("stopped")).toBeTruthy();       // cancelled reads as "stopped"
    fireEvent.click(screen.getByLabelText("Remove sweep g_0001"));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove sweep" }));
    await waitFor(() => expect(calls).toContain("DELETE /api/groups/g_0001"));
  });

  it("detail: Stop sweep while running, Remove sweep once it has ended", async () => {
    const calls = serve([], { g_0003: sweep("g_0003", "running"), g_0004: sweep("g_0004", "cancelled") });
    const { unmount } = render(<SweepView gid="g_0003" />);
    fireEvent.click(await screen.findByRole("button", { name: "Stop sweep" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Stop sweep" }));
    await waitFor(() => expect(calls).toContain("POST /api/groups/g_0003/cancel"));
    expect(await screen.findByRole("button", { name: "Stopping…" })).toBeTruthy();
    unmount();
    render(<SweepView gid="g_0004" />);
    expect(await screen.findByText("stopped before one passed")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop sweep" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Remove sweep" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove sweep" }));
    await waitFor(() => expect(calls).toContain("DELETE /api/groups/g_0004"));
  });
});
