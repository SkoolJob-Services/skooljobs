import { beforeEach, describe, expect, it } from "vitest";
import { FLOW_TTL_MS, flowStore } from "./flowStore";

const memory = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
};

describe("saved code step", () => {
  beforeEach(() => memory.clear());

  it("keeps a flow for 30 minutes, then forgets it", () => {
    const now = 1_000_000;
    flowStore.set("pendingInvite", { token: "t1", sessionId: "sess_1" }, now);
    expect(flowStore.get("pendingInvite", now + 60_000)).toEqual({ token: "t1", sessionId: "sess_1" });
    expect(flowStore.get("pendingInvite", now + FLOW_TTL_MS + 1)).toBeNull();
  });

  it("removes a finished flow and leaves the others", () => {
    flowStore.set("pendingInvite", { token: "t1" });
    flowStore.set("pendingLogin", { identifier: "a@b.in", sessionId: "s" });
    flowStore.set("pendingInvite", null);
    expect(flowStore.get("pendingInvite")).toBeNull();
    expect(flowStore.get("pendingLogin")).toEqual({ identifier: "a@b.in", sessionId: "s" });
    flowStore.set("pendingLogin", null);
    expect(memory.size).toBe(0);
  });

  it("ignores broken saved data", () => {
    memory.set("skooljobs.flow", "{not json");
    expect(flowStore.get("pendingLogin")).toBeNull();
  });
});
