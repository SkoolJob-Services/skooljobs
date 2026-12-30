import { describe, expect, it } from "vitest";
import { APPLICATION_STATUS_LABELS } from "../ownApplications";
import { APPLICATION_TABS, activeMenuItem, applicationsInTab, filterJobs, TEACHER_MENU } from "./menuItems";

describe("activeMenuItem", () => {
  it("highlights the item of every menu link", () => {
    for (const item of TEACHER_MENU.flatMap((group) => group.items)) {
      const [pathname, search = ""] = item.path.split("?");
      expect(activeMenuItem({ pathname, search })).toBe(item.id);
    }
  });
  it("keeps the parent item highlighted on pages without their own", () => {
    expect(activeMenuItem({ pathname: "/teacher/jobs/42" })).toBe("jobs");
    expect(activeMenuItem({ pathname: "/teacher/resume" })).toBe("jobs");
    expect(activeMenuItem({ pathname: "/teacher/activity" })).toBe("dashboard");
    expect(activeMenuItem({ pathname: "/teacher/profile", search: "?section=contact" })).toBe("profile");
  });
});

describe("applicationsInTab", () => {
  it("has a tab for every status the service can send", () => {
    const labels = APPLICATION_TABS.map((t) => t.label);
    for (const label of Object.values(APPLICATION_STATUS_LABELS)) expect(labels).toContain(label);
  });
  it("lists only that status, and everything under All", () => {
    const list = [{ status: "Shortlisted" }, { status: "Withdrawn" }];
    expect(applicationsInTab(list, "shortlisted")).toEqual([{ status: "Shortlisted" }]);
    expect(applicationsInTab(list, "all")).toHaveLength(2);
    expect(applicationsInTab(list, "unknown")).toHaveLength(2);
  });
});

describe("filterJobs", () => {
  const jobs = [
    { role: "TGT Mathematics", school: "D P School", location: "Noida", skill: "Mathematics", type: "Full time" },
    { role: "PGT Physics", school: "AVMIC", location: "Indore", skill: "Physics", type: "Part time" },
  ];
  it("finds every word anywhere in the job", () => {
    expect(filterJobs(jobs, { query: "math noida" })).toEqual([jobs[0]]);
    expect(filterJobs(jobs, { query: "Maths " })).toEqual([jobs[0]]);
    expect(filterJobs(jobs, { query: "math indore" })).toEqual([]);
    expect(filterJobs(jobs, {})).toEqual(jobs);
  });
  it("applies subject and type", () => {
    expect(filterJobs(jobs, { subject: "Physics" })).toEqual([jobs[1]]);
    expect(filterJobs(jobs, { subject: "Physics", type: "Full time" })).toEqual([]);
  });
});
