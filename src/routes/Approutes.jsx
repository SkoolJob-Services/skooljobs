import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import styles from "./Approutes.module.css";
import { GuestRoute, HomeRedirect, RoleRoute, ProtectedRoute } from "../features/auth/routeGuards";
import { TenantGate } from "../features/tenant/TenantGate";
import { LoginPage } from "../features/login/LoginPage";
import { LoginVerifyPage } from "../features/login/LoginVerifyPage";
import { PinLoginPage } from "../features/pin/PinLoginPage";
import { PinSetupPage } from "../features/pin/PinSetupPage";
import { SignupPage } from "../features/signup/SignupPage";
import { SignupVerifyPage } from "../features/signup/SignupVerifyPage";
import { SignupDonePage } from "../features/signup/SignupDonePage";
import { InvitePage } from "../features/invite/InvitePage";
import { InviteVerifyPage } from "../features/invite/InviteVerifyPage";
import PublicJobView from "../pages/PublicJobView";
import SiteLayout from "../site/SiteLayout";
import HomePage from "../site/pages/HomePage";
import AboutPage from "../site/pages/AboutPage";
import ServicesPage from "../site/pages/ServicesPage";
import ContactPage from "../site/pages/ContactPage";
import BlogPage from "../site/pages/BlogPage";
import BlogPostPage from "../site/pages/BlogPostPage";
import JobsPage from "../site/pages/JobsPage";
import ResumeBuilderPage from "../site/pages/ResumeBuilderPage";
import JdBuilderPage from "../site/pages/JdBuilderPage";

// Heavy, rarely-used docs pages — keep them out of the main bundle.
const ApiSpecPage = lazy(() => import("../pages/ApiSpecPage"));
const ApiSwaggerPage = lazy(() => import("../pages/ApiSwaggerPage"));
import SchoolLayout from "../layouts/SchoolLayout";
import TeacherLayout from "../layouts/TeacherLayout";
import AdminLayout from "../layouts/AdminLayout";
import AdminDashboard from "../pages/admin/AdminDashboard";
import AdminJobs from "../pages/admin/AdminJobs";
import AdminSchools from "../pages/admin/AdminSchools";
import AdminInviteSchools from "../pages/admin/AdminInviteSchools";
import AdminJobApprovals from "../pages/admin/AdminJobApprovals";
import AdminBilling from "../pages/admin/AdminBilling";
import AdminTeachers from "../pages/admin/AdminTeachers";
import AdminApplications from "../pages/admin/AdminApplications";
import AdminPostJob from "../pages/admin/AdminPostJob";
import AdminManageJobs from "../pages/admin/AdminManageJobs";
import AdminSettings from "../pages/admin/AdminSettings";
import SchoolHome from "../pages/school/SchoolHome";
import SchoolViewProfile from "../pages/school/SchoolViewProfile";
import SchoolPostJob from "../pages/school/SchoolPostJob";
import SchoolManageJobs from "../pages/school/SchoolManageJobs";
import SchoolJobDetail from "../pages/school/SchoolJobDetail";
import SchoolAllApplicants from "../pages/school/SchoolAllApplicants";
import SchoolInterviews from "../pages/school/SchoolInterviews";
import SchoolTalentPool from "../pages/school/SchoolTalentPool";
import SchoolInvitations from "../pages/school/SchoolInvitations";
import SchoolAnalytics from "../pages/school/SchoolAnalytics";
import SchoolPlans from "../pages/school/SchoolPlans";
import SchoolNotifications from "../pages/school/SchoolNotifications";
import SchoolSettings from "../pages/school/SchoolSettings";
import SchoolProfile from "../pages/school/SchoolProfile";
import TeacherHome from "../pages/teacher/TeacherHome";
import TeacherAllJobs from "../pages/teacher/TeacherAllJobs";
import TeacherResume from "../pages/teacher/TeacherResume";
import TeacherActivity from "../pages/teacher/TeacherActivity";
import TeacherProfile from "../pages/teacher/TeacherProfile";
import TeacherApplications from "../pages/teacher/TeacherApplications";
import TeacherInvitations from "../pages/teacher/TeacherInvitations";
import TeacherInterviews from "../pages/teacher/TeacherInterviews";
import TeacherJobDetail from "../pages/teacher/TeacherJobDetail";
import TeacherSettings from "../pages/teacher/TeacherSettings";


/** Login, signup and invite need the tenant (GET /tenants/current) before they render. */
function TenantPages() {
  return (
    <TenantGate>
      <Outlet />
    </TenantGate>
  );
}

const SCHOOL_ROLES = ["SCHOOL_ADMIN", "SCHOOL_MEMBER"];

