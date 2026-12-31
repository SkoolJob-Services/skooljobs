import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { Search, UserRound } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { ListRow } from "../../components/portal/ListRow";
import { PageHeader } from "../../components/portal/PageHeader";
import SearchSelect from "../../components/ui/SearchSelect";
import { InviteDialog } from "../../features/invitations/InviteDialog";
import { billingError, isPlanLimit } from "../../features/billing/billing";
import { isPending } from "../../features/invitations/useInvitations";
import { useLists } from "../../features/lists/useLists";
import { showSuccess } from "../../features/notifications/messages";
import { searchTalentPool } from "../../services/teacherprofileService";
import styles from "./styles/SchoolPages.module.css";

const PAGE_SIZE = 20;
/** Like saved applicants, kept in this browser. */
const SAVED_KEY = "skooljobs_saved_talent";

const loadSaved = () => {
  try {
    const list = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
};

/** The initials of a masked name ("Ms A. S." → "AS"); never a photo. */
export function MaskedAvatar({ name = "" }) {
  const initials = (name?.match(/\S(?=\.(\s|$))/g) || []).join("");
  return (
    <span className={`${styles.avatar} ${styles.maskedAvatar}`} aria-hidden="true">
      {initials || <UserRound size={18} />}
    </span>
  );
}

const years = (n) => (n > 0 ? `${n} ${n === 1 ? "yr" : "yrs"} experience` : "Less than 1 yr experience");

/** Teachers who turned on "Schools can find me", without anything that tells who they are. */
const SchoolTalentPool = () => {
  const navigate = useNavigate();
  const { jobs, invitations } = useOutletContext();
  const jobLists = useLists("job");
  const [filters, setFilters] = useState({ text: "", subject: "", city: "", min_experience: "", verified_only: false });
  const [page, setPage] = useState(1);
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState({ teachers: [], total: 0, status: "loading" });
  const [inviting, setInviting] = useState(null);
  const [justInvited, setJustInvited] = useState(() => new Set());
  const [saved, setSaved] = useState(loadSaved);

  const setFilter = (name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };

  useEffect(() => {
    let cancelled = false;
    // Not at every key press.
    const timer = setTimeout(() => {
      searchTalentPool({ ...filters, page, limit: PAGE_SIZE })
        .then(({ data }) => {
          if (cancelled) return;
          setResult((prev) => ({
            teachers: page === 1 ? data.data || [] : [...prev.teachers, ...(data.data || [])],
            total: data.total || 0,
            status: "ready",
          }));
        })
        .catch((error) => {
          console.error("Failed to search the talent pool:", error);
          if (cancelled) return;
          setResult((prev) => ({
            ...prev,
            status: isPlanLimit(error) ? "plan" : "error",
            message: billingError(error, ""),
          }));
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filters, page, reloads]);

  const invitedIds = new Set([
    ...justInvited,
    ...invitations.invitations.filter(isPending).map((i) => i.candidate?.talent_id),
  ]);
  const activeJobs = jobs.filter((job) => job.status === "Active");

  const toggleSaved = (id) => {
    const next = new Set(saved);
    if (!next.delete(id)) next.add(id);
    setSaved(next);
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...next]));
    } catch {
      // storage unavailable
    }
  };

  const invitationSent = () => {
    const teacher = inviting;
    setInviting(null);
    setJustInvited((prev) => new Set(prev).add(teacher.talent_id));
    // Stored a moment after the 202.
    invitations.refresh(2000);
    showSuccess(`${teacher.masked_name} was invited to apply.`);
  };

  const row = (teacher) => {
    const id = teacher.talent_id;
    const invited = invitedIds.has(id);
    return (
      <ListRow
        key={id}
        avatar={<MaskedAvatar name={teacher.masked_name} />}
        title={teacher.masked_name}
        status={[teacher.profile_verified && "Verified", saved.has(id) && "Saved", invited && "Invited"].filter(Boolean)}
        lines={[
          [teacher.main_subject, ...(teacher.additional_subjects || [])].filter(Boolean).join(", "),
          [years(teacher.experience_years), teacher.highest_qualification, teacher.city].filter(Boolean).join(" · "),
        ]}
      >
        <Button type="button" variant="filled" disabled={invited} onClick={() => setInviting(teacher)}>
          {invited ? "Invitation sent" : "Invite to Apply"}
        </Button>
        <Button type="button" variant="outlined" onClick={() => toggleSaved(id)}>
          {saved.has(id) ? "Saved" : "Save"}
        </Button>
      </ListRow>
    );
  };

  const { teachers, total, status } = result;

  if (status === "plan") {
    return (
      <div className={styles.page}>
        <PageHeader title="Talent Pool" description="Teachers who agreed to be found by schools." />
        <section className={styles.section}>
          <div className={styles.emptyState}>
            <Search size={40} className={styles.emptyIcon} aria-hidden="true" />
            <p>{result.message}</p>
            <Button type="button" variant="filled" onClick={() => navigate("/school/plans")}>
              See Plans
            </Button>
          </div>
        </section>
      </div>
    );
  }
  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Talent Pool"
        description="Teachers who agreed to be found by schools. Their name and contact details show once they accept your invitation."
      />
      <section className={styles.section}>
        <div className={styles.filters}>
          <label className={styles.searchBox}>
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={filters.text}
              onChange={(e) => setFilter("text", e.target.value)}
              placeholder="Search subject or qualification"
              aria-label="Search subject or qualification"
            />
          </label>
          <SearchSelect
            options={jobLists.options("subject")}
            value={filters.subject}
            onChange={(value) => setFilter("subject", value || "")}
            placeholder="All Subjects"
            clearable
          />
          <label className={styles.searchBox}>
            <input
              value={filters.city}
              onChange={(e) => setFilter("city", e.target.value)}
              placeholder="City"
              aria-label="City"
            />
          </label>
          <label className={styles.searchBox}>
            <input
              type="number"
              min="0"
              max="50"
              value={filters.min_experience}
              onChange={(e) => setFilter("min_experience", e.target.value.replace(/\D/g, "").slice(0, 2))}
              placeholder="Min. experience (years)"
              aria-label="Minimum experience in years"
            />
          </label>
        </div>
        <div className={styles.countRow}>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={filters.verified_only}
              onChange={(e) => setFilter("verified_only", e.target.checked)}
            />
            Verified profiles only
          </label>
          {status === "ready" && (
            <span>
              {total} {total === 1 ? "candidate" : "candidates"}
            </span>
          )}
        </div>
        {status === "error" && (
          <p className={styles.message} role="alert">
            Couldn&apos;t search the teachers.{" "}
            <Button type="button" variant="text" onClick={() => setReloads((n) => n + 1)}>
              Try again
            </Button>
          </p>
        )}
        {status === "loading" && <p className={styles.message}>Loading teachers…</p>}
        {status === "ready" && teachers.length === 0 && (
          <p className={styles.message}>
            {filtered
              ? "No teachers match these filters."
              : "No teachers here yet. A teacher shows here after turning on “Schools can find me” in their settings."}
          </p>
        )}
        {teachers.length > 0 && <div className={styles.list}>{teachers.map(row)}</div>}
        {teachers.length > 0 && teachers.length < total && (
          <Button type="button" variant="outlined" onClick={() => setPage((n) => n + 1)}>
            Show more
          </Button>
        )}
      </section>
      {inviting && (
        <InviteDialog teacher={inviting} jobs={activeJobs} onSent={invitationSent} onClose={() => setInviting(null)} />
      )}
    </div>
  );
};

export default SchoolTalentPool;
