import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Megaphone } from "lucide-react";
import styles from "./BroadcastDialog.module.css";

/**
 * A broadcast on top of the whole app: only "I have read this" closes it. Several come one after
 * the other. Not the library's Dialog: browsers let a second Escape close that one.
 */
export function BroadcastDialog({ broadcasts, onAcknowledge }) {
  const broadcast = broadcasts[0];
  const buttonRef = useRef(null);
  const isOpen = Boolean(broadcast);

  // The page behind can't be clicked, focused or read out while a broadcast is open.
  useEffect(() => {
    const app = document.getElementById("root");
    if (!isOpen || !app) return undefined;
    const before = document.activeElement;
    app.inert = true;
    return () => {
      app.inert = false;
      if (before instanceof HTMLElement) before.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (broadcast) buttonRef.current?.focus();
  }, [broadcast]);

  if (!broadcast) return null;

  return createPortal(
    <div className={styles.backdrop}>
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="broadcast-title"
        aria-describedby="broadcast-message"
      >
        <span className={styles.icon} aria-hidden="true">
          <Megaphone size={22} />
        </span>
        <h2 id="broadcast-title" className={styles.title}>
          Important message
        </h2>
        <p id="broadcast-message" className={styles.message}>
          {broadcast.message}
        </p>
        <div className={styles.footer}>
          <span className={styles.more}>
            {broadcasts.length > 1 && `${broadcasts.length - 1} more to read`}
          </span>
          <button
            ref={buttonRef}
            type="button"
            className={styles.button}
            onClick={() => onAcknowledge(broadcast.id)}
          >
            I have read this
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
