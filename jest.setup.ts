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

// The PDF report: a file system in memory, a printer that keeps the page it was given, and a share sheet.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  const join = (parts: (string | { uri: string })[]) => parts.map((p) => (typeof p === "string" ? p : p.uri)).join("/");
  class File {
    static __files = files;
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split("/").pop()!;
    }
    get exists() {
      return files.has(this.uri);
    }
    base64 = jest.fn(async () => {
      if (!this.uri.startsWith("file:///")) throw new Error(`Not a file: ${this.uri}`);
      return `base64(${this.name})`;
    });
    bytes = async () => files.get(this.uri);
    write = async (content: string) => void files.set(this.uri, content);
    move = async (to: File) => {
      files.set(to.uri, files.get(this.uri)!);
      files.delete(this.uri);
    };
  }
  class Directory {
    static pickDirectoryAsync = jest.fn(async () => new Directory("content://picked"));
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return [...files.keys()].some((k) => k.startsWith(`${this.uri}/`));
    }
    create() {}
    delete() {
      for (const k of files.keys()) if (k.startsWith(`${this.uri}/`)) files.delete(k);
    }
    createFile(name: string) {
      return new File(this, name);
    }
  }
  return { File, Directory, Paths: { cache: new Directory("file:///cache") } };
});

// As in an Android release: an asset is a resource, and only a file once it has been downloaded.
jest.mock("expo-asset", () => {
  class Asset {
    static fromModule = () => new Asset({ name: "logo", type: "png", hash: "1", uri: "assets_logo" }, "assets_logo");
    name: string;
    type: string;
    hash: string;
    uri: string;
    constructor(
      a: { name: string; type: string; hash: string; uri: string },
      public localUri: string | null = null,
    ) {
      this.name = a.name;
      this.type = a.type;
      this.hash = a.hash;
      this.uri = a.uri;
    }
    async downloadAsync() {
      this.localUri ??= `file:///cache/ExponentAsset-${this.hash}.${this.type}`;
      return this;
    }
  }
  return { Asset };
});

jest.mock("expo-print", () => {
  let n = 0;
  return {
    printToFileAsync: jest.fn(async ({ html }: { html: string }) => {
      const uri = `file:///cache/Print/${++n}.pdf`;
      (jest.requireMock("expo-file-system") as { File: { __files: Map<string, string> } }).File.__files.set(uri, html);
      return { uri, numberOfPages: 1 };
    }),
  };
});

jest.mock("expo-sharing", () => ({ shareAsync: jest.fn(async () => {}) }));

// Tests tap faster than a screen can slide in, on purpose. nav.test.ts checks the guard against that.
(require("./src/theme/tokens").motion as { screen: number }).screen = 0;
