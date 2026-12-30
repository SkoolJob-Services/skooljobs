/**
 * `npm run dev:mock` only: the async-notification service in this browser. Nothing sends messages
 * there; to see some, put them in localStorage under "skooljobs_mock_notifications":
 *   { "notifications": [{ "id": "1", "message": "…", "status": "UNREAD", "createdAt": "2026-12-30T10:00:00Z" }],
 *     "broadcasts": [{ "id": "b1", "message": "…" }] }
 */
const KEY = "skooljobs_mock_notifications";

const load = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { notifications: stored.notifications || [], broadcasts: stored.broadcasts || [] };
  } catch {
    return { notifications: [], broadcasts: [] };
  }
};
const save = (store) => localStorage.setItem(KEY, JSON.stringify(store));
const unreadOf = (store) => store.notifications.filter((n) => n.status === "UNREAD").length;

const accepted = () => ({ data: { commandId: crypto.randomUUID(), status: "ACCEPTED" } });

const change = ({ ids, all }, from, status) => {
  const store = load();
  store.notifications = store.notifications.map((n) => {
    if (!from.includes(n.status) || !(all || ids?.includes(n.id))) return n;
    return { ...n, status };
  });
  save(store);
  return accepted();
};

export const mockNotificationService = {
  search: async ({ statuses = ["UNREAD", "READ"], page = 1, limit = 20 } = {}) => {
    const store = load();
    const found = store.notifications
      .filter((n) => statuses.includes(n.status))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return {
      data: { data: found.slice((page - 1) * limit, page * limit), total: found.length, unread: unreadOf(store), page, limit },
    };
  },
  read: async (selection) => change(selection, ["UNREAD"], "READ"),
  archive: async (selection) => change(selection, ["UNREAD", "READ"], "ARCHIVED"),
  pendingBroadcasts: async () => ({ data: { data: load().broadcasts } }),
  acknowledge: async (id) => {
    const store = load();
    save({ ...store, broadcasts: store.broadcasts.filter((b) => b.id !== id) });
    return accepted();
  },
};
