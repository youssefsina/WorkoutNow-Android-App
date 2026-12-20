// One sync pass: upload the outbox, then pull and merge server changes.
// Not wired to a backend in Phase 1; see README › Sync architecture.

import type { Repositories } from "@/db/repositories";
import type { FavoriteExercise, LoggedSession } from "@/core/types";
import type { WeightEntry } from "@/db/repositories/weights";
import type { Resolution } from "./conflict";
import type { RemoteChange, SyncTransport } from "./types";

export const SYNC_CURSOR_KEY = "sync_cursor";

export interface SyncReport {
  pushed: number;
  failed: number;
  pulled: number;
  applied: number;
  keptLocal: number;
}

async function apply(repos: Repositories, change: RemoteChange): Promise<Resolution> {
  switch (change.entity) {
    case "session":
      return repos.sessions.applyRemote(change as RemoteChange<LoggedSession>);
    case "favorite":
      return repos.favorites.applyRemote(change as RemoteChange<FavoriteExercise>);
    case "weight":
      return repos.weights.applyRemote(change as RemoteChange<WeightEntry>);
    case "settings":
      await repos.settings.set(change.id, change.payload);
      return "remote";
  }
}

export async function syncOnce(repos: Repositories, transport: SyncTransport, { batchSize = 50 } = {}): Promise<SyncReport> {
  const report: SyncReport = { pushed: 0, failed: 0, pulled: 0, applied: 0, keptLocal: 0 };

  // Push: due entries in batches until the queue is drained or everything left is backing off.
  for (;;) {
    const batch = await repos.syncQueue.due(batchSize);
    if (!batch.length) break;
    let res;
    try {
      res = await transport.push(batch);
    } catch (e) {
      // Offline or server down: back off every entry in the batch and stop pushing for now.
      const msg = e instanceof Error ? e.message : String(e);
      for (const entry of batch) await repos.syncQueue.fail(entry, msg);
      report.failed += batch.length;
      break;
    }
    for (const entry of res.acked) await repos.syncQueue.ack(entry);
    for (const { entry, error } of res.failed) await repos.syncQueue.fail(entry, error);
    report.pushed += res.acked.length;
    report.failed += res.failed.length;
    if (res.acked.length === 0) break;
  }

  // Pull: page through changes since the stored cursor.
  let cursor = await repos.settings.get<string | null>(SYNC_CURSOR_KEY, null);
  for (;;) {
    const page = await transport.pull(cursor);
    for (const change of page.changes) {
      const r = await apply(repos, change);
      report.pulled++;
      if (r === "remote") report.applied++;
      if (r === "local") report.keptLocal++;
    }
    if (!page.cursor || page.cursor === cursor) break;
    cursor = page.cursor;
    await repos.settings.set(SYNC_CURSOR_KEY, cursor);
    if (!page.changes.length) break;
  }

  return report;
}
