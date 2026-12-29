import { formatDate, idOf, pick } from "../../features/admin/teacherFields";
import styles from "../../pages/admin/styles/AdminTeachers.module.css";

/** Everything on the profile, read-only. */
export const TeacherDetails = ({ teacher: t }) => {
  const dob = t.dob ? [t.dob.day, t.dob.month, t.dob.year].filter(Boolean).join("/") : "";
  const facts = [
    ["Teacher ID", idOf(t)],
    ["Date of birth", dob],
    ["Age", t.age],
    ["Nationality", t.nationality],
    ["Additional subjects", (t.additional_subjects || []).join(", ")],
    ["Classes taught", (t.classes_taught || []).join(", ")],
    ["Languages", (t.languages || []).map((l) => `${l.language} (${l.proficiency})`).join(", ")],
    ["Highest qualification", t.highest_qualification_1],
    ["Professional higher qualification", t.highest_qualification_2],
    ["WhatsApp", t.contact?.whatsapp],
    ["Secondary email", pick(t.contact, "secondary_email", "secondaryEmail")],
    [
      "Address",
      [pick(t.address, "full_address", "fullAddress"), t.address?.city, t.address?.state, pick(t.address, "pin_code", "pinCode")]
        .filter(Boolean)
        .join(", "),
    ],
    ["Profile score", pick(t, "profileScore", "profile_score")],
    ["Visible to schools", (pick(t, "isProfileVisible", "is_profile_visible") ?? true) ? "Yes" : "No"],
    ["Verified", pick(t, "profileVerified", "profile_verified") ? "Yes" : "No"],
    ["Joined", formatDate(pick(t, "createdAt", "created_at"))],
    ["Resumes", (t.resumes || []).length],
  ].filter(([, v]) => v !== undefined && v !== null && v !== "");

  return (
    <div className={styles.details}>
      <dl className={styles.facts}>
        {facts.map(([label, value]) => (
          <div key={label} className={styles.fact}>
            <dt>{label}</dt>
            <dd>{String(value)}</dd>
          </div>
        ))}
      </dl>
      {t.summary && <p className={styles.summary}>{t.summary}</p>}

      {(t.qualifications || []).length > 0 && (
        <>
          <p className={styles.groupTitle}>Qualifications</p>
          <ul className={styles.list}>
            {t.qualifications.map((q, i) => (
              <li key={i}>
                <strong>{[q.degree, q.course].filter(Boolean).join(" in ") || q.class_level}</strong>
                {[q.college || q.school_name, q.university, pick(q, "year_passed", "yearPassed"), q.percentage && `${q.percentage}%`]
                  .filter(Boolean)
                  .map((v) => ` · ${v}`)}
              </li>
            ))}
          </ul>
        </>
      )}

      {(t.experiences || []).length > 0 && (
        <>
          <p className={styles.groupTitle}>Experience</p>
          <ul className={styles.list}>
            {t.experiences.map((e, i) => (
              <li key={i}>
                <strong>{pick(e, "post_held", "postHeld")}</strong> at {pick(e, "school_name", "schoolName")}
                {` · ${pick(e, "start_date", "startDate") || "?"} – ${
                  pick(e, "is_current_employer", "isCurrentEmployer") ? "Present" : pick(e, "end_date", "endDate") || "?"
                }`}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};
