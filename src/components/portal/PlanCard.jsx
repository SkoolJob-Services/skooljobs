import { daysLeft, ENDS_SOON_DAYS, renewalOf, usageText } from "../../features/billing/billing";
import { formatDay } from "../../lib/formatDay";
import styles from "./PlanCard.module.css";

/** One line under the plan's name: an open request, or until when a paid plan runs. */
function planNote({ entitlements, requests }) {
  const open = requests.find((r) => r.status === "REQUESTED");
  if (open) return { text: `${open.planName}: ${open.paymentReference ? "payment being checked" : "waiting for payment"}` };
  const { validUntil } = entitlements;
  if (!validUntil) return null;
  const left = daysLeft(validUntil);
  const endsSoon = left <= ENDS_SOON_DAYS && !renewalOf(entitlements, requests);
  return { text: `Valid until ${formatDay(validUntil)}`, endsSoon };
}

/**
 * The school's plan and what is used of it, in the side menu ("side") and the phone menu ("phone").
 * `usage`: planUsage() lines. Shown once the plan is loaded.
 */
export function PlanCard({ billing, usage, canChange, variant = "side", onOpen }) {
  if (billing.status !== "ready") return null;
  const { source, planName } = billing.entitlements;
  const note = planNote(billing);
  return (
    <section className={`${styles.card} ${styles[variant]}`} aria-label="Your plan">
      <div className={styles.head}>
        <p className={styles.name} title={planName || undefined}>
          {source === "NONE" ? "No plan" : `${planName} Plan`}
        </p>
        <button type="button" className={styles.button} onClick={onOpen}>
          {canChange && source === "FREE" ? "Upgrade" : "View"}
        </button>
      </div>
      {note && <p className={`${styles.note} ${note.endsSoon ? styles.endsSoon : ""}`}>{note.text}</p>}
      {usage.map((line) => {
        const { label, used, limit, percent, full } = line;
        return (
          <div key={label}>
            <p className={styles.line}>
              <span>{label}</span>
              <strong>{usageText(line, " / ")}</strong>
            </p>
            {limit != null && used != null && (
              <div className={styles.track}>
                <div className={`${styles.fill} ${full ? styles.full : ""}`} style={{ width: `${percent}%` }} />
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
