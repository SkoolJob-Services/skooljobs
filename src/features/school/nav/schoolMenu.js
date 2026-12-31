import {
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Calendar,
  CreditCard,
  LayoutDashboard,
  Mail,
  Search,
  Settings,
  UserRoundPlus,
} from "lucide-react";
import { isPending } from "../../invitations/useInvitations";
import { profileSections } from "../../../lib/schooldata";

/** The school area's menu (side menu on a computer, menu button on a phone). */
export const SCHOOL_MENU = [
  {
    items: [
      { id: "dashboard", label: "Dashboard", path: "/school/dashboard", icon: LayoutDashboard },
      { id: "jobs", label: "Jobs", path: "/school/manage-jobs", icon: BriefcaseBusiness, badge: "jobs" },
      { id: "applicants", label: "Applicants", path: "/school/all-applicants", icon: UserRoundPlus, badge: "applicants", alert: true },
      { id: "talentPool", label: "Talent Pool", path: "/school/talent-pool", icon: Search },
      { id: "invitations", label: "Invitations", path: "/school/invitations", icon: Mail, badge: "invitations" },
      { id: "interviews", label: "Interviews", path: "/school/interviews", icon: Calendar, badge: "interviews" },
      { id: "analytics", label: "Analytics", path: "/school/analytics", icon: BarChart3 },
      { id: "plans", label: "Plans & Billing", path: "/school/plans", icon: CreditCard },
      { id: "settings", label: "School Settings", path: "/school/profile", icon: Settings },
      { id: "notifications", label: "Notifications", path: "/school/notifications", icon: Bell, badge: "notifications", alert: true },
    ],
  },
];

/** The page after /school → the menu item it belongs to. */
const ITEM_OF_PAGE = {
  dashboard: "dashboard",
  "manage-jobs": "jobs",
  "post-job": "jobs",
  "all-applicants": "applicants",
  "talent-pool": "talentPool",
  invitations: "invitations",
  interviews: "interviews",
  analytics: "analytics",
  plans: "plans",
  profile: "settings",
  "view-profile": "settings",
  settings: "settings",
  notifications: "notifications",
};

export const activeSchoolItem = ({ pathname }) => ITEM_OF_PAGE[pathname.split("/")[2] || "dashboard"] || null;

/** School Settings: the parts of the school profile, then the team and account page. */
export const TEAM_TAB = "team";
export const SETTINGS_TABS = [...profileSections, { id: TEAM_TAB, label: "Team & Account" }];

const byStatus = (items, statuses) => statuses.map((status) => ({
  id: status,
  label: status,
  count: items.filter((item) => item.status === status).length,
}));

/** "All" and one tab per status, each with its number. The tab id is the status itself. */
export const statusTabs = (items, statuses) => [
  { id: "all", label: "All", count: items.length },
  ...byStatus(items, statuses),
];

/** Interviews that are still to happen. */
export const isOpenInterview = (interview) => interview.status === "Scheduled" || interview.status === "Confirmed";

/** Counts next to the menu items. */
export const schoolBadges = ({ jobs, applicants, invitations, interviews, unread }) => ({
  jobs: jobs.filter((job) => job.status === "Active").length,
  applicants: applicants.filter((a) => a.status === "Not Reviewed").length,
  invitations: invitations.filter(isPending).length,
  interviews: interviews.filter(isOpenInterview).length,
  notifications: unread,
});
