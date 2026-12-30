import { useNavigate } from "react-router-dom";
import { Button } from "@cloudstrytech/ui-components";
import styles from "./styles/TeacherJobRow.module.css";

const initialsOf = (name) =>
  String(name || "")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("") || "S";

/**
 * One job as a row: school initials, role, school and city, details, then badges and buttons.
 * A click on the row opens the job. `note`: replaces the details line (e.g. the applied date);
 * `children`: replaces the match, Save and Apply part.
 */
const TeacherJobRow = ({ job, isApplied, isSaved, onApply, onSave, note, children }) => {
  const navigate = useNavigate();
  const open = () => navigate(`/teacher/jobs/${job.id}`);
  const details = [job.type, job.skill].filter(Boolean);

  return (
    <div
      className={styles.row}
      onClick={(event) => {
        if (!event.target.closest("button, a, .cst-btn")) open();
      }}
    >
      <span className={styles.badge} aria-hidden="true">
        {initialsOf(job.school)}
      </span>
      <div className={styles.info}>
        <h3 className={styles.role}>
          <button type="button" onClick={open}>
            {job.role || job.title || "Job"}
          </button>
        </h3>
        <p className={styles.meta}>{[job.school, job.location].filter(Boolean).join(", ") || "—"}</p>
        {note ? (
          <p className={styles.details}>{note}</p>
        ) : (
          <p className={styles.details}>
            {details.join(" · ")}
            {job.salary && (
              <>
                {details.length > 0 && " · "}
                <strong>{job.salary}</strong>
              </>
            )}
          </p>
        )}
      </div>
      <div className={styles.actions}>
        {children || (
          <>
            {job.match != null && <span className={styles.match}>{job.match}% Match</span>}
            <Button type="button" variant="outlined" onClick={() => onSave(job)}>
              {isSaved ? "Saved" : "Save"}
            </Button>
            <Button
              type="button"
              variant="filled"
              onClick={() => onApply(job)}
              disabled={isApplied}
              title={isApplied ? "You have already applied for this job" : undefined}
            >
              {isApplied ? "Applied" : "Apply"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

export default TeacherJobRow;
