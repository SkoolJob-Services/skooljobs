import { describe, expect, it } from "vitest";
import { APPLICATION_TABS, jobOf, rejectionReason, summarizeApplications } from "./applications";

const app = (status, extra = {}) => ({ application_id: status, job_id: "j1", status, ...extra });

describe("admin applications", () => {
  it("puts every open application in one tab: new ones wait for the admin, shared ones are with the school", () => {
    const tab = (key) => APPLICATION_TABS.find((t) => t.key === key).match;
    expect(tab("review")(app("submitted"))).toBe(true);
    expect(tab("school")(app("submitted"))).toBe(false);
    ["admin_approved", "shortlisted", "rejected_by_school", "hired"].forEach((s) => expect(tab("school")(app(s))).toBe(true));
    expect(tab("rejected")(app("admin_rejected"))).toBe(true);
  });

  it("gives the reason of whoever rejected it", () => {
    expect(rejectionReason(app("admin_rejected", { admin_review: { notes: "No B.Ed" }, school_notes: "x" }))).toBe("No B.Ed");
    expect(rejectionReason(app("rejected_by_school", { school_notes: "Position already filled" }))).toBe("Position already filled");
    expect(rejectionReason(app("rejected_by_school"))).toBe("No reason given");
    expect(rejectionReason(app("shortlisted", { school_notes: "x" }))).toBe("");
  });

  it("sums up a teacher's applications", () => {
    const list = ["submitted", "admin_approved", "shortlisted", "hired", "admin_rejected", "rejected_by_school", "withdrawn"].map((s) => app(s));
    expect(summarizeApplications(list)).toEqual({
      applied: 7, awaiting: 1, shared: 4, shortlisted: 2, selected: 1, rejected: 2, withdrawn: 1,
    });
  });

  it("names the job and school, also when the job is gone", () => {
    const jobs = [{ id: "j1", title: "PGT Maths", schoolProfileId: "s1", schoolName: "Old name" }];
    const schools = [{ id: "s1", name: "Green Valley" }];
    expect(jobOf(app("hired"), jobs, schools)).toMatchObject({ title: "PGT Maths", schoolName: "Green Valley" });
    expect(jobOf(app("hired", { job_id: "x", school_id: "s1" }), jobs, schools)).toMatchObject({
      title: "Job no longer listed",
      schoolName: "Green Valley",
    });
  });
});
