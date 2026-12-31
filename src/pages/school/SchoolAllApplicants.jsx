import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { Search, Users } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { CandidateProfileDrawer } from "../../components/CandidateProfileDrawer";
import { PersonAvatar } from "../../components/PersonAvatar";
import { ListRow } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import { PageTabs } from "../../components/portal/PageTabs";
import SearchSelect from "../../components/ui/SearchSelect";
import { useLists } from "../../features/lists/useLists";
import { showError, showWarning } from "../../features/notifications/messages";
import { APPLICANT_STAGES } from "../../features/school/applicantStage";
import { isOpenInterview } from "../../features/school/nav/schoolMenu";
import { formatDay } from "../../lib/formatDay";
import { toOptions } from "../../lib/selectOptions";
import { validateText } from "../../lib/textValidation";
import styles from "./styles/SchoolPages.module.css";


/** Private note on a saved candidate. `note`: undefined while there is none. */
function CandidateNote({ note, onSave }) {
  const [draft, setDraft] = useState(null);

  if (draft === null) {
    return (
      <div className={styles.note}>
        <span className={styles.noteText}>{note ? `Note: ${note}` : "No notes added yet."}</span>
        <button type="button" className={styles.textButton} onClick={() => setDraft(note || "")}>
          {note ? "Edit Note" : "Add Note"}
        </button>
      </div>
    );
  }
  const save = () => {
    const { valid, reason } = validateText(draft);
    if (!valid) {
      showWarning(reason);
      return;
    }
    onSave(draft);
    setDraft(null);
  };
  return (
    <div className={styles.note}>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Add private notes about this candidate..."
        aria-label="Private note"
      />
      <Button type="button" variant="filled" onClick={save}>
        Save Note
      </Button>
      <Button type="button" variant="outlined" onClick={() => setDraft(null)}>
        Cancel
      </Button>
    </div>
  );
}

/**
 * Everyone who applied to the school's jobs, one tab per stage (?status=…); "Saved" shows
 * only the saved ones, with private notes (?saved=1). ?q= and ?job= fill the search and the job filter; ?applicant=<id> opens
 * that candidate's profile.
 */
