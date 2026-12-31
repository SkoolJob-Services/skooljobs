import { describe, expect, it } from "vitest";
import { daysLeft, formatPrice, isPlanLimit, planFeatures, planUsage, upgradeOf, usageText } from "./billing";

describe("billing", () => {
  it("shows a price with its period", () => {
    expect(formatPrice({ price: 0 })).toBe("Free");
    expect(formatPrice({ price: 125000, billingPeriod: "YEARLY" })).toBe("₹1,25,000 per year");
    expect(formatPrice({ price: 499.5, billingPeriod: "MONTHLY" })).toBe("₹499.5 per month");
  });

  it("lists what a plan allows; an empty limit is unlimited", () => {
    const texts = (limits) => planFeatures(limits).map((line) => line.text);
    expect(texts({})).toEqual(["Unlimited active jobs", "Talent Pool", "Unlimited invitations a month", "Unlimited team members"]);
    expect(texts({ activeJobs: 1, talentPool: false, invitationsPerMonth: 5, teamMembers: 0 })).toEqual([
      "1 active job",
      "No Talent Pool",
      "No team members",
    ]);
  });

  it("offers the first paid plan to a school on the free one only", () => {
    const plans = [{ name: "Free", price: 0 }, { name: "Growth", price: 999 }, { name: "Scale", price: 2999 }];
    expect(upgradeOf({ source: "FREE" }, plans).name).toBe("Growth");
    expect(upgradeOf({ source: "FREE" }, plans.slice(0, 1))).toBeUndefined();
    expect(upgradeOf({ source: "PLAN" }, plans)).toBeUndefined();
  });

  it("counts the days until a plan ends", () => {
    const now = new Date("2027-01-01T10:00:00Z");
    expect(daysLeft(null, now)).toBeNull();
    expect(daysLeft("2027-01-03T09:00:00Z", now)).toBe(2);
    expect(daysLeft("2026-12-01T09:00:00Z", now)).toBe(0);
  });

  it("shows what is used of a plan", () => {
    const jobs = ["Active", "Pending Approval", "Scheduled", "Draft", "Closed"].map((status) => ({ status }));
    const texts = (values) => planUsage(values).map((line) => `${line.label}: ${usageText(line)}`);
    const limits = { activeJobs: 3, talentPool: true, invitationsPerMonth: 20, teamMembers: 2 };
    expect(texts({ limits, jobs, invitationsSent: 5, teamMembersUsed: 1 })).toEqual([
      "Active jobs: 3 of 3",
      "Invitations this month: 5 of 20",
      "Team members: 1 of 2",
    ]);
    expect(planUsage({ limits, jobs, invitationsSent: 5 }).map((l) => [l.full, l.percent])).toEqual([[true, 100], [false, 25]]);
    // A member doesn't see all jobs of the school; without a limit only the number is shown.
    expect(texts({ limits: { activeJobs: 3, talentPool: false }, jobs: null })).toEqual([
      "Active jobs: Up to 3",
      "Talent Pool: Not in your plan",
    ]);
    expect(texts({ limits: {}, jobs, invitationsSent: 0 })).toEqual([
      "Active jobs: 3 · no limit",
      "Invitations this month: 0 · no limit",
    ]);
  });

  it("knows a refusal because of the plan", () => {
    expect(isPlanLimit({ response: { status: 400, data: { errorCode: "PLAN_LIMIT" } } })).toBe(true);
    expect(isPlanLimit({ response: { status: 400, data: { code: "JOB_001" } } })).toBe(false);
    expect(isPlanLimit(new Error("offline"))).toBe(false);
  });
});
