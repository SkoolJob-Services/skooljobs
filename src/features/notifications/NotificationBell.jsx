import { useCallback, useState } from "react";
import { Bell, X } from "lucide-react";
import { formatRelativeTime } from "../../lib/teacherdata";
import { useDismiss } from "../../lib/useDismiss";
import styles from "./NotificationBell.module.css";

/**
 * The bell and its list (`center`: useNotifications). A click marks a notification as read; the
 * cross or "Clear all" takes it off the screen (archived on the server, not deleted).
 */
export function NotificationBell({ center }) {
  const { items, unread, status } = center;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.bell}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}
      >
        <Bell aria-hidden="true" />
        {unread > 0 && <span className={styles.badge}>{unread > 99 ? "99+" : unread}</span>}
      </button>

      {open && (
        <div className={styles.panel}>
          <div className={styles.header}>
            <p className={styles.title}>
              Notifications {unread > 0 && <span className={styles.new}>({unread} new)</span>}
            </p>
            <button type="button" className={styles.smallIcon} onClick={close} aria-label="Close notifications">
              <X size={14} />
            </button>
          </div>

          {items.length > 0 && (
            <div className={styles.actions}>
              <button type="button" className={styles.textButton} onClick={center.markAllRead} disabled={unread === 0}>
                Mark all read
              </button>
              <button type="button" className={styles.textButton} onClick={center.clearAll}>
                Clear all
              </button>
            </div>
          )}

          <div className={styles.list}>
            {items.map((n) => (
              <div key={n.id} className={`${styles.item} ${n.read ? "" : styles.itemUnread}`}>
                <span className={styles.dot} aria-hidden="true" />
                <button type="button" className={styles.body} onClick={() => center.markRead(n.id)}>
                  <span className={styles.message}>{n.message}</span>
                  <span className={styles.time}>
                    {formatRelativeTime(n.date)}
                    {!n.read && <span className={styles.srOnly}>, unread</span>}
                  </span>
                </button>
                <button
                  type="button"
                  className={styles.smallIcon}
                  onClick={() => center.clear(n.id)}
                  aria-label="Clear notification"
                >
                  <X size={13} />
                </button>
              </div>
            ))}
            {items.length === 0 && (
              <p className={styles.empty}>
                {status === "loading" ? (
                  "Loading notifications…"
                ) : status === "error" ? (
                  <>
                    Your notifications couldn&apos;t be loaded.{" "}
                    <button type="button" className={styles.textButton} onClick={center.reload}>
                      Try again
                    </button>
                  </>
                ) : (
                  "No notifications"
                )}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