const SchoolAllApplicants = () => {
  const navigate = useNavigate();
  const jobLists = useLists("job");
  const applicationLists = useLists("application");
  const [searchParams, setSearchParams] = useSearchParams();
  const { applicants, applicationsStatus, refreshApplications, interviews, changeApplicantStatus, handleSaveCandidate } =
    useOutletContext();

  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [jobTitleFilter, setJobTitleFilter] = useState(searchParams.get("job") || "");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [expFilter, setExpFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [changingId, setChangingId] = useState(null);
  const [notes, setNotes] = useState({});

  // The search in the top bar, or an applicant's link, while this page is open.
  const [seenParams, setSeenParams] = useState(null);
  if (searchParams !== seenParams) {
    setSeenParams(searchParams);
    if (searchParams.has("q")) setSearch(searchParams.get("q"));
    if (searchParams.has("job")) setJobTitleFilter(searchParams.get("job"));
  }
  const requested = searchParams.get("applicant");
  const [openedFromUrl, setOpenedFromUrl] = useState(null);
  if (requested && openedFromUrl !== requested && applicants.some((a) => String(a.id) === requested)) {
    setOpenedFromUrl(requested);
    setSelectedId(requested);
  }

  const stage = searchParams.get("status");
  const tab = APPLICANT_STAGES.includes(stage) ? stage : "all";
  const savedOnly = searchParams.has("saved");
  const show = (nextTab, nextSaved) =>
    setSearchParams(
      { ...(nextTab === "all" ? {} : { status: nextTab }), ...(nextSaved ? { saved: "1" } : {}) },
      { replace: true },
    );
  const jobTitles = toOptions([...new Set(applicants.map((a) => a.jobTitle).filter(Boolean))]);
  // The years of each choice (overYears / upToYears) are part of the list's configuration.
  const expRange = applicationLists.find("experienceFilter", expFilter)?.attributes ?? {};
  const text = search.trim().toLowerCase();

  const filtered = applicants.filter((a) => {
    const years = parseInt(a.experience) || 0;
    return (
      (a.name.toLowerCase().includes(text) || a.subject.toLowerCase().includes(text)) &&
      (!savedOnly || a.saved) &&
      (!subjectFilter || a.subject === subjectFilter) &&
      (!jobTitleFilter || a.jobTitle === jobTitleFilter) &&
      (!expFilter || (years > (expRange.overYears ?? -1) && years <= (expRange.upToYears ?? Infinity)))
    );
  });
  const shown = tab === "all" ? filtered : filtered.filter((a) => a.stage === tab);
  const tabs = [
    { id: "all", label: `All (${filtered.length})` },
    ...APPLICANT_STAGES.map((id) => ({ id, label: `${id} (${filtered.filter((a) => a.stage === id).length})` })),
  ];
  const withInterview = new Set(interviews.filter(isOpenInterview).map((iv) => iv.candidateId));

  const shortlist = async (applicant) => {
    setChangingId(applicant.id);
    try {
      await changeApplicantStatus(applicant.id, "Shortlisted");
    } catch (error) {
      showError(error.message);
    } finally {
      setChangingId(null);
    }
  };

  const row = (applicant) => (
    <ListRow
      key={applicant.id}
      avatar={<PersonAvatar src={applicant.avatar} name={applicant.name} className={styles.avatar} />}
      title={applicant.name}
      status={applicant.stage}
      onOpen={() => setSelectedId(applicant.id)}
      lines={[
        applicant.jobTitle,
        [
          applicant.subject,
          applicant.experience,
          applicant.qualification,
          applicant.appliedDate && `Applied ${formatDay(applicant.appliedDate)}`,
        ]
          .filter(Boolean)
          .join(" · "),
      ]}
      footer={
        savedOnly && (
          <CandidateNote
            note={notes[applicant.id]}
            onSave={(note) => setNotes((prev) => ({ ...prev, [applicant.id]: note }))}
          />
        )
      }
    >
      {(applicant.status === "Not Reviewed" || applicant.status === "Reviewed") && (
        <Button
          type="button"
          variant="filled"
          disabled={changingId === applicant.id}
          onClick={() => void shortlist(applicant)}
        >
          Shortlist
        </Button>
      )}
      {applicant.status === "Shortlisted" && !withInterview.has(applicant.id) && (
        <Button
          type="button"
          variant="filled"
          onClick={() => navigate(`/school/interviews?schedule=${encodeURIComponent(applicant.id)}`)}
        >
          Schedule Interview
        </Button>
      )}
      <Button type="button" variant="outlined" onClick={() => handleSaveCandidate(applicant.id)}>
        {applicant.saved ? "Saved" : "Save"}
      </Button>
      <Button type="button" variant="outlined" onClick={() => setSelectedId(applicant.id)}>
        View
      </Button>
    </ListRow>
  );

  const content = () => {
    if (applicants.length === 0 && applicationsStatus === "loading") {
      return <p className={styles.message}>Loading applicants…</p>;
    }
    if (applicants.length === 0 && applicationsStatus === "error") return null;
    if (applicants.length === 0) {
      return (
        <div className={styles.emptyState}>
          <Users size={40} className={styles.emptyIcon} aria-hidden="true" />
          <p>No applicants yet. Teachers who apply to your jobs show here once SkoolJobs has shared them with you.</p>
        </div>
      );
    }
    if (shown.length === 0) {
      return (
        <p className={styles.message}>
          {savedOnly && !applicants.some((a) => a.saved) ? "No saved candidates yet. Click Save on any applicant to keep them here." : "No applicants found."}
        </p>
      );
    }
    return <div className={styles.list}>{shown.map(row)}</div>;
  };

  return (
    <div className={styles.page}>
      <PageHeader title="Applicants" description="Review the teachers who applied to your jobs." />
      <section className={styles.section}>
        <PageTabs
          tabs={tabs}
          active={tab}
          onChange={(id) => show(id, savedOnly)}
          label="Applicant status"
        />
        <label className={styles.savedOnly}>
          <input type="checkbox" checked={savedOnly} onChange={(e) => show(tab, e.target.checked)} />
          Saved candidates only ({applicants.filter((a) => a.saved).length})
        </label>
        <div className={styles.filters}>
          <label className={styles.searchBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or subject"
              aria-label="Search name or subject"
            />
          </label>
          <SearchSelect
            options={jobTitles}
            value={jobTitleFilter}
            onChange={setJobTitleFilter}
            placeholder="All Job Titles"
            clearable
          />
          <SearchSelect
            options={jobLists.options("subject")}
            value={subjectFilter}
            onChange={setSubjectFilter}
            placeholder="All Subjects"
            clearable
          />
          <SearchSelect
            options={applicationLists.options("experienceFilter")}
            value={expFilter}
            onChange={setExpFilter}
            placeholder="All Experience"
            clearable
          />
        </div>
        {applicationsStatus === "error" && (
          <p className={styles.message} role="alert">
            Couldn&apos;t load the applicants.{" "}
            <Button type="button" variant="text" onClick={() => refreshApplications()}>
              Try again
            </Button>
          </p>
        )}
        {content()}
      </section>
      <CandidateProfileDrawer applicantId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
};

export default SchoolAllApplicants;
