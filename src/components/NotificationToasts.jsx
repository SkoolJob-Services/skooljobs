import { useEffect } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { dismissMessage, useMessages } from "../features/notifications/messages";
import styles from "./styles/NotificationToasts.module.css";

const AUTO_DISMISS_MS = 10000;

// AsyncMsgType of the async-notification service; anything else is shown as INFO.
const TYPES = {
  SUCCESS: { className: styles.success, Icon: CircleCheck },
  ERROR: { className: styles.error, Icon: CircleAlert },
  WARNING: { className: styles.warning, Icon: TriangleAlert },
  INFO: { className: styles.info, Icon: Info },
};

const Toast = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const type = String(toast.msgType).toUpperCase();
  const { className, Icon } = TYPES[type] || TYPES.INFO;

  return (
    <div className={`${styles.toast} ${className}`} role={type === "ERROR" ? "alert" : "status"}>
      <Icon size={16} className={styles.icon} aria-hidden="true" />
      <p className={styles.message}>{toast.message}</p>
      <button
        type="button"
        className={styles.closeButton}
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss message"
      >
        <X size={14} />
      </button>
    </div>
  );
};

/** The app's short messages: inline at the bottom right, coloured by type, gone after 10 seconds. */
const NotificationToasts = () => {
  const messages = useMessages();

  // In <body>, so that a dialog neither covers nor blocks them.
  return createPortal(
    <div className={styles.container} aria-live="polite">
      {messages.map((message) => (
        <Toast key={message.id} toast={message} onDismiss={dismissMessage} />
      ))}
    </div>,
    document.body,
  );
};

export default NotificationToasts;
