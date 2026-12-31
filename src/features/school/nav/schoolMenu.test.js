import { describe, expect, it } from "vitest";
import { activeSchoolItem, SCHOOL_MENU, schoolBadges, statusTabs } from "./schoolMenu";

describe("school menu", () => {
  it("highlights the item of every menu link and of the pages behind it", () => {
    for (const item of SCHOOL_MENU.flatMap((group) => group.items)) {
      expect(activeSchoolItem({ pathname: item.path })).toBe(item.id);
    }
    expect(activeSchoolItem({ pathname: "/school/manage-jobs/42" })).toBe("jobs");
    expect(activeSchoolItem({ pathname: "/school/post-job" })).toBe("jobs");
    expect(activeSchoolItem({ pathname: "/school/view-profile" })).toBe("settings");
    expect(activeSchoolItem({ pathname: "/school/settings" })).toBe("settings");
  });

  it("counts only what needs attention", () => {
    expect(
      schoolBadges({
        jobs: [{ status: "Active" }, { status: "Draft" }],
        applicants: [{ status: "Not Reviewed" }, { status: "Reviewed" }],
        invitations: [{ status: "PENDING" }, { status: "ACCEPTED" }, { status: "EXPIRED" }],
        interviews: [{ status: "Scheduled" }, { status: "Confirmed" }, { status: "Cancelled" }],
        unread: 4,
      }),
    ).toEqual({ jobs: 1, applicants: 1, invitations: 1, interviews: 2, notifications: 4 });
  });

  it("makes a tab with a number for each status", () => {
    expect(statusTabs([{ status: "Active" }, { status: "Paused" }], ["Active", "Closed"])).toEqual([
      { id: "all", label: "All", count: 2 },
      { id: "Active", label: "Active", count: 1 },
      { id: "Closed", label: "Closed", count: 0 },
    ]);
  });
});
