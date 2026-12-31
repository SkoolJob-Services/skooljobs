import {
  BriefcaseBusiness,
  Calendar,
  ClipboardList,
  Eye,
  FileText,
  LayoutDashboard,
  Mail,
  Settings,
  UserRound,
} from "lucide-react";

/** The teacher area's menu (side menu on a computer, menu button on a phone) and its page tabs. */

/** `badge`: which count from TeacherLayout is shown next to the item. */
export const TEACHER_MENU = [
  {
    title: "Workspace",
    items: [
      { id: "dashboard", label: "Dashboard", path: "/teacher/dashboard", icon: LayoutDashboard },
      { id: "jobs", label: "All Jobs", path: "/teacher/all-jobs", icon: BriefcaseBusiness },
    ],
  },
  {
    title: "Track",
    items: [
      { id: "applications", label: "My Applications", path: "/teacher/applications", icon: ClipboardList, badge: "applications" },
      { id: "invitations", label: "Invitations", path: "/teacher/invitations", icon: Mail, badge: "invitations", alert: true },
      { id: "interviews", label: "Interviews", path: "/teacher/interviews", icon: Calendar, badge: "interviews" },
    ],
  },
  {
    title: "Profile",
    items: [
      { id: "profile", label: "My Profile", path: "/teacher/profile", icon: UserRound },
      { id: "viewProfile", label: "View Profile", path: "/teacher/profile?section=viewProfile", icon: Eye },
      { id: "resume", label: "Resume", path: "/teacher/profile?section=resume", icon: FileText },
    ],
  },
  {
    title: "Settings",
    items: [{ id: "settings", label: "Settings", path: "/teacher/settings", icon: Settings }],
  },
];

/** First part of the path after /teacher → the menu item it belongs to. */
const ITEM_OF_PAGE = {
  dashboard: "dashboard",
  activity: "dashboard",
  "all-jobs": "jobs",
  jobs: "jobs",
  resume: "jobs",
  applications: "applications",
  invitations: "invitations",
  interviews: "interviews",
  profile: "profile",
  settings: "settings",
};

/** The menu item to highlight for a page ({ pathname, search } of the router's location). */
export function activeMenuItem({ pathname, search = "" }) {
  const page = pathname.split("/")[2] || "dashboard";
  const section = page === "profile" && new URLSearchParams(search).get("section");
  // Parts of the profile page with their own menu item.
  if (section === "viewProfile" || section === "resume") return section;
  return ITEM_OF_PAGE[page] || null;
}

/** My Applications tabs: `label` is also the status text of the applications in it. */
export const APPLICATION_TABS = [
  { id: "all", label: "All" },
  { id: "under-review", label: "Under Review" },
  { id: "shared", label: "Shared with School" },
  { id: "shortlisted", label: "Shortlisted" },
  { id: "selected", label: "Selected" },
  { id: "rejected", label: "Rejected" },
  { id: "withdrawn", label: "Withdrawn" },
];

/** The applications a tab lists. */
export function applicationsInTab(applications, tabId) {
  const tab = APPLICATION_TABS.find((t) => t.id === tabId);
  if (!tab || tab.id === "all") return applications;
  return applications.filter((a) => a.status === tab.label);
}

/** Jobs matching the search text (every word, in the role, school, city or subject) and the filters. */
export function filterJobs(jobs, { query = "", subject = "", type = "" } = {}) {
  // "maths" also finds Mathematics.
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word === "maths" ? "math" : word));
  return jobs.filter((job) => {
    if (subject && job.skill !== subject) return false;
    if (type && job.type !== type) return false;
    const text = [job.role, job.school, job.location, job.skill].filter(Boolean).join(" ").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
