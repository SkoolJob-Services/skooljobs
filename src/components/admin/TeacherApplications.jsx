import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { mockApiEnabled } from "../../api";
import {
  ADMIN_STATUS, jobOf, loadAllApplications, rejectionReason, statusLabel, summarizeApplications,
} from "../../features/admin/applications";
import { formatDate, userIdOf } from "../../features/admin/teacherFields";
import ui from "../../styles/common.module.css";
import styles from "./styles/Applications.module.css";

/**
 * How a teacher's applications went: how many jobs they applied for, where they were selected,
 * and where they were rejected and why. `applications` when the page has them already;
 * otherwise they are loaded for the teacher.
 */
export function TeacherApplications({ teacher, applications }) {
  const { jobs, schools, serverJobsStatus } = useOutletContext();
  const teacherId = applications ? null : userIdOf(teacher);
  const canLoad = serverJobsStatus !== "local" || mockApiEnabled;
  const [loaded, setLoaded] = useState({ list: null, failed: false });

  useEffect(() => {
    if (!teacherId || !canLoad) return undefined;
    let cancelled = false;
    loadAllApplications({ teacher_user_id: String(teacherId) })
      .then((list) => !cancelled && setLoaded({ list, failed: false }))
      .catch((error) => {
        console.error("Failed to load the teacher's applications:", error);
        if (!cancelled) setLoaded({ list: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [teacherId, canLoad]);

  const list = applications || loaded.list;
  if (!list) {
    return (
      <div className={styles.panel}>
        <p className={styles.title}>Job applications</p>
        <p className={styles.muted} role={loaded.failed ? "alert" : undefined}>
          {loaded.failed ? "Couldn't load the applications." : canLoad ? "Loading…" : "Log in with an ADMIN account to see them."}
        </p>
      </div>
    );
  }

  const sum = summarizeApplications(list);
  const figures = [
    ["Applied", sum.applied],
    ["Awaiting review", sum.awaiting],
    ["Shared with schools", sum.shared],
    ["Shortlisted by schools", sum.shortlisted],
    ["Selected", sum.selected],
    ["Rejected", sum.rejected],
    ["Withdrawn", sum.withdrawn],
  ];

  return (
    <div className={styles.panel}>
      <p className={styles.title}>Job applications</p>
      <dl className={styles.figures}>
        {figures.map(([label, value]) => (
          <div key={label} className={styles.figure}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {list.length > 0 && (
        <div className={styles.scroll}>
          <table className={styles.compact}>
            <thead>
              <tr>
                <th>Job</th>
                <th>School</th>
                <th>Applied</th>
                <th>Status</th>
                <th>Reason for rejection</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const job = jobOf(a, jobs, schools);
                return (
                  <tr key={a.application_id}>
                    <td>{job.title}</td>
                    <td>{job.schoolName}</td>
                    <td>{formatDate(a.applied_date) || "—"}</td>
                    <td>
                      <span className={`${ui.chip} ${ui[ADMIN_STATUS[a.status]?.chip] || ui.chipNeutral}`}>
                        {statusLabel(a.status)}
                      </span>
                    </td>
                    <td>{rejectionReason(a) || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