function AppRoutes() {
  return (
    <Routes>
      {/* Public website (ported from dev.skooljobs.com) — the landing page for everyone */}
      <Route element={<SiteLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/resume-builder" element={<ResumeBuilderPage />} />
        <Route path="/jd-builder" element={<JdBuilderPage />} />
      </Route>

      {/* "/app" sends logged-in users to their area (by role from the token), others to /login */}
      <Route path="/app" element={<HomeRedirect />} />

      {/* Signup service OTP flows — same pages as cattlemgmtapp */}
      <Route element={<TenantPages />}>
        <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
        <Route path="/login/verify" element={<GuestRoute><LoginVerifyPage /></GuestRoute>} />
        <Route path="/login/pin" element={<GuestRoute><PinLoginPage /></GuestRoute>} />
        <Route path="/pin/setup" element={<ProtectedRoute><PinSetupPage /></ProtectedRoute>} />
        <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />
        <Route path="/signup/verify" element={<GuestRoute><SignupVerifyPage /></GuestRoute>} />
        <Route path="/signup/done" element={<GuestRoute><SignupDonePage /></GuestRoute>} />
        <Route path="/invite" element={<GuestRoute><InvitePage /></GuestRoute>} />
        <Route path="/invite/verify" element={<GuestRoute><InviteVerifyPage /></GuestRoute>} />
      </Route>

      <Route path="/public-job/:jobId" element={<PublicJobView />} />

      {/* Living API spec & data model docs (public) */}
      <Route
        path="/api-specification-and-datamodel"
        element={
          <Suspense fallback={<div className={styles.loading}>Loading…</div>}>
            <ApiSpecPage />
          </Suspense>
        }
      />
      <Route
        path="/api-specification-and-datamodel/swagger"
        element={
          <Suspense fallback={<div className={styles.loading}>Loading…</div>}>
            <ApiSwaggerPage />
          </Suspense>
        }
      />

      {/* School module — school admins and members */}
      <Route element={<RoleRoute roles={SCHOOL_ROLES} />}>
        <Route path="/school" element={<SchoolLayout />}>
          <Route index element={<Navigate to="/school/dashboard" replace />} />
          <Route path="dashboard" element={<SchoolHome />} />
          <Route path="post-job" element={<SchoolPostJob />} />
          <Route path="manage-jobs" element={<SchoolManageJobs />} />
          <Route path="manage-jobs/:jobId" element={<SchoolJobDetail />} />
          <Route path="all-applicants" element={<SchoolAllApplicants />} />
          <Route path="talent-pool" element={<SchoolTalentPool />} />
          <Route path="invitations" element={<SchoolInvitations />} />
          <Route path="interviews" element={<SchoolInterviews />} />
          <Route path="analytics" element={<SchoolAnalytics />} />
          <Route path="plans" element={<SchoolPlans />} />
          <Route path="profile" element={<SchoolProfile />} />
          <Route path="view-profile" element={<SchoolViewProfile />} />
          <Route path="settings" element={<SchoolSettings />} />
          <Route path="notifications" element={<SchoolNotifications />} />
          {/* Their own pages before the new menu */}
          <Route path="saved-candidates" element={<Navigate to="/school/all-applicants?saved=1" replace />} />
          <Route path="packages" element={<Navigate to="/school/plans" replace />} />
          <Route path="transactions" element={<Navigate to="/school/plans" replace />} />
          <Route path="*" element={<Navigate to="/school/dashboard" replace />} />
        </Route>
      </Route>

      {/* Teacher module — shared layout wraps all teacher sections */}
      <Route element={<RoleRoute roles={["TEACHER"]} />}>
        <Route path="/teacher" element={<TeacherLayout />}>
          <Route index element={<Navigate to="/teacher/dashboard" replace />} />
          <Route path="dashboard" element={<TeacherHome />} />
          <Route path="all-jobs" element={<TeacherAllJobs />} />
          <Route path="resume" element={<TeacherResume />} />
          <Route path="activity" element={<TeacherActivity />} />
          <Route path="applications" element={<TeacherApplications />} />
          <Route path="invitations" element={<TeacherInvitations />} />
          <Route path="interviews" element={<TeacherInterviews />} />
          <Route path="jobs/:jobId" element={<TeacherJobDetail />} />
          <Route path="settings" element={<TeacherSettings />} />
          <Route path="profile" element={<TeacherProfile />} />
          {/* Their own pages before; now tabs of All Jobs */}
          <Route path="recommendation" element={<Navigate to="/teacher/all-jobs?tab=recommended" replace />} />
          <Route path="saved-jobs" element={<Navigate to="/teacher/all-jobs?tab=saved" replace />} />
          <Route path="*" element={<Navigate to="/teacher/dashboard" replace />} />
        </Route>
      </Route>

      {/* SkoolJobs ADMIN module — reviews jobs submitted by schools and posts jobs for several schools */}
      <Route element={<RoleRoute roles={["ADMIN"]} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="invite-schools" element={<AdminInviteSchools />} />
          <Route path="job-approvals" element={<AdminJobApprovals />} />
          <Route path="applications" element={<AdminApplications />} />
          <Route path="teachers" element={<AdminTeachers />} />
          <Route path="jobs" element={<AdminJobs />} />
          <Route path="schools" element={<AdminSchools />} />
          <Route path="post-job" element={<AdminPostJob />} />
          <Route path="manage-jobs" element={<AdminManageJobs />} />
          <Route path="billing" element={<AdminBilling />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
      </Route>

      {/* Old head-admin links: those features are now part of the admin area */}
      <Route path="/head-admin/*" element={<Navigate to="/admin/dashboard" replace />} />

      {/* Legacy redirects so old bookmarks / links still work */}
      <Route path="/school-dashboard" element={<Navigate to="/school/dashboard" replace />} />
      <Route path="/dashboard" element={<Navigate to="/teacher/dashboard" replace />} />
      <Route path="/school-profile" element={<Navigate to="/school/profile" replace />} />
      <Route path="/teacher-profile" element={<Navigate to="/teacher/profile" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;
