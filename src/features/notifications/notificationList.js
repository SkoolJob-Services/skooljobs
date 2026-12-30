/** The bell's list in the app: newest first, { id, message, msgType, date, read }. */

/** How many are shown; older ones stay in the database. */
export const MAX_SHOWN = 50;

/** async-notification's JSON (API or socket) → an item of the list. */
export const toItem = (n) => ({
  id: String(n.id),
  message: n.message,
  msgType: n.msgType,
  date: n.createdAt || new Date().toISOString(),
  read: n.status === "READ",
});

/** A pushed notification on top of the list; one already there (loaded meanwhile) stays as it is. */
export const withPushed = (state, item) =>
  state.items.some((n) => n.id === item.id)
    ? state
    : { items: [item, ...state.items].slice(0, MAX_SHOWN), unread: state.unread + 1 };

export const withRead = (state, id) => {
  const wasUnread = state.items.some((n) => n.id === id && !n.read);
  return wasUnread
    ? { items: state.items.map((n) => (n.id === id ? { ...n, read: true } : n)), unread: Math.max(0, state.unread - 1) }
    : state;
};

export const withAllRead = (state) => ({ items: state.items.map((n) => ({ ...n, read: true })), unread: 0 });

export const without = (state, id) => {
  const item = state.items.find((n) => n.id === id);
  if (!item) return state;
  return { items: state.items.filter((n) => n.id !== id), unread: Math.max(0, state.unread - (item.read ? 0 : 1)) };
};

/** Broadcasts waiting for this user; each one once. */
export const withBroadcasts = (waiting, more) => [
  ...waiting,
  ...more.filter((b) => b.id && !waiting.some((w) => w.id === b.id)),
];
