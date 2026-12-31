import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { CandidateProfileDrawer } from "../../components/CandidateProfileDrawer";
import { Button, Input } from "@cloudstrytech/ui-components";
import SearchSelect from "../../components/ui/SearchSelect";

import {
  Calendar, Link2, MapPin, MessageCircle,
  PhoneCall, Video, X,
} from "lucide-react";
import { validateFields } from "../../lib/textValidation";
import { useLists } from "../../features/lists/useLists";
import { ListsNotice } from "../../features/lists/ListsNotice";
import { INTERVIEW_STATUS_OPTIONS } from "../../lib/statusOptions";
import { ListRow, StatusChip } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import { statusTabs } from "../../features/school/nav/schoolMenu";
import { formatDay } from "../../lib/formatDay";
import pages from "./styles/SchoolPages.module.css";
import styles from "./styles/SchoolInterviews.module.css";

import { PersonAvatar } from "../../components/PersonAvatar";
import { showError, showSuccess, showWarning } from "../../features/notifications/messages";
// Icon and colour by interview mode code; a mode added in configuration shows without an icon.
const MODE_META = {
  Online: { icon: <Video size={15} />, color: styles.modeIconBlueText },
  "In-Person": { icon: <MapPin size={15} />, color: styles.modeIconOrangeText },
  Telephonic: { icon: <PhoneCall size={15} />, color: styles.modeIconGreenText },
};

// Reminders are only relevant for Online interviews
const REMINDERS_ENABLED_MODES = ["Online"];

const STATUSES = INTERVIEW_STATUS_OPTIONS.map((option) => option.value);
const SHORTLISTED = "shortlisted";

const blankForm = {
  round: "1st Round",
  date: "",
  time: "",
  duration: "45 Minutes",
  mode: "Online",
  onlinePlatform: "Google Meet",
  meetingLink: "",
  location: "",
  room: "",
  interviewer: "",
  notesForCandidate: "",
  internalNotes: "",
  remindConfirmation: true,
  remind24h: true,
  remind1h: true,
};

const Label = ({ children, required }) => (
  <p className={styles.label}>
    {children}{required && <span className={styles.labelRequiredMark}>*</span>}
  </p>
);

const inputCls = styles.input;

