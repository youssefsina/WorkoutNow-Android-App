// Saves a slice of a Zustand store to the SQLite settings table, debounced, so in-progress work
// (the Train flow, an unfinished workout) survives the app being closed or killed.
// `flushAll()` writes pending changes at once; the root layout calls it when the app goes to the background.
import type { StoreApi } from "zustand";
import { repos } from "@/db";

const pending = new Set<() => Promise<void>>();

export function persistSlice<S, P>(
  store: StoreApi<S>,
  key: string,
  pick: (s: S) => P,
  { delay = 400, enabled = () => true }: { delay?: number; enabled?: (s: S) => boolean } = {}
) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last = "";
  const write = async () => {
    if (timer) clearTimeout(timer);
    timer = null;
    pending.delete(write);
    const s = store.getState();
    if (!enabled(s)) return;
    const value = pick(s);
    const json = JSON.stringify(value);
    if (json === last) return;
    last = json;
    await repos().settings.set(key, value);
  };
  const unsubscribe = store.subscribe((s) => {
    if (!enabled(s)) return;
    if (JSON.stringify(pick(s)) === last) return;
    pending.add(write);
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void write().catch(() => {}), delay);
  });
  return {
    flush: write,
    /** Marks a value as already stored (after hydrating), so it isn't written back. */
    markSaved: (value: P) => {
      last = JSON.stringify(value);
    },
    unsubscribe,
  };
}

export async function flushAll() {
  await Promise.all([...pending].map((w) => w().catch(() => {})));
}
