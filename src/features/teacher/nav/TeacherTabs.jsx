import { useEffect, useRef } from "react";
import styles from "./TeacherTabs.module.css";

/** Tabs at the top of a page's card. `tabs`: [{ id, label, count? }]. They scroll sideways on a phone. */
export function TeacherTabs({ tabs, active, onChange, label }) {
  const rowRef = useRef(null);

  // The chosen tab may be outside the visible part on a phone (opened from a link).
  useEffect(() => {
    const row = rowRef.current;
    const tab = row?.querySelector('[aria-pressed="true"]');
    if (!tab) return;
    if (tab.offsetLeft < row.scrollLeft || tab.offsetLeft + tab.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = tab.offsetLeft - 16;
    }
  }, [active]);

  return (
    <div className={styles.row} ref={rowRef} role="group" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          aria-pressed={tab.id === active}
          onClick={() => onChange(tab.id)}
          className={`${styles.tab} ${tab.id === active ? styles.tabActive : ""}`}
        >
          {tab.label}
          {tab.count != null && ` ${tab.count}`}
        </button>
      ))}
    </div>
  );
}
