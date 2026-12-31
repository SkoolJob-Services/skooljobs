import { useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Button } from "@cloudstrytech/ui-components";
import { Bookmark, Calendar, Send } from "lucide-react";
import TeacherJobRow from "../../components/TeacherJobRow";
import { missingProfileItems } from "../../features/teacher/ownTeacherProfile";
import { formatRelativeTime } from "../../lib/teacherdata";
import { buildInterviewCards, isUpcomingInterview } from "../../lib/teacherInterviews";
import styles from "../../components/portal/Dashboard.module.css";

const RECOMMENDED_SHOWN = 3;
const ACTIVITIES_SHOWN = 4;
const MISSING_SHOWN = 4;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** "2 interviews are coming up and 1 school has shortlisted you." */
const summaryText = (upcoming, shortlisted) => {
  const parts = [
    upcoming > 0 && plural(upcoming, "interview is coming up", "interviews are coming up"),
    shortlisted > 0 && plural(shortlisted, "school has shortlisted you", "schools have shortlisted you"),
  ].filter(Boolean);
  return parts.length ? `${parts.join(" and ")}.` : "Find your next teaching opportunity today.";
};

const interviewPlace = (iv) => {
  if (iv.mode === "Online") return iv.platform ? `Online · ${iv.platform}` : "Online";
  if (iv.mode === "In-Person") return iv.location ? `In-Person · ${iv.location}` : "In-Person";
  return "Telephonic";
};

