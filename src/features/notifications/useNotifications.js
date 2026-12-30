import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { mockApiEnabled } from "../../api";
import {
  acknowledgeBroadcast,
  archiveNotifications,
  listPendingBroadcasts,
  markNotificationsRead,
  searchNotifications,
} from "../../services/notificationService";
import { connect, disconnect } from "../../services/websocketservice";
import { showPushed } from "./messages";
import { MAX_SHOWN, toItem, withAllRead, withBroadcasts, without, withPushed, withRead } from "./notificationList";

const EMPTY = { items: [], unread: 0 };

/**
 * The signed-in user's notifications, by notifyType of the async-notification service:
 *   MESSAGE       an inline message at the bottom right for 10 seconds (NotificationToasts), not stored
 *   NOTIFICATION  the bell: stored on the server as unread, read or archived ("clear")
 *   BROADCAST     a dialog the user has to acknowledge (BroadcastDialog)
 *
 * `onMessage(notification)`: sees each pushed message first; true = handled, nothing is shown.
 */
export function useNotifications(userId, { onMessage } = {}) {
  const [list, setList] = useState(EMPTY);
  const [status, setStatus] = useState("loading");
  const [broadcasts, setBroadcasts] = useState([]);

  // Acknowledged here; the service may not have saved it yet when the list is loaded again.
  const acknowledged = useRef(new Set());

  const load = useCallback(async () => {
    const [found, pending] = await Promise.allSettled([
      searchNotifications({ limit: MAX_SHOWN }),
      listPendingBroadcasts(),
    ]);
    if (found.status === "fulfilled") {
      setList({ items: (found.value.data?.data || []).map(toItem), unread: found.value.data?.unread || 0 });
      setStatus("ready");
    } else {
      console.error("Failed to load notifications:", found.reason);
      setStatus("error");
    }
    if (pending.status === "fulfilled") {
      const open = (pending.value.data?.data || []).filter((b) => !acknowledged.current.has(b.id));
      setBroadcasts((waiting) => withBroadcasts(waiting, open));
    } else {
      console.error("Failed to load broadcasts:", pending.reason);
    }
  }, []);

  const receive = useEffectEvent((notification) => {
    if (onMessage?.(notification) || !notification?.message) return;
    const message = { ...notification, id: notification.id || crypto.randomUUID() };
    if (message.notifyType === "NOTIFICATION") setList((prev) => withPushed(prev, toItem(message)));
    else if (message.notifyType === "BROADCAST") setBroadcasts((waiting) => withBroadcasts(waiting, [message]));
    else showPushed(message);
  });

  useEffect(() => {
    if (!userId) return undefined;
    // Loaded at the start and again on every (re)connect: what was sent meanwhile is in the database.
    const timer = setTimeout(load, 0);
    if (!mockApiEnabled) connect(userId, { onMessage: (n) => receive(n), onOpen: load });
    return () => {
      clearTimeout(timer);
      if (!mockApiEnabled) disconnect();
    };
  }, [userId, load]);

  const actions = useMemo(() => {
    // Shown at once; when the server refuses, its list is loaded again.
    const change = (update, save) => {
      setList(update);
      save().catch((error) => {
        console.error("Failed to update notifications:", error);
        load();
      });
    };
    return {
      markRead: (id) => change((prev) => withRead(prev, id), () => markNotificationsRead({ ids: [id] })),
      markAllRead: () => change(withAllRead, () => markNotificationsRead({ all: true })),
      clear: (id) => change((prev) => without(prev, id), () => archiveNotifications({ ids: [id] })),
      clearAll: () => change(() => EMPTY, () => archiveNotifications({ all: true })),
      acknowledge: (id) => {
        acknowledged.current.add(id);
        setBroadcasts((waiting) => waiting.filter((b) => b.id !== id));
        // Not accepted: the server offers it again at the next login.
        acknowledgeBroadcast(id).catch((error) => console.error("Failed to acknowledge the broadcast:", error));
      },
      reload: load,
    };
  }, [load]);

  return { broadcasts, items: list.items, unread: list.unread, status, ...actions };
}
