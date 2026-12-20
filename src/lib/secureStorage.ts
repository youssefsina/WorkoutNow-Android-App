// Async key/value storage on the device keychain/keystore (expo-secure-store), shaped like the
// storage adapter Supabase Auth expects (getItem / setItem / removeItem), for when accounts land.
//
// SecureStore values are limited to ~2 KB and keys to [A-Za-z0-9._-]; auth sessions are larger,
// so values are split into chunks under derived keys with a small header holding the count.

import * as SecureStore from "expo-secure-store";

export const CHUNK_SIZE = 1800;
const PREFIX = "wn.";

const safeKey = (key: string) => PREFIX + key.replace(/[^A-Za-z0-9._-]/g, "_");
const chunkKey = (key: string, i: number) => `${safeKey(key)}.${i}`;

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const head = await SecureStore.getItemAsync(safeKey(key));
    if (head == null) return null;
    const n = Number(head);
    if (!Number.isInteger(n) || n < 0) return null;
    const parts: string[] = [];
    for (let i = 0; i < n; i++) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i));
      if (part == null) return null; // partially written value: treat as missing
      parts.push(part);
    }
    return parts.join("");
  },

  async setItem(key: string, value: string): Promise<void> {
    const old = Number((await SecureStore.getItemAsync(safeKey(key))) ?? 0);
    const n = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < n; i++) {
      await SecureStore.setItemAsync(chunkKey(key, i), value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    }
    await SecureStore.setItemAsync(safeKey(key), String(n));
    for (let i = n; i < old; i++) await SecureStore.deleteItemAsync(chunkKey(key, i));
  },

  async removeItem(key: string): Promise<void> {
    const n = Number((await SecureStore.getItemAsync(safeKey(key))) ?? 0);
    await SecureStore.deleteItemAsync(safeKey(key));
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(chunkKey(key, i));
  },
};
