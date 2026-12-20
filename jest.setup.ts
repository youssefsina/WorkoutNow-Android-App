// Native modules replaced with in-memory equivalents for Node.
jest.mock("expo-crypto", () => ({ randomUUID: () => require("crypto").randomUUID() }));

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => {
      if (!/^[\w.-]+$/.test(k)) throw new Error(`Invalid SecureStore key ${k}`);
      if (v.length > 2048) throw new Error("SecureStore value too large");
      store.set(k, v);
    }),
    deleteItemAsync: jest.fn(async (k: string) => void store.delete(k)),
  };
});

// Offline guarantee: any network call during a test fails it.
const offlineFetch = jest.fn(() => Promise.reject(new Error("Network access attempted in an offline test")));
(globalThis as { fetch: unknown }).fetch = offlineFetch;
(globalThis as { __offlineFetch?: jest.Mock }).__offlineFetch = offlineFetch;
