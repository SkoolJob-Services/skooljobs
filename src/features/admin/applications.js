import { useCallback, useEffect, useRef, useState } from "react";
import { listApplications, reviewApplications } from "../../services/applicationService";
import { getTeachersByIds } from "../../services/teacherprofileService";
import { PROFILE_REFRESH } from "../../lib/profileRefresh";
import { userIdOf } from "./teacherFields";

/*
 * Applications as the ADMIN sees them. Every application goes to the ADMIN first (submitted);
 * the ADMIN shortlists it, which shares it with the school that posted the job
 * (admin_approved), or rejects it with a reason (admin_rejected). From then on the school
 * decides (shortlisted, rejected_by_school, hired) and the ADMIN follows it here.
 */

/** ApplicationStatus → the ADMIN's words, and the chip class of common.module.css. */
export const ADMIN_STATUS = {
  submitted: { label: "Awaiting review", chip: "chipPending" },
  admin_approved: { label: "Shared with school", chip: "chipInfo" },
  admin_rejected: { label: "Rejected by SkoolJobs", chip: "chipDanger" },
  shortlisted: { label: "Shortlisted by school", chip: "chipInfo" },
  rejected_by_school: { label: "Rejected by school", chip: "chipDanger" },
  hired: { label: "Selected", chip: "chipSuccess" },
  withdrawn: { label: "Withdrawn", chip: "chipNeutral" },
};
export const statusLabel = (status) => ADMIN_STATUS[status]?.label || status || "—";

const WITH_SCHOOL = ["admin_approved", "shortlisted", "rejected_by_school", "hired"];

/** Tabs of Admin → Applications. */
export const APPLICATION_TABS = [
  { key: "review", label: "Awaiting review", match: (a) => a.status === "submitted" },
  { key: "school", label: "Shared with schools", match: (a) => WITH_SCHOOL.includes(a.status) },
  { key: "rejected", label: "Rejected by SkoolJobs", match: (a) => a.status === "admin_rejected" },
  { key: "all", label: "All", match: () => true },
];

/** Why an application was rejected, by whoever rejected it; "" when it wasn't. */
export function rejectionReason(application) {
  if (application.status === "admin_rejected") return application.admin_review?.notes || "No reason given";
  if (application.status === "rejected_by_school") return application.school_notes || "No reason given";
  return "";
}

/** How a teacher's applications went: counts for the summary line. */
export function summarizeApplications(applications) {
  const count = (...statuses) => applications.filter((a) => statuses.includes(a.status)).length;
  return {
    applied: applications.length,
    awaiting: count("submitted"),
    shared: count(...WITH_SCHOOL),
    shortlisted: count("shortlisted", "hired"),
    selected: count("hired"),
    rejected: count("admin_rejected", "rejected_by_school"),
    withdrawn: count("withdrawn"),
  };
}

/** Title and school of an application's job, from the ADMIN's job and school lists. */
export function jobOf(application, jobs = [], schools = []) {
  const job = jobs.find((j) => String(j.id) === String(application.job_id));
  const schoolId = application.school_id || job?.schoolProfileId;
  const school = schools.find((s) => String(s.id) === String(schoolId));
  return {
    title: job?.title || "Job no longer listed",
    subject: job?.subject || "",
    location: job?.location || "",
    schoolName: school?.name || job?.schoolName || "School not known",
  };
}

const PAGE_LIMIT = 100;
const MAX_PAGES = 50;

/** Every application matching the query, page by page (the service returns at most 100 at a time). */
export async function loadAllApplications(query = {}) {
  const all = new Map();
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data } = await listApplications({ ...query, page, limit: PAGE_LIMIT });
    const rows = data?.data || [];
    rows.forEach((a) => all.set(a.application_id, a));
    if (rows.length < PAGE_LIMIT || page * PAGE_LIMIT >= (data?.total ?? 0)) break;
  }
  return [...all.values()];
}

/** Teacher profiles by login id (POST /teachers/batch, 100 at a time). */
async function loadTeachers(ids) {
  const teachers = new Map();
  for (let i = 0; i < ids.length; i += PAGE_LIMIT) {
    try {
      const { data } = await getTeachersByIds(ids.slice(i, i + PAGE_LIMIT));
      (Array.isArray(data) ? data : []).forEach((t) => teachers.set(String(userIdOf(t)), t));
    } catch (error) {
      console.warn("Couldn't load the applicants' profiles:", error);
    }
  }
  return teachers;
}

export const messageOf = (error, fallback) => error?.response?.data?.message || fallback;

/** All applications with the teachers' profiles, and the ADMIN's decision on one or several. */
export function useAdminApplications(enabled) {
  const [state, setState] = useState({ applications: [], teachers: new Map(), status: enabled ? "loading" : "local" });
  const run = useRef(0);
  const reloadTimer = useRef(null);

  const load = useCallback(async () => {
    const current = ++run.current;
    try {
      const applications = await loadAllApplications();
      const teachers = await loadTeachers([...new Set(applications.map((a) => a.teacher_user_id).filter(Boolean))]);
      if (current === run.current) setState({ applications, teachers, status: "ready" });
    } catch (error) {
      if (current !== run.current) return;
      console.error("Failed to load applications:", error);
      setState((prev) => ({ ...prev, status: "error" }));
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const timer = setTimeout(load, 0);
    return () => {
      clearTimeout(timer);
      clearTimeout(reloadTimer.current);
      run.current += 1;
    };
  }, [enabled, load]);

  /**
   * approve = shortlist and share with the school; reject needs the reason. Returns
   * { accepted: [id], refused: [{ application_id, message }] }. The change shows at once and
   * the list is read again once the service has stored it.
   */
  const review = async (ids, action, notes = "") => {
    const result = { accepted: [], refused: [] };
    for (let i = 0; i < ids.length; i += PAGE_LIMIT) {
      const { data } = await reviewApplications({
        application_ids: ids.slice(i, i + PAGE_LIMIT),
        action,
        ...(notes ? { notes } : {}),
      });
      result.accepted.push(...(data?.accepted || []));
      result.refused.push(...(data?.refused || []));
    }
    // A reload that started before this decision would put the old status back: drop it.
    run.current += 1;
    clearTimeout(reloadTimer.current);
    const done = new Set(result.accepted);
    setState((prev) => ({
      ...prev,
      applications: prev.applications.map((a) =>
        done.has(a.application_id)
          ? {
              ...a,
              status: action === "approve" ? "admin_approved" : "admin_rejected",
              admin_review: { action, notes, actioned_at: new Date().toISOString() },
            }
          : a,
      ),
    }));
    reloadTimer.current = setTimeout(load, PROFILE_REFRESH.delayMs);
    return result;
  };

  return { ...state, refresh: load, review };
}
