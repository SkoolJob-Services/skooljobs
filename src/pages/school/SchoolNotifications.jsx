import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Bell } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { formatRelativeTime } from "../../lib/teacherdata";
import styles from "./styles/SchoolPages.module.css";

/** The bell's list as a page: the same notifications, read marks and "clear". */
const SchoolNotifications = () => {
  const { notifications: center } = useOutletContext();
  const { items, unread, status } = center;
  const [tab, setTab] = useState("all");
  const shown = tab === "unread" ? items.filter((n) => !n.read) : items;

  const content = () => {
    if (shown.length > 0) {
      return (
        <div className={styles.list}>
          {shown.map((n) => (
            <div key={n.id} className={`${styles.notice} ${n.read ? "" : styles.noticeUnread}`}>
              <div className={styles.noticeText}>
                <p className={styles.noticeMessage}>{n.message}</p>
                <p className={styles.noticeTime}>{formatRelativeTime(n.date)}</p>
              </div>
              {!n.read && (
                <button type="button" className={styles.textButton} onClick={() => center.markRead(n.id)}>
                  Mark read
                </button>
              )}
              <button type="button" className={styles.textButton} onClick={() => center.clear(n.id)}>
                Clear
              </button>
            </div>
          ))}
        </div>
      );
    }
    if (status === "loading") return <p className={styles.message}>Loading notifications…</p>;
    if (status === "error") {
      return (
        <p className={styles.message} role="alert">
          Your notifications couldn&apos;t be loaded.{" "}
          <Button type="button" variant="text" onClick={center.reload}>
            Try again
          </Button>
        </p>
      );
    }
    return (
      <div className={styles.emptyState}>
        <Bell size={40} className={styles.emptyIcon} aria-hidden="true" />
        <p>{tab === "unread" ? "No unread notifications." : "No notifications."}</p>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Notifications" description="News about your jobs, applicants and interviews.">
        {items.length > 0 && (
          <>
            <Button type="button" variant="outlined" onClick={center.markAllRead} disabled={unread === 0}>
              Mark all read
            </Button>
            <Button type="button" variant="outlined" onClick={center.clearAll}>
              Clear all
            </Button>
          </>
        )}
      </PageHeader>
      <section className={styles.section}>
        <PageTabs
          tabs={[
            { id: "all", label: "All", count: items.length },
            { id: "unread", label: "Unread", count: items.filter((n) => !n.read).length },
          ]}
          active={tab}
          onChange={setTab}
          label="Notifications"
        />
        {content()}
      </section>
    </div>
  );
};

export default SchoolNotifications;
