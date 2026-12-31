import styles from "./ListRow.module.css";

// Colours of the workflow statuses (src/lib/statusOptions.js), the same on every school page.
const TONE = {
  Active: styles.good,
  Approved: styles.good,
  Shortlisted: styles.good,
  Selected: styles.good,
  Interview: styles.good,
  Offered: styles.good,
  Confirmed: styles.good,
  Completed: styles.good,
  Accepted: styles.good,
  Verified: styles.good,
  Paid: styles.good,
  Current: styles.good,
  "Pending Approval": styles.waiting,
  Paused: styles.waiting,
  Draft: styles.waiting,
  Pending: styles.waiting,
  Invited: styles.waiting,
  "Waiting for payment": styles.waiting,
  Rejected: styles.bad,
  Cancelled: styles.bad,
  Declined: styles.bad,
  Closed: styles.ended,
  Expired: styles.ended,
  Deactivated: styles.ended,
  "Invitation expired": styles.bad,
  Withdrawn: styles.ended,
  Undone: styles.ended,
};

export function StatusChip({ status }) {
  return <span className={`${styles.chip} ${TONE[status] || ""}`}>{status}</span>;
}

/**
 * One entry of a list: picture, title with its status (one or several), lines of details, buttons (`children`).
 * A click on the row does the same as a click on the title (`onOpen`). `footer`: full width below.
 */
export function ListRow({ avatar, title, status, onOpen, lines = [], footer, children }) {
  return (
    <div
      className={`${styles.row} ${onOpen ? styles.clickable : ""}`}
      onClick={(event) => {
        if (onOpen && !event.target.closest("button, a, input, textarea, .cst-btn, [data-keep]")) onOpen();
      }}
    >
      {avatar}
      <div className={styles.info}>
        <div className={styles.titleRow}>
          <h3 className={styles.title}>
            {onOpen ? (
              <button type="button" onClick={onOpen}>
                {title}
              </button>
            ) : (
              title
            )}
          </h3>
          {[]
            .concat(status || [])
            .map((text) => (
              <StatusChip key={text} status={text} />
            ))}
        </div>
        {lines.filter(Boolean).map((line, index) => (
          <p key={index} className={index === 0 ? styles.meta : styles.details}>
            {line}
          </p>
        ))}
      </div>
      {children && <div className={styles.actions}>{children}</div>}
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
