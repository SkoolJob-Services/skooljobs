import { useNavigate, useOutletContext } from "react-router-dom";
import { PageHeader } from "../../components/portal/PageHeader";
import dashboard from "../../components/portal/Dashboard.module.css";
import { APPLICANT_STAGES } from "../../features/school/applicantStage";
import { INTERVIEW_STATUS_OPTIONS, JOB_STATUS_OPTIONS } from "../../lib/statusOptions";
import styles from "./styles/SchoolPages.module.css";

const JOBS_SHOWN = 8;

const byStatus = (items, options) =>
  options.map(({ value, label }) => ({ label, value: items.filter((item) => item.status === value).length }));

function Bars({ title, rows, empty }) {
  const most = Math.max(...rows.map((row) => row.value), 1);
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {rows.length === 0 ? (
        <p className={styles.message}>{empty}</p>
      ) : (
        <div className={styles.bars}>
          {rows.map((row) => (
            <div key={row.key || row.label}>
              <div className={styles.barHead}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </div>
              <div className={styles.barTrack}>
                <div className={styles.barFill} style={{ width: `${(row.value / most) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Numbers of the school's own jobs, applicants and interviews, counted from what the services return. */
const SchoolAnalytics = () => {
  const navigate = useNavigate();
  const { jobs, applicants, interviews } = useOutletContext();
  const count = (items, ...statuses) => items.filter((item) => statuses.includes(item.status)).length;
  const inStage = (stage) => applicants.filter((a) => a.stage === stage).length;

  const metrics = [
    { label: "Posted Jobs", value: count(jobs, "Active", "Scheduled"), note: "Live on the job board", path: "/school/manage-jobs?status=Active", tone: dashboard.blue },
    { label: "Sent to SkoolJobs", value: count(jobs, "Pending Approval"), note: "Awaiting platform review", path: "/school/manage-jobs", tone: dashboard.amber },
    { label: "Approved", value: count(jobs, "Approved"), note: "Ready, needs your Publish", path: "/school/manage-jobs", tone: dashboard.green },
    { label: "Saved Candidates", value: applicants.filter((a) => a.saved).length, note: "Manually saved candidates", path: "/school/all-applicants?saved=1", tone: dashboard.amber },
    { label: "Shortlisted", value: inStage("Shortlisted"), note: "Shortlisted for interview", path: "/school/all-applicants?status=Shortlisted", tone: dashboard.green },
    { label: "Offered", value: inStage("Offered"), note: "Marked as selected", path: "/school/all-applicants?status=Offered", tone: dashboard.green },
  ];

  const perJob = jobs
    .map((job) => ({ key: job.id, label: job.title, value: applicants.filter((a) => a.jobId === job.id).length }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, JOBS_SHOWN);

  return (
    <div className={styles.page}>
      <PageHeader title="Analytics" description="Your hiring activity across jobs, candidates and interviews." />
      <div className={dashboard.metrics}>
        {metrics.map(({ label, value, note, path, tone }) => (
          <button key={label} type="button" onClick={() => navigate(path)} className={`${dashboard.metric} ${tone}`}>
            <span className={dashboard.metricLabel}>{label}</span>
            <span className={dashboard.metricValue}>{value}</span>
            <span className={dashboard.metricNote}>{note}</span>
          </button>
        ))}
      </div>
      <div className={styles.twoSections}>
        <Bars title="Applicants by status" rows={APPLICANT_STAGES.map((stage) => ({ label: stage, value: inStage(stage) }))} />
        <Bars title="Applicants by job" rows={perJob} empty="No applicants yet." />
        <Bars title="Jobs by status" rows={byStatus(jobs, JOB_STATUS_OPTIONS)} />
        <Bars title="Interviews by status" rows={byStatus(interviews, INTERVIEW_STATUS_OPTIONS)} />
      </div>
    </div>
  );
};

export default SchoolAnalytics;