const TeacherHome = () => {
  const navigate = useNavigate();
  const {
    appliedJobs,
    savedJobs,
    activities,
    displayName,
    recommendedJobs,
    handleApply,
    handleSave,
    teacherProfile,
    profileCompletion,
    profileStatus,
    refreshTeacherProfile,
    jobsLoading,
    myInterviews = [],
    allJobs = [],
  } = useOutletContext();

  // Same interviews as the Interviews page: scheduled by the school, from the
  // application service (TeacherLayout's myInterviews).
  const upcomingInterviews = useMemo(
    () => buildInterviewCards(myInterviews, [...allJobs, ...appliedJobs]).filter(isUpcomingInterview),
    [myInterviews, allJobs, appliedJobs],
  );
  const nextInterview = upcomingInterviews[0];
  const shortlisted = appliedJobs.filter((job) => job.applicationStatus === "shortlisted").length;

  // "This week" counted from when the dashboard opened (render must not read the clock).
  const [openedAt] = useState(() => Date.now());
  const weekAgo = openedAt - 7 * 24 * 60 * 60 * 1000;
  const sentThisWeek = appliedJobs.filter(
    (job) => job.appliedDate && new Date(job.appliedDate).getTime() >= weekAgo,
  ).length;
  const savedCategories = new Set(savedJobs.map((job) => job.skill).filter(Boolean)).size;
  const missing = missingProfileItems(teacherProfile);
  const isIn = (jobs, job) => jobs.some((item) => String(item.id) === String(job.id));

  const metrics = [
    {
      label: "Applications Sent",
      value: appliedJobs.length,
      note: `${sentThisWeek} sent this week`,
      path: "/teacher/applications",
      icon: Send,
      color: styles.green,
    },
    {
      label: "Interviews Scheduled",
      value: upcomingInterviews.length,
      note: nextInterview ? `Next: ${nextInterview.date}, ${nextInterview.time}` : "None scheduled yet",
      path: "/teacher/interviews",
      icon: Calendar,
      color: styles.blue,
    },
    {
      label: "Saved Jobs",
      value: savedJobs.length,
      note:
        savedJobs.length === 0
          ? "Save jobs to compare later"
          : `Across ${plural(savedCategories, "category", "categories")}`,
      path: "/teacher/all-jobs?tab=saved",
      icon: Bookmark,
      color: styles.amber,
    },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.welcome}>
        <div className={styles.welcomeText}>
          <h1 className={styles.welcomeTitle}>Welcome back, {displayName.split(/\s+/)[0]}</h1>
          <p>{summaryText(upcomingInterviews.length, shortlisted)}</p>
          {profileStatus === "missing" && (
            <p className={styles.profileNotice}>
              Your teacher profile is still being set up.{" "}
              <button type="button" onClick={refreshTeacherProfile}>
                Check again
              </button>
            </p>
          )}
          {profileStatus === "error" && (
            <p className={styles.profileNotice}>
              Your profile couldn&apos;t be loaded.{" "}
              <button type="button" onClick={refreshTeacherProfile}>
                Try again
              </button>
            </p>
          )}
        </div>
        <div className={styles.strength}>
          <div>
            <p className={styles.strengthLabel}>Profile Strength</p>
            <p className={styles.strengthValue}>{profileCompletion}%</p>
          </div>
          {profileCompletion < 100 && (
            <button type="button" className={styles.strengthButton} onClick={() => navigate("/teacher/profile")}>
              Complete profile
            </button>
          )}
        </div>
      </section>

      <div className={styles.metrics}>
        {metrics.map(({ label, value, note, path, icon: Icon, color }) => (
          <button key={label} type="button" onClick={() => navigate(path)} className={`${styles.metric} ${color}`}>
            <span className={styles.metricTop}>
              <span className={styles.metricLabel}>{label}</span>
              <span className={styles.metricIcon}>
                <Icon size={18} aria-hidden="true" />
              </span>
            </span>
            <span className={styles.metricValue}>{value}</span>
            <span className={styles.metricNote}>{note}</span>
          </button>
        ))}
      </div>

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>Recommended Jobs</h2>
          <button
            type="button"
            className={styles.viewAll}
            onClick={() => navigate("/teacher/all-jobs?tab=recommended")}
          >
            View all
          </button>
        </div>
        {jobsLoading ? (
          <p className={styles.empty}>Loading jobs…</p>
        ) : recommendedJobs.length === 0 ? (
          <p className={styles.empty}>
            No recommended jobs found. Update your profile skills to match listings.
          </p>
        ) : (
          recommendedJobs
            .slice(0, RECOMMENDED_SHOWN)
            .map((job) => (
              <TeacherJobRow
                key={job.id}
                job={job}
                isApplied={isIn(appliedJobs, job)}
                isSaved={isIn(savedJobs, job)}
                onApply={handleApply}
                onSave={handleSave}
              />
            ))
        )}
      </section>

      <section className={`${styles.panel} ${styles.interview}`}>
        <div className={styles.interviewText}>
          <h2 className={styles.panelTitleSm}>Upcoming Interview</h2>
          {nextInterview ? (
            <>
              <p className={styles.interviewRole}>
                {nextInterview.role}
                {nextInterview.school && ` @ ${nextInterview.school}`}
              </p>
              <p>
                {[`${nextInterview.date}, ${nextInterview.time}`, nextInterview.duration, interviewPlace(nextInterview), nextInterview.round]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {upcomingInterviews.length > 1 && <p>+{upcomingInterviews.length - 1} more upcoming</p>}
            </>
          ) : (
            <p>No upcoming interviews. Schools will schedule them here when they shortlist you.</p>
          )}
        </div>
        <div className={styles.interviewActions}>
          <Button type="button" variant="outlined" onClick={() => navigate("/teacher/interviews")}>
            View Interview Details
          </Button>
          {nextInterview?.mode === "Online" && nextInterview.link && (
            <Button
              type="button"
              variant="filled"
              onClick={() => window.open(nextInterview.link, "_blank", "noopener,noreferrer")}
            >
              Join meeting
            </Button>
          )}
        </div>
      </section>

      <div className={missing.length > 0 ? styles.twoPanels : undefined}>
        {missing.length > 0 && (
          <section className={styles.panel}>
            <h2 className={styles.panelTitleSm}>Complete Your Profile</h2>
            <ul className={styles.lines}>
              {missing.slice(0, MISSING_SHOWN).map((item) => (
                <li key={item.label} className={styles.line}>
                  <span>{item.label}</span>
                  <button
                    type="button"
                    className={styles.viewAll}
                    aria-label={item.label}
                    onClick={() => navigate(`/teacher/profile?section=${item.section}`)}
                  >
                    Add
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitleSm}>Recent Activity</h2>
            <button type="button" className={styles.viewAll} onClick={() => navigate("/teacher/activity")}>
              View all
            </button>
          </div>
          {activities.length === 0 ? (
            <p className={styles.empty}>Your applications, saved jobs and profile updates will show here.</p>
          ) : (
            <ul className={styles.lines}>
              {activities.slice(0, ACTIVITIES_SHOWN).map((activity, index) => (
                <li key={`${activity.message}-${index}`} className={styles.line}>
                  <span>{activity.message}</span>
                  <span className={styles.time}>{formatRelativeTime(activity.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default TeacherHome;
