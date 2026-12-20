// Conflict resolution for synced rows: last writer wins, per row.
//
// 1. Later `updatedAt` wins (timestamps are UTC ISO strings set at write time on the device).
// 2. Same instant: higher `rev` wins (the side that saw more edits).
// 3. Still tied: a deletion wins over an edit, so a delete is never resurrected.
// 4. Otherwise both sides already hold the same version.
//
// Row-level LWW suits this data: sessions are written once and rarely edited, favourites and
// weigh-ins are tiny. Device clock skew can let an older edit win; the server will stamp its own
// time on accepted writes in the sync phase to bound that. See README › Sync architecture.

import type { RowMeta } from "@/db/repositories/meta";

export type Resolution = "remote" | "local" | "same";

export function resolveConflict(local: RowMeta | null, remote: RowMeta): Resolution {
  if (!local) return "remote";
  const lt = Date.parse(local.updatedAt);
  const rt = Date.parse(remote.updatedAt);
  if (rt !== lt) return rt > lt ? "remote" : "local";
  if (remote.rev !== local.rev) return remote.rev > local.rev ? "remote" : "local";
  const rd = remote.deletedAt != null;
  const ld = local.deletedAt != null;
  if (rd !== ld) return rd ? "remote" : "local";
  return "same";
}
