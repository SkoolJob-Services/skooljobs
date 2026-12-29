import { EmptyValue } from "../../components/EmptyValue";
import styles from "./ReadOnlyFields.module.css";

/** Labels with their saved values, for a profile section that isn't being edited. */
export function ReadOnlyGrid({ children }) {
  return <dl className={styles.grid}>{children}</dl>;
}

const SPANS = { 2: styles.span2, 3: styles.span3, 4: styles.span4 };

/** One value; an empty one shows "Not provided". `span`: columns it takes on a wide screen (1–4). */
export function ReadOnlyField({ label, span = 1, children }) {
  return (
    <div className={SPANS[span]}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{children || <EmptyValue />}</dd>
    </div>
  );
}

/** Several values as tags. */
export function ReadOnlyTags({ items }) {
  return items.length === 0 ? (
    <EmptyValue />
  ) : (
    <span className={styles.tags}>
      {items.map((item) => (
        <span key={item} className={styles.tag}>
          {item}
        </span>
      ))}
    </span>
  );
}
