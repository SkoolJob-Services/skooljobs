import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { BriefcaseBusiness, Calendar, Star, UserRoundPlus } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { CandidateProfileDrawer } from "../../components/CandidateProfileDrawer";
import { PersonAvatar } from "../../components/PersonAvatar";
import { ListRow } from "../../components/portal/ListRow";
import styles from "../../components/portal/Dashboard.module.css";
import { isOpenInterview } from "../../features/school/nav/schoolMenu";
import { formatDay } from "../../lib/formatDay";
import { schoolProfileCompletion } from "../../lib/schoolProfileCompletion";
import { formatRelativeTime } from "../../lib/teacherdata";
import pages from "./styles/SchoolPages.module.css";

const APPLICANTS_SHOWN = 5;
const INTERVIEWS_SHOWN = 4;
const ACTIVITIES_SHOWN = 4;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const newestFirst = (a, b) => String(b.appliedDate || "").localeCompare(String(a.appliedDate || ""));
const soonestFirst = (a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);

const SchoolHome = () => {
  const navigate = useNavigate();
  const { jobs, applicants, applicationsStatus, interviews, notifications, schoolName, schoolProfile, currentUser } =
    useOutletContext();
  const [profileId, setProfileId] = useState(null);

  const activeJobs = jobs.filter((job) => job.status === "Active").length;
  const waitingJobs = jobs.filter((job) => job.status === "Pending Approval").length;
  const toReview = applicants.filter((a) => a.status === "Not Reviewed");
  const shortlisted = applicants.filter((a) => a.stage === "Shortlisted").length;
  const openInterviews = interviews.filter(isOpenInterview).sort(soonestFirst);
  const latest = [...applicants].sort(newestFirst).slice(0, APPLICANTS_SHOWN);
  const reviewJobs = [...new Set(toReview.map((a) => a.jobTitle).filter(Boolean))];
  const completion = schoolProfileCompletion(schoolProfile);

  const metrics = [
    {
      label: "Active Jobs",
      value: activeJobs,
      note: waitingJobs > 0 ? `${waitingJobs} waiting for approval` : "Live on the job board",
      path: "/school/manage-jobs?status=Active",
      icon: BriefcaseBusiness,
      tone: styles.blue,
    },
    {
      label: "New Applicants",
      value: toReview.length,
      note: "Not reviewed yet",
      path: "/school/all-applicants?status=Applied",
      icon: UserRoundPlus,
      tone: styles.amber,
    },
    {
      label: "Shortlisted",
      value: shortlisted,
      note: "Shortlisted for interview",
      path: "/school/all-applicants?status=Shortlisted",
      icon: Star,
      tone: styles.green,
    },
    {
      label: "Interviews Scheduled",
      value: openInterviews.length,
      note: openInterviews[0] ? `Next: ${formatDay(openInterviews[0].date)}, ${openInterviews[0].time}` : "None scheduled yet",
      path: "/school/interviews",
      icon: Calendar,
      tone: styles.blue,
    },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.welcome}>
        <div className={styles.welcomeText}>
          <h1 className={styles.welcomeTitle}>Welcome back, {schoolName}</h1>
          <p>
            {[schoolProfile?.board, schoolProfile?.address?.city, plural(activeJobs, "active job", "active jobs")]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className={styles.strength}>
          {schoolProfile && !currentUser.isMember && completion < 100 && (
            <>
              <div>
                <p className={styles.strengthLabel}>Profile Completion</p>
                <p className={styles.strengthValue}>{completion}%</p>
              </div>
              <button type="button" className={styles.strengthButton} onClick={() => navigate("/school/profile")}>
                Complete profile
              </button>
            </>
          )}
          <button type="button" className={styles.strengthButton} onClick={() => navigate("/school/post-job")}>
            Post a Job
          </button>
        </div>
      </section>

      {toReview.length > 0 && (
        <section className={`${styles.panel} ${styles.interview}`}>
          <div className={styles.interviewText}>
            <h2 className={styles.panelTitleSm}>
              {plural(toReview.length, "new applicant needs review", "new applicants need review")}
            </h2>
            {reviewJobs.length > 0 && <p>Applied for {reviewJobs.slice(0, 3).join(", ")}.</p>}
          </div>
          <Button
            type="button"
            variant="filled"
            onClick={() => navigate("/school/all-applicants?status=Applied")}
          >
            Review Applicants
          </Button>
        </section>
      )}

      <div className={`${styles.metrics} ${styles.metricsFour}`}>
        {metrics.map(({ label, value, note, path, icon: Icon, tone }) => (
          <button key={label} type="button" onClick={() => navigate(path)} className={`${styles.metric} ${tone}`}>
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
          <h2 className={styles.panelTitle}>Latest Applicants</h2>
          <button type="button" className={styles.viewAll} onClick={() => navigate("/school/all-applicants")}>
            View all
          </button>
        </div>
        {latest.length === 0 ? (
          <p className={styles.empty}>
            {applicationsStatus === "loading"
              ? "Loading applicants…"
              : applicationsStatus === "error"
                ? "The applicants couldn't be loaded. Open Applicants to try again."
                : "No applicants yet. Teachers show here once SkoolJobs has shared them with you."}
          </p>
        ) : (
          latest.map((a) => (
            <ListRow
              key={a.id}
              avatar={<PersonAvatar src={a.avatar} name={a.name} className={pages.avatar} />}
              title={a.name}
              status={a.stage}
              onOpen={() => setProfileId(a.id)}
              lines={[a.jobTitle, a.appliedDate && `Applied ${formatDay(a.appliedDate)}`]}
            >
              <Button type="button" variant="outlined" onClick={() => setProfileId(a.id)}>
                View
              </Button>
            </ListRow>
          ))
        )}
      </section>

      <div className={styles.twoPanels}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitleSm}>Upcoming Interviews</h2>
            <button type="button" className={styles.viewAll} onClick={() => navigate("/school/interviews")}>
              View all
            </button>
          </div>
          {openInterviews.length === 0 ? (
            <p className={styles.empty}>No interviews scheduled.</p>
          ) : (
            <ul className={styles.lines}>
              {openInterviews.slice(0, INTERVIEWS_SHOWN).map((iv) => (
                <li key={iv.id} className={styles.line}>
                  <span>
                    <strong>{iv.candidateName}</strong>
                    <br />
                    {[iv.jobTitle, iv.round, iv.status].filter(Boolean).join(" · ")}
                  </span>
                  <span className={styles.time}>
                    {formatDay(iv.date)}, {iv.time}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitleSm}>Recent Activity</h2>
            <button type="button" className={styles.viewAll} onClick={() => navigate("/school/notifications")}>
              View all
            </button>
          </div>
          {notifications.items.length === 0 ? (
            <p className={styles.empty}>News about your jobs, applicants and interviews will show here.</p>
          ) : (
            <ul className={styles.lines}>
              {notifications.items.slice(0, ACTIVITIES_SHOWN).map((n) => (
                <li key={n.id} className={styles.line}>
                  <span>{n.message}</span>
                  <span className={styles.time}>{formatRelativeTime(n.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <CandidateProfileDrawer applicantId={profileId} onClose={() => setProfileId(null)} />
    </div>
  );
};

export default SchoolHome;
