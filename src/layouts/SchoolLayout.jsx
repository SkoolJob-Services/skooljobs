import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Building2, LogOut, Settings } from "lucide-react";
import { Button } from "@cloudstrytech/ui-components";
import { PlanCard } from "../components/portal/PlanCard";
import { SideMenu } from "../components/portal/SideMenu";
import { TopBar } from "../components/portal/TopBar";
import styles from "../components/portal/Portal.module.css";
import { DocumentImage } from "../components/DocumentImage";
import { InstallAppButton } from "../components/InstallAppButton";
import { NotificationCenter } from "../features/notifications/NotificationCenter";
import { useNotifications } from "../features/notifications/useNotifications";
import { useOwnSchoolProfile } from "../features/school/ownSchoolProfile";
import { useSchoolApplications } from "../features/school/schoolApplications";
import { planUsage } from "../features/billing/billing";
import { useSchoolBilling } from "../features/billing/useSchoolBilling";
import { isInvitationNews, useInvitations } from "../features/invitations/useInvitations";
import { activeSchoolItem, SCHOOL_MENU, schoolBadges } from "../features/school/nav/schoolMenu";
import { mockApiEnabled } from "../api";
import { listJobs } from "../services/jobService";
import { withoutDemoJobs } from "../lib/schooldata";
import { formatSalaryText } from "../lib/formatMoney";
// Real JobResponse (job service) -> the shape SchoolManageJobs/SchoolJobDetail
// already render. Status-transition fields (Active/Paused/Closed/Draft as a
// user action) have no backend equivalent today - UpdateJobRequest carries no
// status field - so `status` below is read-only display derived from the
// backend's own status/adminReviewStatus strings, not round-tripped on save.
const JOB_STATUS_DISPLAY = {
  DRAFT: "Draft",
  PENDING_APPROVAL: "Pending Approval",
  SCHEDULED: "Scheduled",
  ACTIVE: "Active",
  PAUSED: "Paused",
  CLOSED: "Closed",
  EXPIRED: "Expired",
};

const mapJobResponse = (job) => ({
  id: job.jobId,
  schoolProfileId: job.schoolProfileId,
  title: job.title,
  subject: job.subject,
  roleType: job.roleCategory,
  employmentType: job.employmentType,
  location: job.location,
  experience: job.experienceRequired,
  vacancies: job.vacancies,
  salaryRange: formatSalaryText(job.compensation),
  description: job.description,
  requirements: job.requirements,
  qualifications: Array.isArray(job.qualificationsRequired)
    ? job.qualificationsRequired.join(", ")
    : job.qualificationsRequired,
  // A rejected job goes back to DRAFT with the admin's reason.
  status:
    job.status === "DRAFT" && job.adminReviewStatus === "REJECTED"
      ? "Rejected"
      : JOB_STATUS_DISPLAY[job.status] || job.status,
  rejectionReason: job.adminRejectionReason,
  applicants: job.applicantsCount || 0,
  date: job.postedDate,
  expiryDate: job.expiryDate,
});


const PROFILE_PATH = "/school/profile";

const APPLICANT_SEARCH = {
  placeholder: "Search applicants by name or subject",
  path: (text) => (text ? `/school/all-applicants?q=${encodeURIComponent(text)}` : "/school/all-applicants"),
};

/**
 * The school area: top bar and side menu around every /school page. Loads the school's jobs,
 * applicants, interviews and notifications, which the pages read with useOutletContext().
 */
