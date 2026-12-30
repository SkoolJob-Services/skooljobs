import { describe, expect, it } from "vitest";
import { MAX_SHOWN, toItem, withAllRead, withBroadcasts, without, withPushed, withRead } from "./notificationList";

const item = (id, read = false) => ({ id, message: `m${id}`, date: "2026-12-30T10:00:00Z", read });

describe("notification list", () => {
  it("reads the service's JSON", () => {
    expect(toItem({ id: 7, message: "Hi", msgType: "INFO", status: "READ", createdAt: "2026-12-30T10:00:00Z" })).toEqual({
      id: "7", message: "Hi", msgType: "INFO", date: "2026-12-30T10:00:00Z", read: true,
    });
    expect(toItem({ id: "8", status: "UNREAD" }).read).toBe(false);
  });
  it("puts a pushed one on top, once", () => {
    const state = withPushed({ items: [item("1", true)], unread: 0 }, item("2"));
    expect(state.items.map((n) => n.id)).toEqual(["2", "1"]);
    expect(state.unread).toBe(1);
    expect(withPushed(state, item("2"))).toBe(state);
  });
  it("shows a limited number but counts all unread", () => {
    const items = Array.from({ length: MAX_SHOWN }, (_, i) => item(String(i)));
    const state = withPushed({ items, unread: 80 }, item("new"));
    expect(state.items).toHaveLength(MAX_SHOWN);
    expect(state.unread).toBe(81);
  });
  it("counts reading and clearing once", () => {
    const start = { items: [item("1"), item("2"), item("3", true)], unread: 2 };
    expect(withRead(withRead(start, "1"), "1").unread).toBe(1);
    expect(without(start, "1").unread).toBe(1);
    expect(without(start, "3").unread).toBe(2);
    expect(withAllRead(start).unread).toBe(0);
  });
  it("keeps each waiting broadcast once", () => {
    expect(withBroadcasts([{ id: "a" }], [{ id: "a" }, { id: "b" }]).map((b) => b.id)).toEqual(["a", "b"]);
  });
});
