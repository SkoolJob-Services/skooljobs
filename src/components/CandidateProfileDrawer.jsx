import { useState } from "react";
import { EmptyValue } from "./EmptyValue";
import { useNavigate, useOutletContext } from "react-router-dom";
import {
  Award, Bookmark, Calendar, FileText, X, CheckCircle2, XCircle, User, MapPin,
} from "lucide-react";
import styles from "../pages/school/styles/SchoolAllApplicants.module.css";
import { PersonAvatar } from "./PersonAvatar";
import { Button } from "@cloudstrytech/ui-components";
import SelectOrOther from "./ui/SelectOrOther";
import { useLists } from "../features/lists/useLists";
import { showError } from "../features/notifications/messages";

const applicantStatusChipStyle = {
  "Not Reviewed": { backgroundColor: "#eff6ff", color: "#2563eb" },
  Reviewed: { backgroundColor: "#faf5ff", color: "#9333ea" },
  Applied: { backgroundColor: "#eff6ff", color: "#2563eb" },
  Shortlisted: { backgroundColor: "#f0fdf4", color: "#16a34a" },
  Selected: { backgroundColor: "#ecfdf5", color: "#047857" },
  Rejected: { backgroundColor: "#fef2f2", color: "#ef4444" },
};
const defaultStatusChipStyle = { backgroundColor: "#f1f5f9", color: "#64748b" };

/**
 * Candidate Profile side panel, shared by the School pages (All Applicants,
 * Interviews, Job Detail …): the candidate's details, Shortlist / Save /
 * Reject, View Resume, View Public Profile and Schedule Interview.
 *
 * Props:
 *  - applicantId: id of the applicant to show (null/undefined = closed)
 *  - onClose(): close the panel
 *  - onScheduleInterview(applicant): optional; defaults to opening Interviews
 *
 * Must be rendered inside SchoolLayout (it reads applicants and the status /
 * save actions from the layout's outlet context).
 */
