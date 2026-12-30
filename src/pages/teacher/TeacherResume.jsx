import { useNavigate, useOutletContext } from "react-router-dom";
import { FileText } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { TeacherPageHeader } from "../../features/teacher/nav/TeacherPageHeader";
import styles from "./styles/TeacherResume.module.css";

const TeacherResume = () => {
  const navigate = useNavigate();
  const { resumes = [], selectedResume, setSelectedResume, addActivity } = useOutletContext();

  return (
    <div className={styles.page}>
      <TeacherPageHeader
        group="Workspace"
        title="Resume Match Center"
        description="Select a resume to update recommendations."
      >
        <Button type="button" variant="outlined" onClick={() => navigate("/teacher/profile?section=resume")}>
          {resumes.length === 0 ? "Add resume" : "Manage resumes"}
        </Button>
        <Button type="button" variant="filled" onClick={() => navigate("/teacher/all-jobs?tab=recommended")}>
          See recommended jobs
        </Button>
      </TeacherPageHeader>
      <section className={styles.section}>
        {resumes.length === 0 && (
          <p className={styles.subtext}>You have no resume yet. Add one on your profile to get matching jobs.</p>
        )}
        <div className={styles.grid}>
          {resumes.map((resume) => {
            const resumeName = resume.name || resume.title || "Custom Resume";
            const inUse = selectedResume != null && String(selectedResume.id) === String(resume.id);
            const skillFocus = resume.skill || resume.currentJobTitle || "Teaching";

            return (
              <button
                key={resume.id}
                type="button"
                onClick={() => {
                  setSelectedResume(resume);
                  addActivity(`Selected ${resumeName}`);
                }}
                aria-pressed={inUse}
                className={`${styles.resumeCard} ${inUse ? styles.resumeCardInUse : ""}`}
              >
                <div className={styles.cardHeader}>
                  <FileText size={26} />
                  <span className={styles.scoreBadge}>
                    {resume.score || 85}% Score
                  </span>
                </div>

                <h3 className={styles.resumeName}>{resumeName}</h3>

                <p className={styles.skillFocus}>
                  Skill focus: {skillFocus}
                </p>
                {inUse && <p className={styles.inUse}>Used for your recommendations</p>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default TeacherResume;
