import { afterEach, describe, expect, it, vi } from "vitest";

const token = (alg: string) => `${btoa(JSON.stringify({ alg }))}.${btoa(JSON.stringify({ sub: "u1" }))}.x`;

function stubStorage(accessToken: string) {
  const items = new Map([["cst.auth.session", JSON.stringify({ accessToken })]]);
  vi.stubGlobal("sessionStorage", {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  });
}

async function load(useMockApi: boolean) {
  vi.resetModules();
  vi.doMock("../../config/env", () => ({ config: { useMockApi } }));
  return { ...(await import("./localAccounts")), ...(await import("./sessionStore")) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("../../config/env");
});

describe("against the server", () => {
  it("has no demo logins", async () => {
    expect((await load(false)).findLocalAccount("admin@skooljobs.com")).toBeNull();
    expect((await load(true)).findLocalAccount("admin@skooljobs.com")?.role).toBe("ADMIN");
  });

  it("drops a demo session left by dev:mock and keeps a real one", async () => {
    stubStorage(token("none"));
    expect((await load(false)).sessionStore.load()).toBeNull();
    stubStorage(token("none"));
    expect((await load(true)).sessionStore.load()).not.toBeNull();
    stubStorage(token("RS256"));
    expect((await load(false)).sessionStore.load()).not.toBeNull();
  });
});