export function CandidateProfileDrawer({ applicantId, onClose, onScheduleInterview }) {
  const navigate = useNavigate();
  const { applicants = [], changeApplicantStatus, handleSaveCandidate } = useOutletContext();
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  // Status shown while a change is being saved (rolled back on error).
  const [pendingStatus, setPendingStatus] = useState(null);
  // Rejecting asks for the reason first: { id, choice, other, error } while it is open.
  const [rejection, setRejection] = useState(null);
  const lists = useLists("application");

  const found =
    applicantId === undefined || applicantId === null
      ? null
      : applicants.find((a) => String(a.id) === String(applicantId)) || null;
  const drawerApplicant =
    found && pendingStatus && pendingStatus.id === found.id
      ? { ...found, status: pendingStatus.status }
      : found;

  const closeDrawer = () => {
    setShowResumeModal(false);
    setShowProfileModal(false);
    setRejection(null);
    onClose?.();
  };

  const handleStatusChange = async (id, status, reason) => {
    setPendingStatus({ id, status });
    try {
      await changeApplicantStatus(id, status, reason);
    } catch (error) {
      showError(error.message);
    } finally {
      setPendingStatus(null);
    }
  };

  const confirmRejection = () => {
    const reason = (rejection.choice === "Other" ? rejection.other : rejection.choice).trim();
    if (!reason) {
      setRejection({ ...rejection, error: "Choose or type the reason." });
      return;
    }
    setRejection(null);
    void handleStatusChange(rejection.id, "Rejected", reason);
  };

  const handleSelect = (applicant) => {
    if (window.confirm(`Mark ${applicant.name} as selected for ${applicant.jobTitle || "this job"}?`)) {
      void handleStatusChange(applicant.id, "Selected");
    }
  };

  const handleSave = (id) => handleSaveCandidate(id);

  // Résumé and profile come only from the applicant's own details, captured from their teacher
  // profile when they applied (candidate.profile). Missing details show as empty: nothing made up.
  const getResumeData = (candidate) => {
    if (!candidate) return null;
    const p = candidate.profile || {};
    return {
      name: p.name || candidate.name || "",
      email: p.email || "",
      phone: p.phone || "",
      summary: p.summary || "",
      qualifications: p.qualifications || [],
      experiences: p.experiences || [],
      achievements: p.achievements || [],
    };
  };

  const resumeData = getResumeData(drawerApplicant);

  const getPublicProfileData = (candidate) => {
    if (!candidate) return null;
    const p = candidate.profile || {};
    const [first = "", ...rest] = (candidate.name || "").split(" ");
    return {
      title: p.title || "",
      firstName: p.firstName || first,
      lastName: p.lastName || rest.join(" "),
      currentJob: p.currentJob || "",
      city: p.city || "",
      age: p.age || "",
      mainSubject: p.mainSubject || candidate.subject || "",
      experience: candidate.experience || "",
      highestDeg: p.highestDegree || candidate.qualification || "",
      university: p.university || "",
      summary: p.summary || "",
      awards: p.achievements || [],
      avatar: candidate.avatar || "",
      fullName: candidate.name || "",
    };
  };

  const publicProfileData = getPublicProfileData(drawerApplicant);

  const scheduleInterview = (applicant) => {
    closeDrawer();
    if (onScheduleInterview) onScheduleInterview(applicant);
    else navigate("/school/interviews");
  };

  return (
    <>
    {/* ── Drawer backdrop ───────────────────────────────────────────────── */}
    {drawerApplicant && (
      <div
        className={styles.drawerBackdrop}
        onClick={closeDrawer}
      />
    )}

    {/* ── Drawer panel ──────────────────────────────────────────────────── */}
    <div className={drawerApplicant ? styles.drawerOpen : styles.drawer}>
      {drawerApplicant && (
        <>
          {/* Drawer header */}
          <div className={styles.drawerHeader}>
            <h3 className={styles.drawerHeaderTitle}>Candidate Profile</h3>
            <button type="button" onClick={closeDrawer} className={styles.drawerCloseBtn}>
              <X size={18} />
            </button>
          </div>

          {/* Drawer content */}
          <div className={styles.drawerContent}>

            {/* Profile card */}
            <div className={styles.profileCard}>
              <span
                className={styles.profileStatusChip}
                style={applicantStatusChipStyle[drawerApplicant.status] || defaultStatusChipStyle}
              >
                {drawerApplicant.status}
              </span>
              <div className={styles.profileHeader}>
                <PersonAvatar src={drawerApplicant.avatar} name={drawerApplicant.name} className={styles.profileAvatar} />
                <div className={styles.profileInfo}>
                  <h4 className={styles.profileName}>{drawerApplicant.name}</h4>
                  <p className={styles.profileJobTitle}>{drawerApplicant.jobTitle}</p>
                  <p className={styles.profileQualification}>{drawerApplicant.qualification}</p>
                </div>
              </div>
            </div>

            {/* Details grid */}
            <div className={styles.detailsGrid}>
              {[
                { label: "Subject", value: drawerApplicant.subject },
                { label: "Experience", value: drawerApplicant.experience },
                { label: "Job Title", value: drawerApplicant.jobTitle },
                { label: "Qualification", value: drawerApplicant.qualification },
              ].map((d) => (
                <div key={d.label} className={styles.detailCard}>
                  <p className={styles.detailLabel}>{d.label}</p>
                  <p className={styles.detailValue}>{d.value}</p>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className={styles.actionsBlock}>
              <p className={styles.actionsLabel}>Actions</p>
              <div className={styles.actionsRow}>
                <button
                  type="button"
                  onClick={() => handleStatusChange(drawerApplicant.id, "Shortlisted")}
                  className={drawerApplicant.status === "Shortlisted" ? styles.actionBtnShortlistActive : `${styles.actionBtn} ${styles.actionBtnShortlist}`}
                >
                  <CheckCircle2 size={16} className={styles.actionBtnIcon} />
                  Shortlist
                </button>

                <button
                  type="button"
                  onClick={() => handleSave(drawerApplicant.id)}
                  className={drawerApplicant.saved ? styles.actionBtnSaveActive : `${styles.actionBtn} ${styles.actionBtnSave}`}
                >
                  <Bookmark size={16} className={drawerApplicant.saved ? styles.saveIconActive : styles.saveIconInactive} />
                  Save for later
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (drawerApplicant.status !== "Rejected") {
                      setRejection({ id: drawerApplicant.id, choice: "", other: "", error: "" });
                    }
                  }}
                  className={drawerApplicant.status === "Rejected" ? styles.actionBtnRejectActive : `${styles.actionBtn} ${styles.actionBtnReject}`}
                >
                  <XCircle size={16} className={styles.actionBtnIcon} />
                  Reject
                </button>
              </div>

              {rejection?.id === drawerApplicant.id && (
                <div className={styles.rejectPanel}>
                  <p className={styles.rejectLabel}>Reason for rejection (shared with SkoolJobs)</p>
                  <SelectOrOther
                    value={rejection.choice}
                    onChange={(choice) => setRejection((r) => ({ ...r, choice, error: "" }))}
                    placeholder="Select a reason"
                    options={
                      lists.options("rejectionReason").length
                        ? lists.options("rejectionReason")
                        : [{ label: "Other", value: "Other" }]
                    }
                    otherValue={rejection.other}
                    onOtherChange={(other) => setRejection((r) => ({ ...r, other, error: "" }))}
                    otherPlaceholder="Describe the reason"
                  />
                  {rejection.error && <p className={styles.rejectError} role="alert">{rejection.error}</p>}
                  <div className={styles.rejectActions}>
                    <Button type="button" variant="filled" onClick={confirmRejection}>Reject</Button>
                    <Button type="button" variant="text" onClick={() => setRejection(null)}>Cancel</Button>
                  </div>
                </div>
              )}
              {drawerApplicant.rejectionReason && (
                <p className={styles.rejectLabel}>Rejected: {drawerApplicant.rejectionReason}</p>
              )}
            </div>

            {/* Evaluation & Scheduling */}
            <div className={styles.evalBlock}>
              <p className={styles.actionsLabel}>Evaluation & Scheduling</p>
              <div className={styles.evalStack}>
                <button
                  type="button"
                  onClick={() => {
                    setShowResumeModal(true);
                    if (drawerApplicant.status === "Not Reviewed") {
                      handleStatusChange(drawerApplicant.id, "Reviewed");
                    }
                  }}
                  className={styles.evalBtn}
                >
                  <FileText size={16} className={styles.evalBtnIcon} /> View Resume
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowProfileModal(true);
                    if (drawerApplicant.status === "Not Reviewed") {
                      handleStatusChange(drawerApplicant.id, "Reviewed");
                    }
                  }}
                  className={styles.evalBtn}
                >
                  <User size={16} className={styles.evalBtnIcon} /> View Public Profile
                </button>

                <button
                  type="button"
                  onClick={() => scheduleInterview(drawerApplicant)}
                  className={styles.evalBtnSchedule}
                >
                  <Calendar size={16} className={styles.evalBtnScheduleIcon} /> Schedule Interview
                </button>

                {(drawerApplicant.status === "Shortlisted" || drawerApplicant.status === "Selected") && (
                  <button
                    type="button"
                    onClick={() => handleSelect(drawerApplicant)}
                    disabled={drawerApplicant.status === "Selected"}
                    className={styles.evalBtn}
                  >
                    <Award size={16} className={styles.evalBtnIcon} />{" "}
                    {drawerApplicant.status === "Selected" ? "Selected for this job" : "Mark as Selected"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>

    {/* ── Resume Modal Overlay ─────────────────────────────────────────── */}
    {showResumeModal && resumeData && (
      <div className={styles.modalOverlay}>
        <div className={styles.modalCard}>
          {/* Header */}
          <div className={styles.modalHeader}>
            <div className={styles.modalHeaderLeft}>
              <div className={styles.modalHeaderIcon}>
                <FileText size={20} />
              </div>
              <div>
                <h3 className={styles.modalHeaderTitle}>Curriculum Vitae</h3>
                <p className={styles.modalHeaderSubtitle}>{resumeData.name}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowResumeModal(false)}
              className={styles.modalCloseBtn}
            >
              <X size={20} />
            </button>
          </div>

          {/* Resume Details Content */}
          <div className={styles.modalBody}>
            {/* Header Card */}
            <div className={styles.resumeHeaderCard}>
              <h2 className={styles.resumeHeaderName}>{resumeData.name}</h2>
              <p className={styles.resumeHeaderSubtitle}>{drawerApplicant.jobTitle} · {drawerApplicant.subject}</p>
              <div className={styles.resumeHeaderMeta}>
                {resumeData.email && <span>📧 {resumeData.email}</span>}
                {resumeData.phone && <span>📞 {resumeData.phone}</span>}
                {drawerApplicant.profile?.city && (
                  <span>📍 {drawerApplicant.profile.city}</span>
                )}
              </div>
            </div>

            {/* Summary */}
            <div className={styles.sectionBlock}>
              <h3 className={styles.sectionHeading}>Professional Summary</h3>
              <p className={styles.sectionBodyText}>
                {resumeData.summary || "The applicant hasn't added a summary yet."}
              </p>
            </div>

            {/* Experience */}
            <div className={styles.sectionBlockLg}>
              <h3 className={styles.sectionHeading}>Work Experience</h3>
              {resumeData.experiences.length === 0 ? (
                <p className={styles.emptyHint}>No professional experience listed.</p>
              ) : (
                <div className={styles.experienceList}>
                  {resumeData.experiences.map((exp, idx) => (
                    <div key={idx} className={styles.experienceItem}>
                      <div className={styles.experienceDot} />
                      <div className={styles.experienceTopRow}>
                        <h4 className={styles.experienceJobTitle}>{exp.jobTitle}</h4>
                        <span className={styles.experienceYears}>{exp.startYear} - {exp.endYear || "Present"}</span>
                      </div>
                      <p className={styles.experienceSchool}>{exp.schoolName}</p>
                      {exp.details && <p className={styles.experienceDetails}>{exp.details}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Qualifications */}
            <div className={styles.sectionBlockLg}>
              <h3 className={styles.sectionHeading}>Education & Qualifications</h3>
              {resumeData.qualifications.length === 0 ? (
                <p className={styles.emptyHint}>No educational qualifications listed.</p>
              ) : (
                <div className={styles.qualificationsGrid}>
                  {resumeData.qualifications.map((qual, idx) => (
                    <div key={idx} className={styles.qualificationCard}>
                      <h4 className={styles.qualificationDegree}>{qual.degree}</h4>
                      <p className={styles.qualificationSchool}>{qual.school}</p>
                      <div className={styles.qualificationMetaRow}>
                        <span>Year: {qual.year}</span>
                        {qual.score && <span className={styles.qualificationScore}>{qual.score}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Achievements */}
            {resumeData.achievements && resumeData.achievements.length > 0 && (
              <div className={styles.sectionBlock}>
                <h3 className={styles.sectionHeading}>Awards & Certifications</h3>
                <div className={styles.chipsRow}>
                  {resumeData.achievements.map((ach, idx) => (
                    <div key={idx} className={styles.chipCard}>
                      <p className={styles.chipCardTitle}>{ach.name}</p>
                      <p className={styles.chipCardSubtitle}>{ach.by} · {ach.year}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setShowResumeModal(false)}
              className={styles.modalFooterBtn}
            >
              Close CV
            </button>
          </div>
        </div>
      </div>
    )}

    {/* ── Public Profile Modal Overlay ─────────────────────────────────── */}
    {showProfileModal && publicProfileData && (
      <div className={styles.modalOverlay}>
        <div className={styles.modalCard}>
          {/* Header */}
          <div className={styles.modalHeader}>
            <div className={styles.modalHeaderLeft}>
              <div className={styles.modalHeaderIcon}>
                <User size={20} />
              </div>
              <div>
                <h3 className={styles.modalHeaderTitle}>Public Profile</h3>
                <p className={styles.modalHeaderSubtitle}>{publicProfileData.firstName} {publicProfileData.lastName?.charAt(0)}.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className={styles.modalCloseBtn}
            >
              <X size={20} />
            </button>
          </div>

          {/* Profile Content */}
          <div className={`${styles.modalBody} ${styles.publicProfileBody}`}>
            {/* Header Card */}
            <div className={styles.profileModalHeaderCard}>
              <div className={styles.profileModalBanner} />
              <div className={styles.profileModalBody}>
                <div className={styles.profileModalAvatarRow}>
                  {/* Same header as the teacher's own View Profile: photo on the
                      banner, name in white on the banner, job title and city below. */}
                  <PersonAvatar
                    src={publicProfileData.avatar}
                    name={publicProfileData.fullName}
                    className={styles.profileModalAvatar}
                  />
                  <div className={styles.profileModalInfo}>
                    <h4 className={styles.profileModalName}>
                      {publicProfileData.title} {publicProfileData.firstName} {publicProfileData.lastName?.charAt(0)}.
                    </h4>
                    <p className={styles.profileModalJobTitle}>
                      {publicProfileData.currentJob || "Teacher"}
                    </p>
                    <p className={styles.profileModalLocation}>
                      <MapPin size={14} /> {publicProfileData.city || <EmptyValue />}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className={styles.statsGrid}>
              {[
                { label: "Age", value: publicProfileData.age },
                { label: "Main Subject", value: publicProfileData.mainSubject },
                { label: "Total Experience", value: publicProfileData.experience },
                { label: "Highest Qualification", value: publicProfileData.highestDeg },
                { label: "University", value: publicProfileData.university },
                { label: "Area / City", value: publicProfileData.city },
              ].map((s) => (
                <div key={s.label} className={styles.statCard}>
                  <p className={styles.statLabel}>{s.label}</p>
                  <p className={styles.statValue}>{s.value || <EmptyValue />}</p>
                </div>
              ))}
            </div>

            {/* Summary */}
            {publicProfileData.summary && (
              <div className={styles.sectionBlock}>
                <h3 className={styles.sectionHeading}>Professional Summary</h3>
                <p className={styles.summaryText}>
                  {publicProfileData.summary}
                </p>
              </div>
            )}

            {/* Awards */}
            {publicProfileData.awards && publicProfileData.awards.length > 0 && (
              <div className={styles.sectionBlock}>
                <h3 className={styles.sectionHeading}>Public Awards</h3>
                <div className={styles.chipsRow}>
                  {publicProfileData.awards.map((award, idx) => (
                    <div key={idx} className={styles.chipCard}>
                      <p className={styles.chipCardTitle}>{award.name || award.title}</p>
                      <p className={styles.chipCardSubtitle}>{award.by || award.issuer} · {award.year}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className={styles.modalFooter}>
            <button
              type="button"
              onClick={() => setShowProfileModal(false)}
              className={styles.modalFooterBtn}
            >
              Close Profile
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
