import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Briefcase } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import TeacherJobRow from "../../components/TeacherJobRow";
import { TeacherPageHeader } from "../../features/teacher/nav/TeacherPageHeader";
import { TeacherTabs } from "../../features/teacher/nav/TeacherTabs";
import { APPLICATION_TABS, applicationsInTab } from "../../features/teacher/nav/menuItems";
import styles from "./styles/TeacherApplications.module.css";
import { showSuccess } from "../../features/notifications/messages";

const STATUS_CLASS = {
  "Under Review": styles.statusWaiting,
  Shortlisted: styles.statusGood,
  Selected: styles.statusGood,
  Rejected: styles.statusRejected,
  Withdrawn: styles.statusWithdrawn,
};

// Only an open application can be withdrawn.
const CLOSED = ["Selected", "Rejected", "Withdrawn"];

const appliedOn = (job) =>
  [
    job.type,
    job.appliedDate &&
      `Applied ${new Date(job.appliedDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`,
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * The teacher's applications from the application service (TeacherLayout loads them:
 * POST /applications/search with teacher_user_id), one tab per status (?status=…).
 * Withdraw is POST /applications/withdraw.
 */
const TeacherApplications = () => {
  const navigate = useNavigate();
  const { applicationJobs, applicationsStatus, refreshApplications, handleWithdraw } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("status");
  const tab = APPLICATION_TABS.some((t) => t.id === requested) ? requested : "all";
  const shown = applicationsInTab(applicationJobs, tab);

  const withdraw = async (job) => {
    const role = job.role || job.title;
    if (!window.confirm(`Are you sure you want to withdraw your application for "${role}" at ${job.school || "this school"}?`)) {
      return;
    }
    if (await handleWithdraw(job)) showSuccess("Application withdrawn.");
  };

  const content = () => {
    if (applicationsStatus === "loading" && applicationJobs.length === 0) {
      return <p className={styles.message}>Loading your applications…</p>;
    }
    if (applicationJobs.length === 0) {
      return applicationsStatus === "error" ? null : (
        <div className={styles.emptyState}>
          <Briefcase size={40} className={styles.emptyIcon} aria-hidden="true" />
          <p>You haven&apos;t submitted any job applications yet.</p>
          <Button type="button" variant="filled" onClick={() => navigate("/teacher/all-jobs")}>
            Find Teaching Jobs
          </Button>
        </div>
      );
    }
    if (shown.length === 0) return <p className={styles.message}>No applications with this status.</p>;
    return (
      <div className={styles.list}>
        {shown.map((job) => (
          <TeacherJobRow key={job.applicationId || job.id} job={job} note={appliedOn(job)}>
            <span className={`${styles.status} ${STATUS_CLASS[job.status] || ""}`}>{job.status}</span>
            <Button type="button" variant="outlined" onClick={() => navigate(`/teacher/jobs/${job.id}`)}>
              View Job
            </Button>
            {!CLOSED.includes(job.status) && (
              <Button type="button" variant="outlined" onClick={() => withdraw(job)}>
                Withdraw
              </Button>
            )}
          </TeacherJobRow>
        ))}
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <TeacherPageHeader
        group="Track"
        title="My Applications"
        description="Monitor your job application history and current status."
      />
      <section className={styles.section}>
        <TeacherTabs
          tabs={APPLICATION_TABS.map((t) => ({ ...t, count: applicationsInTab(applicationJobs, t.id).length }))}
          active={tab}
          onChange={(id) => setSearchParams(id === "all" ? {} : { status: id }, { replace: true })}
          label="Application status"
        />
        {applicationsStatus === "error" && (
          <p className={styles.message} role="alert">
            Couldn&apos;t load your applications.{" "}
            <Button type="button" variant="text" onClick={() => refreshApplications()}>
              Try again
            </Button>
          </p>
        )}
        {content()}
      </section>
    </div>
  );
};

export default TeacherApplications;
