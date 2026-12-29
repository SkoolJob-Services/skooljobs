import { useEffect, useState } from "react";
import { Button } from "@cloudstrytech/ui-components";
import { getApplicationHistory } from "../../services/applicationService";
import styles from "./styles/Applications.module.css";

const EVENT_LABELS = {
  APPLIED: "Teacher applied",
  SHARED_WITH_SCHOOL: "Shortlisted by SkoolJobs and shared with the school",
  REJECTED_BY_ADMIN: "Rejected by SkoolJobs",
  SHORTLISTED: "Shortlisted by the school",
  REJECTED_BY_SCHOOL: "Rejected by the school",
  HIRED: "Selected by the school",
  BACK_TO_NOT_REVIEWED: "Put back to not reviewed by the school",
  WITHDRAWN: "Withdrawn by the teacher",
  INTERVIEW_SCHEDULED: "Interview scheduled",
  INTERVIEW_UPDATED: "Interview changed",
  INTERVIEW_CONFIRMED: "Interview confirmed",
  INTERVIEW_COMPLETED: "Interview completed",
  INTERVIEW_CANCELLED: "Interview cancelled",
};
const BAD = new Set(["REJECTED_BY_ADMIN", "REJECTED_BY_SCHOOL", "WITHDRAWN", "INTERVIEW_CANCELLED"]);

const when = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
const interviewText = (iv) =>
  iv ? [iv.round, iv.scheduled_date, iv.scheduled_time, iv.mode, iv.interviewer && `with ${iv.interviewer}`].filter(Boolean).join(" · ") : "";

/** Everything that happened to an application, oldest first. `version` changes when it should be read again. */
export function ApplicationTimeline({ applicationId, version }) {
  const [state, setState] = useState({ events: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getApplicationHistory(applicationId)
      .then(({ data }) => !cancelled && setState({ events: data?.data || [], failed: false }))
      .catch((error) => {
        console.error("Failed to load the application's history:", error);
        if (!cancelled) setState((prev) => ({ ...prev, failed: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [applicationId, version, attempt]);

  return (
    <div className={styles.panel}>
      <p className={styles.title}>What happened so far</p>
      {state.failed && (
        <p className={styles.muted} role="alert">
          Couldn&apos;t load the history.{" "}
          <Button variant="text" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </p>
      )}
      {!state.events && !state.failed && <p className={styles.muted}>Loading…</p>}
      <ol className={styles.timeline}>
        {(state.events || []).map((e, i) => (
          <li key={`${e.event_type}-${e.occurred_at}-${i}`} className={BAD.has(e.event_type) ? styles.eventBad : styles.event}>
            <strong>{EVENT_LABELS[e.event_type] || e.event_type}</strong>
            <span className={styles.muted}>{when(e.occurred_at)}</span>
            {interviewText(e.interview) && <span className={styles.eventText}>{interviewText(e.interview)}</span>}
            {e.note && (
              <span className={styles.eventText}>
                {BAD.has(e.event_type) ? "Reason" : "Note"}: {e.note}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
