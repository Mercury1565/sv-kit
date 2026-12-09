import { useState } from "react";
import { api, ApiError } from "../api/client";
import type { Group } from "../api/types";

/**
 * Inline confirmation for removing one batch (sim --all, matrix, sweep) with all its runs and files.
 * The server refuses (409) while any of its runs is queued or running; that message is shown here.
 */
export function RemoveBatchConfirm({ group, runs, what = "batch", onRemoved, onCancel }: { group: Pick<Group, "id" | "name">; runs?: number; what?: string; onRemoved: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteGroup(group.id);
      onRemoved();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : String(e));
    } finally {
      setBusy(false);
    }
  };
  const count = runs === undefined ? "all its runs" : `its ${runs} ${runs === 1 ? "run" : "runs"}`;
  return (
    <div className="remove-confirm" role="alertdialog" aria-label={`Confirm removing the ${what}`}>
      <span>
        Remove {what} <b className="mono">{group.id}</b>
        {group.name ? <> (“{group.name}”)</> : null} with {count} and their files? This cannot be undone.
        <span className="muted"> Other {what === "batch" ? "batches" : `${what}s`} are not affected.</span>
      </span>
      <span className="spacer" />
      <button className="danger" onClick={remove} disabled={busy} autoFocus>
        {busy ? "Removing…" : `Remove ${what}`}
      </button>
      <button onClick={onCancel} disabled={busy}>
        Cancel
      </button>
      {error && (
        <div className="small worse" style={{ flexBasis: "100%" }}>
          Not removed: {error}
        </div>
      )}
    </div>
  );
}

/**
 * Inline confirmation for stopping a running batch. The server kills the tools still running and
 * starts no new runs; runs that already finished are kept, so the batch can still be read or removed.
 */
export function StopBatchConfirm({ group, what = "batch", onStopped, onCancel }: { group: Pick<Group, "id" | "name">; what?: string; onStopped: () => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.cancelGroup(group.id);
      onStopped();
    } catch (e) {
      setError(e instanceof ApiError ? e.detail : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="remove-confirm" role="alertdialog" aria-label={`Confirm stopping the ${what}`}>
      <span>
        Stop {what} <b className="mono">{group.id}</b>
        {group.name ? <> (“{group.name}”)</> : null}? Runs in progress are killed and no new ones start.
        <span className="muted"> Finished runs are kept.</span>
      </span>
      <span className="spacer" />
      <button className="danger" onClick={stop} disabled={busy} autoFocus>
        {busy ? "Stopping…" : `Stop ${what}`}
      </button>
      <button onClick={onCancel} disabled={busy}>
        Keep running
      </button>
      {error && (
        <div className="small worse" style={{ flexBasis: "100%" }}>
          Not stopped: {error}
        </div>
      )}
    </div>
  );
}
