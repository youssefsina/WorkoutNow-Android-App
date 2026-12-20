import * as SecureStore from "expo-secure-store";
import { isCloudConfigured } from "@/config/env";
import { secureStorage, CHUNK_SIZE } from "@/lib/secureStorage";
import { dayId, isUuid, newId } from "@/lib/ids";

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;

describe("env", () => {
  it("keeps cloud sync off unless enabled and fully configured", () => {
    expect(isCloudConfigured({ syncEnabled: false, supabaseUrl: "https://x.supabase.co", supabasePublishableKey: "k" })).toBe(false);
    expect(isCloudConfigured({ syncEnabled: true, supabaseUrl: "", supabasePublishableKey: "k" })).toBe(false);
    expect(isCloudConfigured({ syncEnabled: true, supabaseUrl: "http://insecure", supabasePublishableKey: "k" })).toBe(false);
    expect(isCloudConfigured({ syncEnabled: true, supabaseUrl: "https://x.supabase.co", supabasePublishableKey: "k" })).toBe(true);
    expect(isCloudConfigured()).toBe(false);
  });
});

describe("ids", () => {
  it("generates unique v4 UUIDs and day ids", () => {
    const a = newId();
    expect(isUuid(a)).toBe(true);
    expect(newId()).not.toBe(a);
    expect(dayId(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});

describe("secureStorage", () => {
  beforeEach(() => store.clear());

  it("stores small and large values (chunked under SecureStore's size limit)", async () => {
    await secureStorage.setItem("sb-auth-token", "short");
    expect(await secureStorage.getItem("sb-auth-token")).toBe("short");
    const big = "x".repeat(CHUNK_SIZE * 3 + 7);
    await secureStorage.setItem("sb-auth-token", big);
    expect(await secureStorage.getItem("sb-auth-token")).toBe(big);
    expect([...store.keys()].every((k) => /^[\w.-]+$/.test(k))).toBe(true);
  });

  it("cleans up old chunks when a value shrinks, and on remove", async () => {
    await secureStorage.setItem("k", "y".repeat(CHUNK_SIZE * 3));
    await secureStorage.setItem("k", "small");
    expect(store.size).toBe(2);
    await secureStorage.removeItem("k");
    expect(store.size).toBe(0);
    expect(await secureStorage.getItem("k")).toBeNull();
  });

  it("treats a partially written value as missing", async () => {
    await secureStorage.setItem("k", "z".repeat(CHUNK_SIZE * 2));
    store.delete("wn.k.1");
    expect(await secureStorage.getItem("k")).toBeNull();
  });
});
