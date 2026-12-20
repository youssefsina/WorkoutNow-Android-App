import { backoffMs } from "@/db/repositories/syncQueue";
import { clock } from "@/lib/clock";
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

describe("sync queue", () => {
  it("records every local write atomically with the data", async () => {
    const { repos } = await freshRepos();
    await repos.sessions.save(sampleSession());
    await repos.favorites.add({ id: "Push_Up", name: "Push-Up" });
    await repos.weights.set("2026-12-20", 80);
    expect((await repos.syncQueue.all()).map((e) => [e.entity, e.op])).toEqual([
      ["session", "upsert"],
      ["favorite", "upsert"],
      ["weight", "upsert"],
    ]);
  });

  it("rolls back the data write if queueing fails", async () => {
    const { db, repos } = await freshRepos();
    await db.execAsync("DROP TABLE sync_queue");
    await expect(repos.weights.set("2026-12-20", 80)).rejects.toThrow();
    expect(await db.getFirstAsync("SELECT * FROM weights")).toBeNull();
  });

  it("coalesces repeated writes to one entry with the latest state", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-20", 80);
    await repos.weights.set("2026-12-20", 79.5);
    const all = await repos.syncQueue.all();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ payload: { date: "2026-12-20", kg: 79.5 }, rev: 2 });
  });

  it("acknowledges an upload and stamps synced_at", async () => {
    const { db, repos } = await freshRepos();
    await repos.weights.set("2026-12-20", 80);
    const [entry] = await repos.syncQueue.due();
    await repos.syncQueue.ack(entry);
    expect(await repos.syncQueue.count()).toBe(0);
    expect((await db.getFirstAsync<{ synced_at: string }>("SELECT synced_at FROM weights"))!.synced_at).toBe(fc.now());
  });

  it("keeps a newer write that happened while an upload was in flight", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-20", 80);
    const [inFlight] = await repos.syncQueue.due();
    await repos.weights.set("2026-12-20", 79);
    await repos.syncQueue.ack(inFlight);
    expect(await repos.syncQueue.all()).toEqual([expect.objectContaining({ rev: 2, payload: { date: "2026-12-20", kg: 79 } })]);
  });

  it("backs off failed uploads exponentially", async () => {
    const { repos } = await freshRepos();
    await repos.weights.set("2026-12-20", 80);
    const [entry] = await repos.syncQueue.due();
    await repos.syncQueue.fail(entry, "HTTP 503");
    expect(await repos.syncQueue.due()).toEqual([]);
    fc.tick(backoffMs(1));
    const [retry] = await repos.syncQueue.due();
    expect(retry).toMatchObject({ attempts: 1, lastError: "HTTP 503" });
    expect(backoffMs(1)).toBe(30_000);
    expect(backoffMs(2)).toBe(60_000);
    expect(backoffMs(50)).toBe(6 * 60 * 60 * 1000);
  });
});
