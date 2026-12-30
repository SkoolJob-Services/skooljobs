import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Bell, Bookmark, Search } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import TeacherJobRow from "../../components/TeacherJobRow";
import SearchSelect from "../../components/ui/SearchSelect";
import { TeacherPageHeader } from "../../features/teacher/nav/TeacherPageHeader";
import { TeacherTabs } from "../../features/teacher/nav/TeacherTabs";
import { filterJobs } from "../../features/teacher/nav/menuItems";
import { toOptions } from "../../lib/selectOptions";
import styles from "./styles/TeacherAllJobs.module.css";

const HISTORY_YEARS = 2;

const appliedOn = (date) =>
  date
    ? `Applied ${new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
    : "Applied";

/** All Jobs, with the Recommended, Saved and Applied lists as tabs (?tab=…). ?q= is the search text. */
const TeacherAllJobs = () => {
  const navigate = useNavigate();
  const {
    allJobs = [],
    recommendedJobs = [],
    appliedJobs,
    savedJobs,
    selectedResume,
    jobsLoading,
    handleApply,
    handleSave,
  } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("q") || "";

  const setParam = (name, value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  const [jobFilter, setJobFilter] = useState({ subject: "", type: "" });
  const [notifPrefs, setNotifPrefs] = useState({
    enabled: true, subjects: [], jobTitles: [], newInput: "",
  });

  const [historySince] = useState(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - HISTORY_YEARS);
    return date;
  });
  const appliedHistory = appliedJobs.filter((j) => j.appliedDate && new Date(j.appliedDate) >= historySince);

  const lists = { all: allJobs, recommended: recommendedJobs, saved: savedJobs, applied: appliedHistory };
  const tabs = [
    { id: "all", label: "All", count: allJobs.length },
    { id: "recommended", label: "Recommended", count: recommendedJobs.length },
    { id: "saved", label: "Saved", count: savedJobs.length },
    { id: "applied", label: "Applied", count: appliedHistory.length },
  ];
  const requested = searchParams.get("tab");
  const tab = lists[requested] ? requested : "all";
  const list = lists[tab];

  const optionsOf = (field) => toOptions([...new Set(list.map((j) => j[field]).filter(Boolean))]);
  const subjectOptions = [...new Set(allJobs.map((j) => j.skill).filter(Boolean))];
  const jobs = filterJobs(list, { query, ...jobFilter });

  const changeTab = (id) => {
    // Another tab has other subjects and types: a filter it doesn't have would hide everything.
    setJobFilter({ subject: "", type: "" });
    setParam("tab", id === "all" ? "" : id);
  };

  const isIn = (jobs_, job) => jobs_.some((item) => String(item.id) === String(job.id));

  const emptyMessage = () => {
    if (jobsLoading && tab !== "applied") return <p className={styles.emptyMessage}>Loading jobs…</p>;
    if (list.length > 0) return <p className={styles.emptyMessage}>No jobs match your search or filter.</p>;
    if (tab === "saved") {
      return (
        <div className={styles.emptyState}>
          <Bookmark size={40} className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyTitle}>No saved jobs yet</h2>
          <p>Click Save on a job to keep it here and apply later.</p>
          <Button type="button" variant="filled" onClick={() => changeTab("all")}>
            Explore All Jobs
          </Button>
        </div>
      );
    }
    if (tab === "applied") {
      return (
        <p className={styles.emptyMessage}>You haven&apos;t applied for a job in the last {HISTORY_YEARS} years.</p>
      );
    }
    if (tab === "recommended") return <p className={styles.emptyMessage}>No recommendations for this resume yet.</p>;
    return <p className={styles.emptyMessage}>There are no open jobs right now.</p>;
  };

  return (
    <div className={styles.page}>
      <TeacherPageHeader group="Workspace" title="All Jobs" />

      <section className={styles.section}>
        <TeacherTabs tabs={tabs} active={tab} onChange={changeTab} label="Job lists" />

        {(tab === "all" || tab === "recommended") && (
          <div className={styles.resumeBar}>
            {selectedResume ? (
              <p>
                Recommended uses your resume{" "}
                <strong>{selectedResume.title || selectedResume.name || "Resume"}</strong>
                {selectedResume.skill && `, skill focus ${selectedResume.skill}`}
              </p>
            ) : (
              <p>Add a resume to get recommendations that fit it better.</p>
            )}
            <Button
              type="button"
              variant="outlined"
              onClick={() => navigate(selectedResume ? "/teacher/resume" : "/teacher/profile?section=resume")}
            >
              {selectedResume ? "Change resume" : "Add resume"}
            </Button>
          </div>
        )}

        {tab === "applied" && (
          <p className={styles.hint}>Your job applications from the past {HISTORY_YEARS} years.</p>
        )}

        <div className={styles.filterRow}>
          <label className={styles.searchBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setParam("q", event.target.value)}
              placeholder="Search school, city, subject"
              aria-label="Search school, city, subject"
            />
          </label>
          <SearchSelect
            value={jobFilter.subject}
            onChange={(v) => setJobFilter((p) => ({ ...p, subject: v }))}
            placeholder="All Subjects"
            options={optionsOf("skill")}
            className={styles.filterSelect}
            clearable
          />
          <SearchSelect
            value={jobFilter.type}
            onChange={(v) => setJobFilter((p) => ({ ...p, type: v }))}
            placeholder="All Types"
            options={optionsOf("type")}
            className={styles.filterSelect}
            clearable
          />
        </div>

        <div className={styles.jobList}>
          {jobs.length === 0
            ? emptyMessage()
            : jobs.map((job) =>
                tab === "applied" ? (
                  <TeacherJobRow key={job.applicationId || job.id} job={job} note={appliedOn(job.appliedDate)}>
                    <span className={styles.appliedBadge}>{job.status}</span>
                    <Button type="button" variant="outlined" onClick={() => navigate(`/teacher/jobs/${job.id}`)}>
                      View
                    </Button>
                  </TeacherJobRow>
                ) : (
                  <TeacherJobRow
                    key={job.id}
                    job={job}
                    isApplied={isIn(appliedJobs, job)}
                    isSaved={isIn(savedJobs, job)}
                    onApply={handleApply}
                    onSave={handleSave}
                  />
                ),
              )}
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.notifHeaderRow}>
          <span className={styles.notifIconBadge}><Bell size={19} /></span>
          <div>
            <h2 className={styles.notifTitle}>Job Notification Preferences</h2>
            <p className={styles.notifSubtext}>Get notified when similar jobs are posted.</p>
          </div>
        </div>
        <label className={styles.enableRow}>
          <input type="checkbox" checked={notifPrefs.enabled} onChange={(e) => setNotifPrefs((p) => ({ ...p, enabled: e.target.checked }))} className={styles.enableCheckbox} />
          <span className={styles.enableLabel}>Enable job notifications</span>
        </label>
        {notifPrefs.enabled && (
          <div className={styles.prefsWrap}>
            <div>
              <p className={styles.fieldLabel}>Notify me for these subjects</p>
              <div className={styles.subjectPillRow}>
                {subjectOptions.map((s) => {
                  const active = notifPrefs.subjects.includes(s);
                  return (
                    <button key={s} type="button"
                      onClick={() => setNotifPrefs((p) => ({ ...p, subjects: active ? p.subjects.filter((x) => x !== s) : [...p.subjects, s] }))}
                      className={active ? styles.subjectPillActive : styles.subjectPill}>
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className={styles.fieldLabel}>Custom job title alerts</p>
              <input
                value={notifPrefs.newInput}
                onChange={(e) =>
                  setNotifPrefs((p) => ({
                    ...p,
                    newInput: e.target.value,
                  }))
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" && notifPrefs.newInput.trim()) {
                    setNotifPrefs((p) => ({
                      ...p,
                      jobTitles: [...p.jobTitles, p.newInput.trim()],
                      newInput: "",
                    }));
                  }
                }}
                placeholder="e.g. Science Teacher (press Enter)"
                className={styles.jobTitleInput}
              />
              {notifPrefs.jobTitles.length > 0 && (
                <div className={styles.titleTagRow}>
                  {notifPrefs.jobTitles.map((title) => (
                    <span key={title} className={styles.titleTag}>
                      {title}
                      <button type="button" onClick={() => setNotifPrefs((p) => ({ ...p, jobTitles: p.jobTitles.filter((t) => t !== title) }))} className={styles.titleTagRemove}>×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default TeacherAllJobs;
