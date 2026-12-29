import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { ChevronRight, Search } from "lucide-react";
import { useLists } from "../../features/lists/useLists";
import { APPLICANT_STATUS_OPTIONS } from "../../lib/statusOptions";
import styles from "./styles/SchoolAllApplicants.module.css";
import SearchSelect from "../../components/ui/SearchSelect";
import { toOptions } from "../../lib/selectOptions";

import { PersonAvatar } from "../../components/PersonAvatar";
import { CandidateProfileDrawer } from "../../components/CandidateProfileDrawer";

const applicantStatusChipStyle = {
  "Not Reviewed": { backgroundColor: "#eff6ff", color: "#2563eb" },
  Reviewed: { backgroundColor: "#faf5ff", color: "#9333ea" },
  Applied: { backgroundColor: "#eff6ff", color: "#2563eb" },
  Shortlisted: { backgroundColor: "#f0fdf4", color: "#16a34a" },
  Rejected: { backgroundColor: "#fef2f2", color: "#ef4444" },
  Active: { backgroundColor: "#f0fdf4", color: "#16a34a" },
  Closed: { backgroundColor: "#fef2f2", color: "#ef4444" },
  Draft: { backgroundColor: "#f1f5f9", color: "#64748b" },
};
const defaultStatusChipStyle = { backgroundColor: "#f1f5f9", color: "#64748b" };

const SchoolAllApplicants = () => {
  const jobLists = useLists("job");
  const applicationLists = useLists("application");
  const [searchParams] = useSearchParams();
  const { applicants } = useOutletContext();

  const [applicantSearch, setApplicantSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [expFilter, setExpFilter] = useState("");
  const [jobTitleFilter, setJobTitleFilter] = useState("");
  // Pre-select status filter from the URL (e.g. ?status=Shortlisted from dashboard card)
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [selected, setSelected] = useState(null);



  const uniqueJobTitles = toOptions([...new Set(applicants.map((a) => a.jobTitle))]);

  // The years of each choice (overYears / upToYears) are part of the list's configuration.
  const expRange = applicationLists.find("experienceFilter", expFilter)?.attributes ?? {};

  const filteredApplicants = applicants.filter((a) => {
    const matchSearch =
      a.name.toLowerCase().includes(applicantSearch.toLowerCase()) ||
      a.subject.toLowerCase().includes(applicantSearch.toLowerCase());
    const matchSubject = !subjectFilter || a.subject === subjectFilter;
    const matchJob = !jobTitleFilter || a.jobTitle === jobTitleFilter;
    const matchStatus = !statusFilter || a.status === statusFilter;
    const expYears = parseInt(a.experience) || 0;
    const matchExp =
      !expFilter ||
      (expYears > (expRange.overYears ?? -1) && expYears <= (expRange.upToYears ?? Infinity));
    return matchSearch && matchSubject && matchExp && matchJob && matchStatus;
  });

  const openDrawer = (applicant) => setSelected(applicant);

  // ?applicant=<id> (from Interviews, Job Detail …) opens that candidate's
  // profile once the applicants have loaded.
  const requestedApplicant = searchParams.get("applicant");
  const [openedFromUrl, setOpenedFromUrl] = useState(null);
  if (requestedApplicant && openedFromUrl !== requestedApplicant) {
    const match = applicants.find((a) => String(a.id) === requestedApplicant);
    if (match) {
      setOpenedFromUrl(requestedApplicant);
      setSelected(match);
    }
  }
  const closeDrawer = () => setSelected(null);

  return (
    <div className={styles.page}>
      <h2 className={styles.title}>All Applicants</h2>

      {/* ── Filters ───────────────────────────────────────────────────────── */}
      <div className={styles.filtersRow}>
        <div className={styles.searchBox}>
          <Search size={16} className={styles.searchIcon} />
          <input
            value={applicantSearch}
            onChange={(e) => setApplicantSearch(e.target.value)}
            placeholder="Search by name or subject..."
            className={styles.searchInput}
          />
        </div>
        <SearchSelect
          options={uniqueJobTitles}
          value={jobTitleFilter}
          onChange={setJobTitleFilter}
          placeholder="All Job Titles"
          className={styles.filterPillJobTitle}
          clearable
        />
        <SearchSelect
          value={subjectFilter}
          onChange={setSubjectFilter}
          placeholder="All Subjects"
          options={jobLists.options("subject")}
          className={styles.filterPill}
          clearable
        />
        <SearchSelect
          value={statusFilter}
          onChange={setStatusFilter}
          placeholder="All Status"
          options={APPLICANT_STATUS_OPTIONS}
          className={styles.filterPill}
          clearable
        />
        <SearchSelect
          value={expFilter}
          onChange={setExpFilter}
          placeholder="All Experience"
          options={applicationLists.options("experienceFilter")}
          className={styles.filterPill}
          clearable
        />
      </div>

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      <div className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead className={styles.tableHead}>
              <tr>
                <th className={styles.th}>Candidate</th>
                <th className={styles.th}>Job Title</th>
                <th className={styles.th}>Subject</th>
                <th className={styles.th}>Experience</th>
                <th className={styles.th}>Status</th>
                <th className={styles.thNarrow} />
              </tr>
            </thead>
            <tbody className={styles.tableBody}>
              {filteredApplicants.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyRow}>
                    No applicants found.
                  </td>
                </tr>
              ) : (
                filteredApplicants.map((applicant) => (
                  <tr
                    key={applicant.id}
                    onClick={() => openDrawer(applicant)}
                    className={selected?.id === applicant.id ? styles.trSelected : styles.tr}
                  >
                    <td className={styles.td}>
                      <div className={styles.candidateCell}>
                        <PersonAvatar src={applicant.avatar} name={applicant.name} className={styles.candidateAvatar} />
                        <div className={styles.candidateInfo}>
                          <p className={styles.candidateName}>{applicant.name}</p>
                          <p className={styles.candidateQualification}>{applicant.qualification}</p>
                        </div>
                      </div>
                    </td>
                    <td className={styles.tdMuted}>{applicant.jobTitle}</td>
                    <td className={styles.tdMuted}>{applicant.subject}</td>
                    <td className={styles.tdMuted}>{applicant.experience}</td>
                    <td className={styles.td}>
                      <span
                        className={styles.statusChip}
                        style={applicantStatusChipStyle[applicant.status] || defaultStatusChipStyle}
                      >
                        {applicant.status}
                      </span>
                    </td>
                    <td className={styles.tdChevron}>
                      <ChevronRight size={16} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CandidateProfileDrawer
        applicantId={selected?.id}
        onClose={closeDrawer}
      />
    </div>
  );
};

export default SchoolAllApplicants;