const SchoolLayout = () => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const location = useLocation();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [prevPathname, setPrevPathname] = useState(location.pathname);
  if (location.pathname !== prevPathname) {
    setPrevPathname(location.pathname);
    setMobileNavOpen(false);
  }

  // From the job service below; `npm run dev:mock` also keeps a copy in this browser.
  const [jobs, setJobs] = useState(() => {
    if (!mockApiEnabled) return [];
    try {
      return withoutDemoJobs(JSON.parse(localStorage.getItem("skooljobs_jobs") || "[]"));
    } catch {
      return [];
    }
  });
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState(null);
  // Bumped to read the jobs again from the job service (after posting / saving a draft).
  const [jobsReloadKey, setJobsReloadKey] = useState(0);
  const refreshJobs = useCallback(() => setJobsReloadKey((key) => key + 1), []);


  useEffect(() => {
    if (mockApiEnabled) localStorage.setItem("skooljobs_jobs", JSON.stringify(jobs));
  }, [jobs]);


  // A page with unsaved changes sets a guard: guard(proceed, path) asks about them and calls
  // proceed() when the user may leave (School Settings' "Discard changes?").
  const leaveGuardRef = useRef(null);
  const setLeaveGuard = useCallback((guard) => {
    leaveGuardRef.current = guard;
  }, []);
  const guarded = (proceed, path = "") => {
    setMobileNavOpen(false);
    if (leaveGuardRef.current) leaveGuardRef.current(proceed, path);
    else proceed();
  };
  const goTo = (path) => guarded(() => navigate(path), path);

  // The School Admin's own school (GET /school-profiles/me): name and logo for the sidebar.
  const { profile: schoolProfile, refresh: refreshSchoolProfile } = useOwnSchoolProfile();
  const logoImage = schoolProfile?.logoUrl || null;
  const currentUser = useMemo(() => {
    try { return JSON.parse(localStorage.getItem("currentUser") || "{}"); } catch { return {}; }
  }, []);

  const notifications = useNotifications(currentUser.id ? String(currentUser.id) : null, {
    // A teacher answered an invitation: an accepted one is also a new applicant.
    onMessage: (notification) => {
      if (isInvitationNews(notification)) {
        invitations.refresh();
        refreshApplications();
      }
      return false;
    },
  });

  // This school's jobs from the job service (GET /jobs?schoolProfileId=… — every status for
  // the school's own team). A School Member has no /school-profiles/me, so they see the jobs
  // they posted themselves.
  const ownSchoolId = schoolProfile?.schoolProfileId || null;
  useEffect(() => {
    let cancelled = false;
    listJobs(ownSchoolId ? { schoolProfileId: ownSchoolId } : {})
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        const own = ownSchoolId
          ? data
          : data.filter((j) => currentUser.id && String(j.postedByUserId) === String(currentUser.id));
        setJobs(own.map(mapJobResponse));
        setJobsError(null);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Failed to load jobs:", error);
        setJobsError(error);
      })
      .finally(() => {
        if (!cancelled) setJobsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ownSchoolId, currentUser.id, jobsReloadKey]);

  // Applicants and interviews of the school's jobs (application service). A School Member has no
  // own school profile: their jobs say which school they post for.
  const applicationsSchoolId = ownSchoolId || jobs.find((j) => j.schoolProfileId)?.schoolProfileId || null;
  const {
    applicants,
    interviews,
    status: applicationsStatus,
    refresh: refreshApplications,
    changeApplicantStatus,
    toggleSaved,
    saveInterview,
    setInterviewStatus,
  } = useSchoolApplications(applicationsSchoolId, jobs);
  const invitations = useInvitations({ enabled: Boolean(applicationsSchoolId), schoolId: applicationsSchoolId });

  const billing = useSchoolBilling({ enabled: Boolean(currentUser.id), refreshOn: notifications.items[0]?.id });

  if (!localStorage.getItem("currentUser")) {
    return <Navigate to="/app" replace />;
  }

  const schoolName =
    schoolProfile?.schoolName || currentUser.companyName || currentUser.schoolName || currentUser.firstName || "Your school";

  // Ends the signup-service session (POST /auth/logout) and clears "currentUser".
  const handleLogout = async () => {
    // To the website home page first: ending the session while still on a protected page
    // would make its route guard send the user to /login instead.
    navigate("/", { replace: true });
    await signOut();
  };

  const handleSaveCandidate = (id) => toggleSaved(id);

  // Only the School Admin has the school profile; a member works with jobs and applicants.
  const isAdmin = !currentUser.isMember;
  const usage = planUsage({
    limits: billing.entitlements?.limits,
    // A member's list holds only their own jobs: the school's number isn't known then.
    jobs: ownSchoolId && !jobsLoading && !jobsError ? jobs : null,
    invitationsSent: invitations.sentThisMonth,
    teamMembersUsed: isAdmin && billing.entitlements?.source !== "NONE" ? billing.teamMembersUsed : null,
  });

  const outletCtx = {
    jobs,
    setJobs,
    refreshJobs,
    jobsLoading,
    jobsError,
    applicants,
    applicationsStatus,
    refreshApplications,
    changeApplicantStatus,
    logoImage,
    schoolProfile,
    refreshSchoolProfile,
    interviews,
    saveInterview,
    setInterviewStatus,
    invitations,
    billing,
    planUsage: usage,
    currentUser,
    schoolName,
    handleLogout,
    handleSaveCandidate,
    notifications,
    setLeaveGuard,
  };

  const about = [schoolProfile?.board, schoolProfile?.address?.city].filter(Boolean).join(" · ");
  const accountItems = [
    isAdmin
      ? { label: "School Settings", path: PROFILE_PATH, icon: Settings }
      : { label: "Settings", path: "/school/settings", icon: Settings },
    { label: "View Profile", path: "/school/view-profile", icon: Building2 },
  ];
  const menuProps = {
    menu: SCHOOL_MENU,
    label: "School menu",
    activeId: activeSchoolItem(location),
    badges: schoolBadges({
      jobs,
      applicants,
      invitations: invitations.invitations,
      interviews,
      unread: notifications.unread,
    }),
    onGo: (path) => goTo(path === PROFILE_PATH && !isAdmin ? "/school/settings" : path),
  };
  const planCard = { billing, usage, canChange: isAdmin, onOpen: () => goTo("/school/plans") };
  const logout = () => guarded(() => void handleLogout());

  return (
    <div className={styles.page}>
      <TopBar
        name={schoolName}
        photo={logoImage}
        accountItems={accountItems}
        search={APPLICANT_SEARCH}
        onGo={goTo}
        onLogout={logout}
        notifications={notifications}
        menuOpen={mobileNavOpen}
        onToggleMenu={() => setMobileNavOpen((open) => !open)}
      >
        <span className={styles.topAction}>
          <Button type="button" variant="filled" onClick={() => goTo("/school/post-job")}>
            Post a Job
          </Button>
        </span>
      </TopBar>

      {mobileNavOpen && (
        <div className={styles.phoneMenu}>
          <PlanCard variant="phone" {...planCard} />
          <SideMenu variant="phone" {...menuProps} />
          <div className={styles.phoneMenuFooter}>
            <InstallAppButton variant="header" />
            <button type="button" onClick={logout} className={styles.logoutButton}>
              <LogOut size={18} aria-hidden="true" /> Logout
            </button>
          </div>
        </div>
      )}

      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <div className={styles.profileCard}>
            <div className={styles.profileRow}>
              {logoImage ? (
                <DocumentImage src={logoImage} alt="" className={styles.profileAvatar} />
              ) : (
                <span className={`${styles.profileAvatar} ${styles.profileInitials}`} aria-hidden="true">
                  <Building2 size={20} />
                </span>
              )}
              <div className={styles.profileText}>
                <p className={styles.profileName} title={schoolName}>
                  {schoolName}
                </p>
                <p className={styles.profileSubtitle}>{about || "School Account"}</p>
              </div>
            </div>
          </div>

          <div className={styles.menuScroll}>
            <PlanCard {...planCard} />
            <SideMenu {...menuProps} />
          </div>

          <div className={styles.bottomNav}>
            <button type="button" onClick={logout} className={styles.logoutButton}>
              <LogOut size={18} aria-hidden="true" /> Logout
            </button>
          </div>
        </aside>

        <main className={styles.main}>
          <NotificationCenter center={notifications} />
          <Outlet context={outletCtx} />
        </main>
      </div>
    </div>
  );
};

export default SchoolLayout;
