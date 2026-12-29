import { Fragment, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { FileText, Inbox, Info } from "lucide-react";
import { Button, Input } from "@cloudstrytech/ui-components";
import { mockApiEnabled } from "../../api";
import { ApplicationTimeline } from "../../components/admin/ApplicationTimeline";
import { TeacherApplications } from "../../components/admin/TeacherApplications";
import { TeacherDetails } from "../../components/admin/TeacherDetails";
import { PersonAvatar } from "../../components/PersonAvatar";
import SearchSelect from "../../components/ui/SearchSelect";
import SelectOrOther from "../../components/ui/SelectOrOther";
import {
  ADMIN_STATUS, APPLICATION_TABS, jobOf, messageOf, rejectionReason, statusLabel, useAdminApplications,
} from "../../features/admin/applications";
import { formatDate, fullName, pick } from "../../features/admin/teacherFields";
import { useLists } from "../../features/lists/useLists";
import { toOptions } from "../../lib/selectOptions";
import { documentIdOf, downloadDocument } from "../../services/documentService";
import ui from "../../styles/common.module.css";
import table from "./styles/AdminTeachers.module.css";
import styles from "../../components/admin/styles/Applications.module.css";

const EMPTY_TEXT = {
  review: ["Nothing waiting for review", "When a teacher applies for a job, the application appears here first."],
  school: ["Nothing shared yet", "Applications you shortlist and share with schools are listed here."],
  rejected: ["Nothing rejected", "Applications you reject are listed here with the reason."],
  all: ["No applications yet", "Applications appear here as soon as teachers apply."],
};
const NO_REASON = { choice: "", other: "", error: "" };
const plural = (n) => `${n} application${n === 1 ? "" : "s"}`;

/** The resume sent with the application: its file, or the exported copy of one built in the app. */
function resumeOf(application, teacher) {
  const resume = (teacher?.resumes || []).find((r) => String(pick(r, "resume_id", "resumeId")) === String(application.resume_id));
  if (!resume) return null;
  const stored = pick(resume, "file_url", "fileUrl", "exported_file_url", "exportedFileUrl") || "";
  // The teacher's own value: only a stored document or a web link may be opened.
  const url = documentIdOf(stored) || /^https?:\/\//i.test(stored) ? stored : "";
  return { title: resume.title || "Resume", fileName: pick(resume, "file_name", "fileName") || resume.title || "resume", url };
}

/**
 * Admin → Applications. Every application comes here first: the ADMIN shortlists one or several
 * at a time, which shares them with the schools that posted the jobs, or rejects them with a
 * reason. After that the ADMIN follows here what the school does with each one.
 */
const AdminApplications = () => {
  const { jobs, schools, serverJobsStatus } = useOutletContext();
  const localLogin = serverJobsStatus === "local" && !mockApiEnabled;
  const { applications, teachers, status, refresh, review } = useAdminApplications(!localLogin);
  const lists = useLists("application", { enabled: !localLogin });

  const [tabKey, setTabKey] = useState("review");
  const [filters, setFilters] = useState({ name: "", job: "", school: "" });
  const [selected, setSelected] = useState(() => new Set());
  const [expandedId, setExpandedId] = useState(null);
  // Ids being rejected (the reason is asked first); null when closed.
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState(NO_REASON);
  const rejectRef = useRef(null);
  // "Reject" can be pressed far down the list: bring the question into view.
  useEffect(() => {
    if (rejecting) rejectRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [rejecting]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const tab = APPLICATION_TABS.find((t) => t.key === tabKey);
  const rows = applications.map((a) => {
    const teacher = teachers.get(String(a.teacher_user_id));
    return { ...a, teacher, name: teacher ? fullName(teacher) : "Teacher", job: jobOf(a, jobs, schools) };
  });
  const inTab = rows.filter(tab.match);
  const name = filters.name.trim().toLowerCase();
  const visible = inTab.filter(
    (r) =>
      (!name || r.name.toLowerCase().includes(name)) &&
      (!filters.job || String(r.job_id) === filters.job) &&
      (!filters.school || r.job.schoolName === filters.school),
  );
  const jobOptions = [
    ...new Map(inTab.map((r) => [String(r.job_id), { value: String(r.job_id), label: `${r.job.title} · ${r.job.schoolName}` }])).values(),
  ];
  const schoolOptions = toOptions([...new Set(inTab.map((r) => r.job.schoolName))].sort());

  // Only what is on screen can be decided on: a filter never leaves hidden rows selected.
  const canReview = (r) => r.status === "submitted";
  const reviewable = visible.filter(canReview);
  const chosen = reviewable.filter((r) => selected.has(r.application_id)).map((r) => r.application_id);
  const allChosen = reviewable.length > 0 && chosen.length === reviewable.length;

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const closeReject = () => {
    setRejecting(null);
    setReason(NO_REASON);
  };
  const changeTab = (key) => {
    setTabKey(key);
    setSelected(new Set());
    setExpandedId(null);
    setFilters({ name: "", job: "", school: "" });
    closeReject();
  };

  const decide = async (ids, action, notes) => {
    setBusy(true);
    setNotice(null);
    try {
      const { accepted, refused } = await review(ids, action, notes);
      const done =
        action === "approve"
          ? `${plural(accepted.length)} shortlisted and shared with the school${accepted.length === 1 ? "" : "s"}.`
          : `${plural(accepted.length)} rejected.`;
      const skipped = refused.length ? ` ${plural(refused.length)} not changed: ${refused[0].message}` : "";
      setNotice({ ok: refused.length === 0, text: `${accepted.length ? done : ""}${skipped}`.trim() });
      setSelected(new Set());
      closeReject();
    } catch (error) {
      console.error("Review failed:", error);
      setNotice({ ok: false, text: messageOf(error, "Couldn't save the decision. Please try again.") });
    } finally {
      setBusy(false);
    }
  };

  const share = (ids) => {
    if (window.confirm(`Shortlist ${plural(ids.length)} and share with the school? The school sees the teacher's profile and resume from now on.`)) {
      void decide(ids, "approve");
    }
  };

  const confirmReject = () => {
    const text = (reason.choice === "Other" ? reason.other : reason.choice).trim();
    if (!text) setReason({ ...reason, error: "Choose or type the reason." });
    else void decide(rejecting, "reject", text);
  };

  const openResume = (resume) => {
    const documentId = documentIdOf(resume.url);
    if (!documentId) {
      window.open(resume.url, "_blank", "noopener,noreferrer");
      return;
    }
    downloadDocument(documentId, resume.fileName).catch((error) => {
      console.error("Failed to download the resume:", error);
      setNotice({ ok: false, text: "Couldn't download the resume. Please try again." });
    });
  };

  const reasonOptions = lists.options("rejectionReason");

  return (
    <div className={ui.page}>
      <div className={ui.pageHeader}>
        <div>
          <h2 className={ui.pageTitle}>Applications</h2>
          <p className={ui.pageSubtitle}>
            Teachers&apos; applications come here first. Shortlist one or several to share them with the school that
            posted the job; schools don&apos;t see the others.
          </p>
        </div>
      </div>

      {localLogin && (
        <div className={`${ui.notice} ${ui.noticeInfo}`} role="note">
          <Info size={16} aria-hidden="true" />
          <span>
            You&apos;re logged in with the local admin account, which can&apos;t reach the application service. Log in
            with an ADMIN account (one-time code) to review applications.
          </span>
        </div>
      )}
      {notice && (
        <div className={`${ui.notice} ${notice.ok ? ui.noticeSuccess : ui.noticeWarn}`} role={notice.ok ? "status" : "alert"}>
          <Info size={16} aria-hidden="true" />
          <span>{notice.text}</span>
        </div>
      )}
      {status === "error" && (
        <div className={`${ui.notice} ${ui.noticeError}`} role="alert">
          <Info size={16} aria-hidden="true" />
          <span>
            Couldn&apos;t load the applications.{" "}
            <button type="button" className={ui.linkButton} onClick={refresh}>
              Try again
            </button>
          </span>
        </div>
      )}

      <div className={ui.tabs} role="tablist">
        {APPLICATION_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tabKey}
            className={`${ui.tab} ${t.key === tabKey ? ui.tabActive : ""}`}
            onClick={() => changeTab(t.key)}
          >
            {t.label} ({applications.filter(t.match).length})
          </button>
        ))}
      </div>

      <section className={ui.card}>
        <div className={styles.filters}>
          <Input value={filters.name} onChange={(v) => setFilters((f) => ({ ...f, name: v }))} placeholder="Teacher name" />
          <SearchSelect
            value={filters.job}
            onChange={(v) => setFilters((f) => ({ ...f, job: v }))}
            options={jobOptions}
            placeholder="All jobs"
            clearable
          />
          <SearchSelect
            value={filters.school}
            onChange={(v) => setFilters((f) => ({ ...f, school: v }))}
            options={schoolOptions}
            placeholder="All schools"
            clearable
          />
        </div>

        {chosen.length > 0 && !rejecting && (
          <div className={styles.bulkBar}>
            <span className={styles.bulkCount}>{chosen.length} selected</span>
            <Button variant="filled" onClick={() => share(chosen)} disabled={busy}>
              Shortlist and share with school
            </Button>
            <Button variant="outlined" onClick={() => setRejecting(chosen)} disabled={busy}>
              Reject
            </Button>
          </div>
        )}

        {rejecting && (
          <div className={styles.reject} ref={rejectRef}>
            <p className={styles.title}>Why are you rejecting {plural(rejecting.length)}?</p>
            <SelectOrOther
              value={reason.choice}
              onChange={(choice) => setReason((r) => ({ ...r, choice, error: "" }))}
              placeholder="Select a reason"
              options={reasonOptions.length ? reasonOptions : toOptions(["Other"])}
              otherValue={reason.other}
              onOtherChange={(other) => setReason((r) => ({ ...r, other, error: "" }))}
              otherPlaceholder="Describe the reason"
            />
            {reason.error && (
              <p className={styles.error} role="alert">
                {reason.error}
              </p>
            )}
            <div className={styles.rejectActions}>
              <Button variant="filled" onClick={confirmReject} disabled={busy}>
                Confirm rejection
              </Button>
              <Button variant="text" onClick={closeReject} disabled={busy}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {visible.length === 0 ? (
          <div className={ui.emptyState}>
            <span className={ui.emptyIcon}>
              <Inbox size={20} />
            </span>
            <p className={ui.emptyTitle}>
              {status === "loading" ? "Loading applications…" : inTab.length ? "No match" : EMPTY_TEXT[tabKey][0]}
            </p>
            {status === "ready" && (
              <p className={ui.emptyText}>{inTab.length ? "Try other filters." : EMPTY_TEXT[tabKey][1]}</p>
            )}
          </div>
        ) : (
          <table className={table.table}>
            <thead>
              <tr>
                {reviewable.length > 0 && (
                  <th className={`${table.th} ${styles.checkCell}`}>
                    <input
                      type="checkbox"
                      className="choice-input"
                      aria-label="Select all"
                      checked={allChosen}
                      onChange={() => setSelected(new Set(allChosen ? [] : reviewable.map((r) => r.application_id)))}
                    />
                  </th>
                )}
                <th className={table.th}>Teacher</th>
                <th className={table.th}>Job</th>
                <th className={table.th}>Applied</th>
                <th className={table.th}>Status</th>
                <th className={table.th}>
                  <span className={table.srOnly}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const id = r.application_id;
                const expanded = expandedId === id;
                const resume = expanded ? resumeOf(r, r.teacher) : null;
                return (
                  <Fragment key={id}>
                    <tr className={table.row}>
                      {reviewable.length > 0 && (
                        <td className={`${table.td} ${styles.checkCell}`}>
                          {canReview(r) && (
                            <input
                              type="checkbox"
                              className="choice-input"
                              aria-label={`Select ${r.name}, ${r.job.title}`}
                              checked={selected.has(id)}
                              onChange={() => toggle(id)}
                            />
                          )}
                        </td>
                      )}
                      <td className={table.td} data-label="Teacher">
                        <div className={table.nameCell}>
                          <PersonAvatar src={pick(r.teacher, "profile_photo_url", "profilePhotoUrl")} name={r.name} className={table.avatar} />
                          <span>
                            <strong>{r.name}</strong>
                            <span className={table.sub}>
                              {[r.teacher?.main_subject, r.teacher?.highest_qualification_1].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className={table.td} data-label="Job">
                        {r.job.title}
                        <span className={table.sub}>{[r.job.schoolName, r.job.location].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className={table.td} data-label="Applied">{formatDate(r.applied_date) || "—"}</td>
                      <td className={table.td} data-label="Status">
                        <span className={`${ui.chip} ${ui[ADMIN_STATUS[r.status]?.chip] || ui.chipNeutral}`}>{statusLabel(r.status)}</span>
                        {rejectionReason(r) && <span className={table.sub}>{rejectionReason(r)}</span>}
                      </td>
                      <td className={`${table.td} ${table.tdActions}`}>
                        <button type="button" className={ui.linkButton} onClick={() => setExpandedId(expanded ? null : id)} aria-expanded={expanded}>
                          {expanded ? "Hide" : "View"}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className={table.detailRow}>
                        <td colSpan={reviewable.length > 0 ? 6 : 5}>
                          <div className={styles.detailActions}>
                            {resume?.url ? (
                              <Button variant="outlined" startIcon={<FileText size={16} />} onClick={() => openResume(resume)}>
                                Open resume
                              </Button>
                            ) : (
                              <span className={styles.muted}>
                                {resume
                                  ? "This resume was built in the app and has no file; its contents are in the profile below."
                                  : "The resume sent with this application is no longer on the teacher's profile."}
                              </span>
                            )}
                            {(r.status === "submitted" || r.status === "admin_rejected") && (
                              <Button variant="filled" onClick={() => share([id])} disabled={busy}>
                                Shortlist and share with school
                              </Button>
                            )}
                            {r.status === "submitted" && (
                              <Button variant="outlined" onClick={() => setRejecting([id])} disabled={busy}>
                                Reject
                              </Button>
                            )}
                          </div>
                          <div className={styles.columns}>
                            <ApplicationTimeline applicationId={id} version={`${r.status}|${r.updated_at}`} />
                            <TeacherApplications applications={applications.filter((a) => a.teacher_user_id === r.teacher_user_id)} />
                          </div>
                          {r.teacher ? (
                            <TeacherDetails teacher={r.teacher} />
                          ) : (
                            <p className={styles.muted}>The teacher&apos;s profile couldn&apos;t be loaded.</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};

export default AdminApplications;
