import { useOutletContext, useSearchParams } from "react-router-dom";
import { Calendar, Clock, MapPin, Phone, Video } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { TeacherPageHeader } from "../../features/teacher/nav/TeacherPageHeader";
import { TeacherTabs } from "../../features/teacher/nav/TeacherTabs";
import { buildInterviewCards, isUpcomingInterview } from "../../lib/teacherInterviews";
import styles from "./styles/TeacherInterviews.module.css";
import { showError, showSuccess } from "../../features/notifications/messages";

const MODES = {
  Online: { label: "Online", icon: Video, className: styles.modeOnline },
  "In-Person": { label: "In-Person", icon: MapPin, className: styles.modeInPerson },
  Telephonic: { label: "Telephonic", icon: Phone, className: styles.modePhone },
};

const STATUS_CLASS = { Completed: styles.statusCompleted, Cancelled: styles.statusCancelled };

const inviteText = (iv) =>
  [
    `Interview for ${iv.role || "Teacher"} at ${iv.school || "School"}`,
    `Date: ${iv.date} at ${iv.time}`,
    `Mode: ${iv.mode}${iv.mode === "Online" && iv.platform ? ` (${iv.platform})` : ""}`,
    iv.mode === "Online" && iv.link && `Link: ${iv.link}`,
    iv.mode === "In-Person" && iv.location && `Location: ${iv.location}`,
  ]
    .filter(Boolean)
    .join("\n");

/** Interviews from the application service (POST /applications/interviews/search, loaded by TeacherLayout). */
const TeacherInterviews = () => {
  const { myInterviews = [], appliedJobs = [], allJobs = [], applicationsStatus } = useOutletContext();
  const interviews = buildInterviewCards(myInterviews, [...allJobs, ...appliedJobs]);
  const lists = {
    all: interviews,
    upcoming: interviews.filter(isUpcomingInterview),
    past: interviews.filter((iv) => !isUpcomingInterview(iv)),
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab = lists[requested] ? requested : "upcoming";

  const copyDetails = async (iv) => {
    try {
      await navigator.clipboard.writeText(inviteText(iv));
      showSuccess("Interview invitation details copied to clipboard!");
    } catch (error) {
      console.error("Copying the interview details failed:", error);
      showError("Couldn't copy the interview details. Please try again.");
    }
  };

  const emptyMessage =
    applicationsStatus === "loading"
      ? "Loading your interviews…"
      : applicationsStatus === "error"
        ? "Couldn't load your interviews. Please try again later."
        : tab === "all"
          ? "No interviews yet. Schools schedule them here when they shortlist you."
          : `No ${tab} interviews.`;

  return (
    <div className={styles.page}>
      <TeacherPageHeader
        group="Track"
        title="Interviews"
        description="Track your scheduled interviews and communicate with recruiters."
      />
      <section className={styles.section}>
        <TeacherTabs
          tabs={[
            { id: "all", label: "All", count: lists.all.length },
            { id: "upcoming", label: "Upcoming", count: lists.upcoming.length },
            { id: "past", label: "Past", count: lists.past.length },
          ]}
          active={tab}
          onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
          label="Interviews"
        />

        {lists[tab].length === 0 ? (
          <p className={styles.emptyState}>{emptyMessage}</p>
        ) : (
          lists[tab].map((iv) => {
            const mode = MODES[iv.mode];
            const ModeIcon = mode.icon;
            const showLink = iv.mode === "Online" && iv.link;
            const showLocation = iv.mode === "In-Person" && iv.location;
            return (
              <article key={iv.id} className={styles.card}>
                <div className={styles.cardTop}>
                  <div className={styles.cardInfo}>
                    <h2 className={styles.jobTitle}>{iv.role}</h2>
                    <p className={styles.schoolName}>{iv.school || "School"}</p>
                    <div className={styles.metaRow}>
                      <span className={styles.metaItem}>
                        <Calendar size={14} aria-hidden="true" /> {iv.date}
                      </span>
                      <span className={styles.metaItem}>
                        <Clock size={14} aria-hidden="true" /> {iv.time}
                        {iv.duration && ` · ${iv.duration}`}
                      </span>
                      <span className={`${styles.mode} ${mode.className}`}>
                        <ModeIcon size={14} aria-hidden="true" /> {mode.label}
                      </span>
                    </div>
                  </div>
                  <div className={styles.statusCol}>
                    <span className={`${styles.status} ${STATUS_CLASS[iv.status] || ""}`}>{iv.status}</span>
                    {iv.round && <span className={styles.round}>{iv.round}</span>}
                  </div>
                </div>

                {(iv.notes || showLink || showLocation) && (
                  <div className={styles.notes}>
                    {iv.notes && (
                      <p>
                        <strong>Recruiter notes:</strong> {iv.notes}
                      </p>
                    )}
                    {showLink && (
                      <p>
                        <strong>Meeting link:</strong>{" "}
                        <a href={iv.link} target="_blank" rel="noopener noreferrer">
                          {iv.link}
                        </a>
                      </p>
                    )}
                    {showLocation && (
                      <p>
                        <strong>Location:</strong> {iv.location}
                      </p>
                    )}
                  </div>
                )}

                {isUpcomingInterview(iv) && (
                  <div className={styles.actions}>
                    <Button type="button" variant="outlined" onClick={() => void copyDetails(iv)}>
                      Copy Invite Details
                    </Button>
                    {showLink && (
                      <Button
                        type="button"
                        variant="filled"
                        onClick={() => window.open(iv.link, "_blank", "noopener,noreferrer")}
                      >
                        Join meeting
                      </Button>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
};

export default TeacherInterviews;