const SchoolInterviews = () => {
  // Interviews live on the application (application service): the teacher sees them on their
  // Interviews page.
  const { applicants, interviews, saveInterview, setInterviewStatus } = useOutletContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // Clicking a candidate opens the shared Candidate Profile panel on this page.
  const [profileId, setProfileId] = useState(null);
  const openCandidate = (id) => {
    if (id !== undefined && id !== null) setProfileId(id);
  };
  const [saving, setSaving] = useState(false);

  const shortlisted = applicants.filter((a) => a.status === "Shortlisted");

  const [schedulingFor, setSchedulingFor] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankForm);

  const lists = useLists("application");
  const platform = lists.find("onlinePlatform", form.onlinePlatform);
  const platformNeedsLink = platform?.attributes?.needsLink ?? true;
  const set = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const scheduledIds = new Set(
    interviews.filter((iv) => iv.status !== "Cancelled").map((iv) => iv.candidateId),
  );

  const openSchedule = (applicant) => {
    setSchedulingFor(applicant);
    setForm(blankForm);
    setEditingId(null);
  };

  // ?schedule=<applicant> (Applicants page): opens the form for that candidate once.
  const requested = searchParams.get("schedule");
  const [openedFromUrl, setOpenedFromUrl] = useState(null);
  if (requested && openedFromUrl !== requested) {
    const applicant = shortlisted.find((a) => String(a.id) === requested);
    if (applicant) {
      setOpenedFromUrl(requested);
      if (!scheduledIds.has(applicant.id)) openSchedule(applicant);
    }
  }

  const openEdit = (iv) => {
    const applicant = applicants.find((a) => a.id === iv.candidateId) || {
      name: iv.candidateName, jobTitle: iv.jobTitle, id: iv.candidateId, applicationId: iv.applicationId,
    };
    setSchedulingFor(applicant);
    setForm({
      round: iv.round, date: iv.date, time: iv.time, duration: iv.duration,
      mode: iv.mode, onlinePlatform: iv.onlinePlatform || "Google Meet",
      meetingLink: iv.meetingLink || "", location: iv.location || "",
      room: iv.room || "", interviewer: iv.interviewer,
      notesForCandidate: iv.notesForCandidate || "",
      internalNotes: iv.internalNotes || "",
      remindConfirmation: iv.remindConfirmation ?? true,
      remind24h: iv.remind24h ?? true,
      remind1h: iv.remind1h ?? true,
    });
    setEditingId(iv.id);
  };

  const handleSubmit = async () => {
    if (!form.date || !form.time) { showWarning("Date and Time are required."); return; }
    if (form.mode === "Online" && platformNeedsLink && !form.meetingLink) {
      showWarning(`Please add a Meeting Link for ${form.onlinePlatform} interviews.`);
      return;
    }
    const { valid, errors } = validateFields({
      notesForCandidate: form.notesForCandidate,
      internalNotes: form.internalNotes,
    });
    if (!valid) {
      showWarning(Object.values(errors)[0]);
      return;
    }

    const applicationId = schedulingFor.applicationId || schedulingFor.id;
    setSaving(true);
    try {
      await saveInterview(applicationId, form, editingId);
      setSchedulingFor(null);
      setEditingId(null);
      showSuccess(
        editingId
          ? "Interview updated. The candidate sees the change on their Interviews page."
          : "Interview scheduled. The candidate sees it on their Interviews page.",
      );
    } catch (error) {
      showError(error.message);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await setInterviewStatus(id, status);
    } catch (error) {
      showError(error.message);
    }
  };

  // The service has no delete: the interview is cancelled (the candidate sees it as cancelled).
  const deleteInterview = async (id) => {
    if (!window.confirm("Cancel this interview? The candidate will see it as cancelled.")) return;
    await updateStatus(id, "Cancelled");
  };

  const tabs = [
    ...statusTabs(interviews, STATUSES),
    { id: SHORTLISTED, label: "Shortlisted Candidates", count: shortlisted.length },
  ];
  const chosen = searchParams.get("tab");
  const defaultTab = interviews.length === 0 && shortlisted.length > 0 ? SHORTLISTED : "all";
  const tab = tabs.some((t) => t.id === chosen) ? chosen : defaultTab;
  const shown = tab === "all" ? interviews : interviews.filter((iv) => iv.status === tab);

  const interviewRow = (iv) => (
    <ListRow
      key={iv.id}
      avatar={
        <PersonAvatar
          src={applicants.find((a) => a.id === iv.candidateId)?.avatar}
          name={iv.candidateName}
          className={pages.avatar}
        />
      }
      title={iv.candidateName}
      status={iv.status}
      onOpen={() => openCandidate(iv.candidateId)}
      lines={[
        iv.jobTitle,
        [
          `${formatDay(iv.date)}, ${iv.time}`,
          iv.duration,
          iv.mode === "Online" ? iv.onlinePlatform || "Online" : iv.mode,
          iv.round,
          iv.interviewer,
        ]
          .filter(Boolean)
          .join(" · "),
        iv.notesForCandidate && `Note: ${iv.notesForCandidate}`,
      ]}
    >
      <div className={styles.statusSelect} data-keep>
        <SearchSelect value={iv.status} onChange={(v) => updateStatus(iv.id, v)} options={INTERVIEW_STATUS_OPTIONS} />
      </div>
      <Button variant="outlined" type="button" onClick={() => openEdit(iv)}>
        Edit
      </Button>
      {iv.status === "Scheduled" && (
        <Button variant="outlined" type="button" onClick={() => updateStatus(iv.id, "Confirmed")}>
          Confirm
        </Button>
      )}
      <Button
        variant="outlined"
        type="button"
        onClick={() => deleteInterview(iv.id)}
        disabled={iv.status === "Cancelled"}
      >
        Cancel
      </Button>
    </ListRow>
  );

  const candidateRow = (a) => (
    <ListRow
      key={a.id}
      avatar={<PersonAvatar src={a.avatar} name={a.name} className={pages.avatar} />}
      title={a.name}
      onOpen={() => openCandidate(a.id)}
      lines={[a.jobTitle, [a.subject, a.experience].filter(Boolean).join(" · ")]}
    >
      {scheduledIds.has(a.id) ? (
        <StatusChip status="Scheduled" />
      ) : (
        <Button type="button" variant="filled" onClick={() => openSchedule(a)}>
          Schedule Interview
        </Button>
      )}
    </ListRow>
  );

  const content = () => {
    if (tab === SHORTLISTED) {
      return shortlisted.length > 0 ? (
        <div className={pages.list}>{shortlisted.map(candidateRow)}</div>
      ) : (
        <div className={pages.emptyState}>
          <Calendar size={40} className={pages.emptyIcon} aria-hidden="true" />
          <p>No shortlisted candidates yet. Shortlist candidates on the Applicants page first.</p>
          <Button type="button" variant="outlined" onClick={() => navigate("/school/all-applicants")}>
            Go to Applicants
          </Button>
        </div>
      );
    }
    if (shown.length > 0) return <div className={pages.list}>{shown.map(interviewRow)}</div>;
    if (interviews.length > 0) return <p className={pages.message}>No interviews with this status.</p>;
    return (
      <div className={pages.emptyState}>
        <Calendar size={40} className={pages.emptyIcon} aria-hidden="true" />
        <p>No interviews scheduled yet. Shortlisted candidates can be scheduled for an interview.</p>
      </div>
    );
  };

  return (
    <div className={pages.page}>
      <PageHeader
        title="Interviews"
        description="Schedule interviews with shortlisted candidates and keep their status up to date."
      />
      <ListsNotice lists={lists} />

      <section className={pages.section}>
        <PageTabs
          tabs={tabs}
          active={tab}
          onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
          label="Interview status"
        />
        {content()}
      </section>

      {/* ══ Schedule / Edit modal ════════════════════════════════════════════ */}
      {schedulingFor && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalCard}>

            {/* Header */}
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderLeft}>
                <div className={styles.modalHeaderIcon}>
                  <Calendar size={18} className={styles.modalHeaderIconSvg} />
                </div>
                <div>
                  <h3 className={styles.modalTitle}>
                    {editingId ? "Edit Interview" : "Schedule Interview"}
                  </h3>
                  <p className={styles.modalSubtitle}>{schedulingFor.name} · {schedulingFor.jobTitle}</p>
                </div>
              </div>
              <Button
                variant="text"
                type="button"
                onClick={() => setSchedulingFor(null)}
              >
                <X size={18} />
              </Button>
            </div>

            <div className={styles.modalBody}>

              {/* ── 1. Basic Information ─────────────────────────────────── */}
              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <span className={styles.sectionNumber}>1</span>
                  <h4 className={styles.sectionTitle}>Basic Information</h4>
                </div>
                <div className={styles.sectionStack}>
                  <div>
                    <Label required>Candidate</Label>
                    <Input
                      value={schedulingFor.name}
                      readOnly
                    />                  </div>
                  <div>
                    <Label required>Job Posting</Label>
                    <Input
                      value={schedulingFor.jobTitle}
                      readOnly
                    />
                  </div>
                  <div>
                    <Label>Interviewer(s)</Label>
                    <Input
                      value={form.interviewer}
                      onChange={(value) => set("interviewer", value)}
                      placeholder="e.g. Priya Sharma (Academic Head)"
                    />
                  </div>
                  <div>
                    <Label required>Interview Round</Label>
                    <SearchSelect value={form.round} onChange={(v) => set("round", v)} options={lists.options("interviewRound")} className={inputCls} />
                  </div>
                </div>
              </div>

              {/* ── 2. Date, Time & Duration ─────────────────────────────── */}
              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <span className={styles.sectionNumber}>2</span>
                  <h4 className={styles.sectionTitle}>Date, Time &amp; Duration</h4>
                </div>
                <div className={styles.sectionStack}>
                  <div>
                    <Label required>Date</Label>
                    <Input
                      type="date"
                      value={form.date}
                      onChange={(value) => set("date", value)}
                    />                  </div>
                  <div>
                    <Label required>Time</Label>
                    <Input
                      type="time"
                      value={form.time}
                      onChange={(value) => set("time", value)}
                    />
                  </div>
                  <div>
                    <Label required>Duration</Label>
                    <SearchSelect value={form.duration} onChange={(v) => set("duration", v)} options={lists.options("interviewDuration")} className={inputCls} />
                  </div>
                </div>
              </div>

              {/* ── 3. Interview Mode ────────────────────────────────────── */}
              <div className={styles.section}>
                <div className={styles.sectionHeading}>
                  <span className={styles.sectionNumber}>3</span>
                  <h4 className={styles.sectionTitle}>Interview Mode</h4>
                </div>
                <div className={styles.modeStack}>
                  {lists.options("interviewMode").map(({ value: val, label }) => {
                    const { icon, color } = MODE_META[val] || {};
                    return (
                      <label key={val} className={`${styles.modeOption} ${form.mode === val ? styles.modeOptionActive : ""}`}>
                        <input
                          className="choice-input"
                          type="radio"
                          name="mode"
                          value={val}
                          checked={form.mode === val}
                          onChange={() => set("mode", val)}
                        />
                        <span className={`${styles.modeIcon} ${color || ""}`}>{icon}</span>
                        <span className={styles.modeLabel}>{label}</span>
                      </label>
                    );
                  })}

                  {form.mode === "Online" && (
                    <div className={styles.onlinePanel}>
                      <div>
                        <Label required>Platform</Label>
                        <div className={styles.platformGrid}>
                          {lists.options("onlinePlatform").map((p) => {
                            const isWhatsApp = p.value === "WhatsApp Video Call";
                            return (
                              <Button
                                key={p.value}
                                type="button"
                                onClick={() => set("onlinePlatform", p.value)}
                                variant={
                                  form.onlinePlatform === p.value ? "default" : "outlined"
                                }
                              >
                                {isWhatsApp ? (
                                  <MessageCircle size={14} className={styles.platformIconGreen} />
                                ) : (
                                  <Video size={14} className={styles.platformIconBlue} />
                                )}
                                {p.label}
                              </Button>
                            );
                          })}
                        </div>
                      </div>

                      {platformNeedsLink ? (
                        <div>
                          <Label required>Meeting Link</Label>
                          <div className={styles.meetingLinkBox}>
                            <Link2 size={15} className={styles.meetingLinkIcon} />
                            <Input
                              value={form.meetingLink}
                              onChange={(value) => set("meetingLink", value)}
                              placeholder={platform?.attributes?.placeholder}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className={styles.noLinkNotice}>
                          <MessageCircle size={15} className={styles.noLinkIcon} />
                          <p className={styles.noLinkText}>
                            No meeting link needed. The interviewer will call the candidate on
                            their registered WhatsApp number at the scheduled time.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {form.mode === "In-Person" && (
                    <div className={styles.inPersonPanel}>
                      <p className={styles.inPersonPanelTitle}>In-Person Details</p>
                      <div>
                        <Label>Location / Address</Label>
                        <Input value={form.location} onChange={(value) => set("location", value)} className={inputCls} placeholder="e.g. Delhi Public School, Sector-45" />
                      </div>
                      <div>
                        <Label>Room / Venue</Label>
                        <Input value={form.room} onChange={(value) => set("room", value)} className={inputCls} placeholder="e.g. Conference Room – 2" />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ── 4. Reminder Settings ─────────────────────────────────── */}
              {(() => {
                const remindersEnabled = REMINDERS_ENABLED_MODES.includes(form.mode);
                return (
                  <div className={styles.section}>
                    <div className={styles.sectionHeading}>
                      <span className={styles.sectionNumber}>4</span>
                      <h4 className={styles.sectionTitle}>Reminder Settings</h4>
                    </div>

                    {!remindersEnabled && (
                      <p className={styles.reminderDisabledNotice}>
                        Automated reminders are only available for Online interviews.
                        For {form.mode} interviews, please coordinate with the candidate directly.
                      </p>
                    )}

                    <div className={`${styles.reminderStack} ${remindersEnabled ? "" : styles.reminderStackDisabled}`}>
                      {[
                        { key: "remindConfirmation", label: "Send Confirmation to Candidate", sub: "Immediately after scheduling" },
                        { key: "remind24h", label: "24 Hour Reminder", sub: "Before interview" },
                        { key: "remind1h", label: "1 Hour Reminder", sub: "Before interview" },
                      ].map(({ key, label, sub }) => (
                        <label key={key} className={styles.reminderOption}>
                          <input
                            className="choice-input"
                            type="checkbox"
                            checked={remindersEnabled && form[key]}
                            disabled={!remindersEnabled}
                            onChange={(e) => set(key, e.target.checked)}
                          />
                          <div>
                            <p className={styles.reminderLabel}>{label}</p>
                            <p className={styles.reminderSub}>{sub}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* ── 5. Notes (full width) ────────────────────────────────── */}
              <div className={styles.sectionFullWidth}>
                <div className={styles.sectionHeading}>
                  <span className={styles.sectionNumber}>5</span>
                  <h4 className={styles.sectionTitle}>Additional Notes</h4>
                </div>
                <div className={styles.notesGrid}>
                  <div>
                    <Label>Notes for Candidate</Label>
                    <textarea
                      value={form.notesForCandidate}
                      onChange={(e) => set("notesForCandidate", e.target.value)}
                      rows={3}
                      placeholder="Bring original certificates, Demo class may be required..."
                      className={styles.textarea}
                    />
                  </div>
                  <div>
                    <Label>Internal Notes <span className={styles.labelHint}>(Visible to HR only)</span></Label>
                    <textarea
                      value={form.internalNotes}
                      onChange={(e) => set("internalNotes", e.target.value)}
                      rows={3}
                      placeholder="Add internal notes here..."
                      className={styles.textarea}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className={styles.modalFooter}>
              <Button
                variant="outlined"
                type="button"
                onClick={() => setSchedulingFor(null)}
              >
                Cancel
              </Button>

              <Button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={saving}
                loading={saving}
              >
                {editingId ? "Save Changes" : "Schedule Interview"}
              </Button>
            </div>
          </div>
        </div>
      )}
      <CandidateProfileDrawer
        applicantId={profileId}
        onClose={() => setProfileId(null)}
        onScheduleInterview={(applicant) => {
          if (applicant?.status === "Shortlisted" && !scheduledIds.has(applicant.id)) openSchedule(applicant);
        }}
      />
    </div>
  );
};

export default SchoolInterviews;
