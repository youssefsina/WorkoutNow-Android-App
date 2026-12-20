import type { OutboxEntry } from "@/db/repositories";
import { clock } from "@/lib/clock";
import { resolveConflict } from "@/sync/conflict";
import { SYNC_CURSOR_KEY, syncOnce } from "@/sync/engine";
import type { PullResult, RemoteChange, SyncTransport } from "@/sync/types";
import { fakeClock, freshRepos, sampleSession } from "@/test/helpers";

const realNow = clock.now;
let fc: ReturnType<typeof fakeClock>;
beforeEach(() => {
  fc = fakeClock();
  clock.now = fc.now;
});
afterAll(() => {
  clock.now = realNow;
});

const meta = (updatedAt: string, rev = 1, deletedAt: string | null = null) => ({ updatedAt, rev, deletedAt });

describe("resolveConflict", () => {
  it("takes the remote row when there is no local one", () => {
    expect(resolveConflict(null, meta("2026-01-01T00:00:00Z"))).toBe("remote");
  });
  it("prefers the later write", () => {
    expect(resolveConflict(meta("2026-01-02T00:00:00Z"), meta("2026-01-01T00:00:00Z"))).toBe("local");
    expect(resolveConflict(meta("2026-01-01T00:00:00Z"), meta("2026-01-02T00:00:00Z"))).toBe("remote");
  });
  it("breaks a timestamp tie by revision, then by deletion", () => {
    const t = "2026-01-01T00:00:00.000Z";
    expect(resolveConflict(meta(t, 3), meta(t, 2))).toBe("local");
    expect(resolveConflict(meta(t, 2), meta(t, 3))).toBe("remote");
    expect(resolveConflict(meta(t, 2), meta(t, 2, t))).toBe("remote");
    expect(resolveConflict(meta(t, 2, t), meta(t, 2))).toBe("local");
    expect(resolveConflict(meta(t, 2), meta(t, 2))).toBe("same");
  });
  it("compares instants, not strings", () => {
    expect(resolveConflict(meta("2026-01-01T01:00:00.000+01:00"), meta("2026-01-01T00:00:00.500Z"))).toBe("remote");
  });
});

/** In-memory server for engine tests. */
function fakeServer(pages: PullResult[] = [{ changes: [], cursor: null }]) {
  const received: OutboxEntry[] = [];
  const pulls: (string | null)[] = [];
  let i = 0;
  const transport: SyncTransport & { failNext?: string; offline?: boolean } = {
    async push(entries) {
      if (transport.offline) throw new Error("Network request failed");
      received.push(...entries);
      if (transport.failNext) {
        const error = transport.failNext;
        transport.failNext = undefined;
        return { acked: entries.slice(1), failed: [{ entry: entries[0], error }] };
      }
      return { acked: entries, failed: [] };
    },
    async pull(cursor) {
      pulls.push(cursor);
      return pages[i++] ?? { changes: [], cursor };
    },
  };
  return { transport, received, pulls };
}

describe("syncOnce", () => {
  it("uploads the outbox and empties it", async () => {
    const { repos } = await freshRepos();
    await repos.sessions.save(sampleSession());
    await repos.weights.set("2026-12-20", 80);
    const { transport, received } = fakeServer();
    const report = await syncOnce(repos, transport, { batchSize: 1 });
    expect(received.map((e) => e.entity)).toEqual(["session", "weight"]);
    expect(report).toMatchObject({ pushed: 2, failed: 0 });
    expect(await repos.syncQueue.count()).toBe(0);
    expect((await repos.sessions.get(sampleSession().id))!.synced).toBe(true);
  });

  it("keeps everything queued when offline", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-20", 80);
    const { transport } = fakeServer();
    transport.offline = true;
    await expect(syncOnce(repos, { ...transport, pull: async () => Promise.reject(new Error("offline")) })).rejects.toThrow("offline");
    expect(await repos.syncQueue.all()).toEqual([expect.objectContaining({ attempts: 1, lastError: "Network request failed" })]);
    expect(await repos.weights.list()).toEqual([{ date: "2026-12-20", kg: 80 }]);
  });

  it("retries only the entries the server rejected", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-19", 81);
    await repos.weights.set("2026-12-20", 80);
    const { transport } = fakeServer();
    transport.failNext = "validation";
    const report = await syncOnce(repos, transport);
    expect(report).toMatchObject({ pushed: 1, failed: 1 });
    expect((await repos.syncQueue.all()).map((e) => e.entityId)).toEqual(["2026-12-19"]);
  });

  it("merges server changes with last-writer-wins and stores the cursor", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-19", 81); // local, written at 10:00:00
    const remoteNewer: RemoteChange = { entity: "weight", id: "2026-12-18", payload: { date: "2026-12-18", kg: 82 }, meta: meta("2026-12-20T09:00:00.000Z") };
    const remoteOlder: RemoteChange = { entity: "weight", id: "2026-12-19", payload: { date: "2026-12-19", kg: 99 }, meta: meta("2026-12-20T09:59:00.000Z") };
    const remoteFav: RemoteChange = { entity: "favorite", id: "Push_Up", payload: { id: "Push_Up", name: "Push-Up" }, meta: meta("2026-12-20T08:00:00.000Z") };
    const remoteSession: RemoteChange = { entity: "session", id: "r1", payload: sampleSession({ id: "r1" }), meta: meta("2026-12-20T08:00:00.000Z") };
    const { transport, pulls } = fakeServer([
      { changes: [remoteNewer, remoteOlder], cursor: "c1" },
      { changes: [remoteFav, remoteSession], cursor: "c2" },
      { changes: [], cursor: "c2" },
    ]);
    const report = await syncOnce(repos, { ...transport, push: async () => ({ acked: [], failed: [] }) });
    expect(report).toMatchObject({ pulled: 4, applied: 3, keptLocal: 1 });
    expect(pulls).toEqual([null, "c1", "c2"]);
    expect(await repos.settings.get(SYNC_CURSOR_KEY, null)).toBe("c2");
    expect(await repos.weights.list()).toEqual([
      { date: "2026-12-18", kg: 82 },
      { date: "2026-12-19", kg: 81 },
    ]);
    expect(await repos.favorites.has("Push_Up")).toBe(true);
    expect((await repos.sessions.get("r1"))!.exercises).toHaveLength(2);
    // The local winner is still queued for upload; the applied rows are not.
    expect((await repos.syncQueue.all()).map((e) => e.entityId)).toEqual(["2026-12-19"]);
  });

  it("applies a remote deletion that is newer than the local row", async () => {
    const { repos } = await freshRepos();
    await repos.sessions.save(sampleSession());
    const id = sampleSession().id;
    const del: RemoteChange = { entity: "session", id, payload: null, meta: meta("2026-12-20T11:00:00.000Z", 2, "2026-12-20T11:00:00.000Z") };
    await syncOnce(repos, { push: async () => ({ acked: [], failed: [] }), pull: async () => ({ changes: [del], cursor: null }) });
    expect(await repos.sessions.get(id)).toBeNull();
    expect(await repos.syncQueue.count()).toBe(0);
  });
});
