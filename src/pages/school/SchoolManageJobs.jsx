import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { BriefcaseBusiness, Search } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { ListRow } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { showSuccess, showWarning } from "../../features/notifications/messages";
import { useJobStatus } from "../../features/school/useJobStatus";
import { formatDay } from "../../lib/formatDay";
import styles from "./styles/SchoolPages.module.css";

/** The tabs. A job in any other status (draft, waiting for approval, rejected, …) shows under All. */
const TAB_STATUSES = ["Active", "Paused", "Closed"];
const TABS = [{ id: "all", label: "All" }, ...TAB_STATUSES.map((status) => ({ id: status, label: status }))];

const copyLink = async (job) => {
  const link = `${window.location.origin}/public-job/${job.id}`;
  try {
    await navigator.clipboard.writeText(link);
    showSuccess(`Public sharing link copied to clipboard!\n${link}`);
  } catch {
    showWarning(`Couldn't copy. The public link is ${link}`);
  }
};

/** The school's jobs, with tabs for the main statuses (?status=…). Edit, delete and the applicants: on the job's own page. */
const SchoolManageJobs = () => {
  const navigate = useNavigate();
  const { jobs, setJobs, jobsLoading, jobsError, refreshJobs, applicants } = useOutletContext();
  const { saving, setJobStatus } = useJobStatus(setJobs);
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");

  const tab = TAB_STATUSES.includes(searchParams.get("status")) ? searchParams.get("status") : "all";
  const shown = jobs.filter(
    (job) =>
      (tab === "all" || job.status === tab) && (job.title || "").toLowerCase().includes(search.trim().toLowerCase()),
  );

  const publishApprovedJob = (id) =>
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, status: j.requestedStatus || "Active" } : j)));

  const row = (job) => {
    const candidates = applicants.filter((a) => a.jobId === job.id);
    const shortlisted = candidates.filter((a) => a.status === "Shortlisted").length;
    const applied = candidates.length || job.applicants || 0;
    const open = () => navigate(`/school/manage-jobs/${job.id}`);
    return (
      <ListRow
        key={job.id}
        avatar={
          <span className={styles.jobIcon} aria-hidden="true">
            <BriefcaseBusiness size={20} />
          </span>
        }
        title={job.title}
        status={job.status}
        onOpen={open}
        lines={[
          [job.subject, job.employmentType, job.location].filter(Boolean).join(" · "),
          [
            job.salaryRange,
            `${applied} applied`,
            `${shortlisted} shortlisted`,
            job.date && `Posted ${formatDay(job.date)}`,
            `Expiry ${formatDay(job.expiryDate) || "not set"}`,
          ]
            .filter(Boolean)
            .join(" · "),
          job.status === "Rejected" && job.rejectionReason && (
            <span className={styles.rejection}>Reason: {job.rejectionReason}</span>
          ),
        ]}
      >
        {applied > 0 && (
          <Button
            type="button"
            variant="outlined"
            onClick={() => navigate(`/school/all-applicants?job=${encodeURIComponent(job.title)}`)}
          >
            Applicants ({applied})
          </Button>
        )}
        {job.status === "Approved" && (
          <Button type="button" variant="filled" onClick={() => publishApprovedJob(job.id)}>
            Publish Now
          </Button>
        )}
        {job.status === "Active" && (
          <Button type="button" variant="outlined" disabled={saving} onClick={() => void setJobStatus(job, "Paused")}>
            Pause
          </Button>
        )}
        {job.status === "Paused" && (
          <Button type="button" variant="outlined" disabled={saving} onClick={() => void setJobStatus(job, "Active")}>
            Resume
          </Button>
        )}
        {(job.status === "Active" || job.status === "Paused") && (
          <Button type="button" variant="outlined" disabled={saving} onClick={() => void setJobStatus(job, "Closed")}>
            Close
          </Button>
        )}
        <Button type="button" variant="outlined" onClick={() => void copyLink(job)}>
          Copy link
        </Button>
        <Button type="button" variant="outlined" onClick={open}>
          View
        </Button>
      </ListRow>
    );
  };

  const content = () => {
    if (jobs.length === 0 && jobsLoading) return <p className={styles.message}>Loading your jobs…</p>;
    if (jobs.length === 0 && jobsError) {
      return (
        <p className={styles.message} role="alert">
          Couldn&apos;t load your jobs.{" "}
          <Button type="button" variant="text" onClick={refreshJobs}>
            Try again
          </Button>
        </p>
      );
    }
    if (jobs.length === 0) {
      return (
        <div className={styles.emptyState}>
          <BriefcaseBusiness size={40} className={styles.emptyIcon} aria-hidden="true" />
          <p>You haven&apos;t posted a job yet.</p>
          <Button type="button" variant="filled" onClick={() => navigate("/school/post-job")}>
            Post a Job
          </Button>
        </div>
      );
    }
    if (shown.length === 0) return <p className={styles.message}>No jobs found.</p>;
    return <div className={styles.list}>{shown.map(row)}</div>;
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Jobs" description="Manage your vacancies and see how many teachers applied.">
        <Button type="button" variant="filled" onClick={() => navigate("/school/post-job")}>
          Post a Job
        </Button>
      </PageHeader>
      <section className={styles.section}>
        <PageTabs
          tabs={TABS}
          active={tab}
          onChange={(id) => setSearchParams(id === "all" ? {} : { status: id }, { replace: true })}
          label="Job status"
        />
        {jobs.length > 0 && (
          <label className={styles.searchBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search jobs"
              aria-label="Search jobs"
            />
          </label>
        )}
        {content()}
      </section>
    </div>
  );
};

export default SchoolManageJobs;
