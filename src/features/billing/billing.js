import { formatIndianNumber } from "../../lib/formatMoney";

/** PlanRequestStatus (schoolprofile-contracts) → the text on the pages. */
export const REQUEST_STATUS = {
  REQUESTED: "Waiting for payment",
  PAID: "Paid",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  REVOKED: "Undone",
};

export const isFreePlan = (plan) => Number(plan?.price) === 0;

export const formatAmount = (amount) => `₹${formatIndianNumber(amount)}`;

/** "₹4,999 per year"; "Free". */
export const formatPrice = ({ price, billingPeriod }) =>
  Number(price) === 0 ? "Free" : `${formatAmount(price)} per ${billingPeriod === "YEARLY" ? "year" : "month"}`;

/** The next plan up for a school on the free one: the first paid plan of the list. */
export const upgradeOf = (entitlements, plans) =>
  entitlements.source === "FREE" ? plans.find((plan) => !isFreePlan(plan)) : undefined;

const count = (limit, one, many) =>
  limit == null ? `Unlimited ${many}` : limit === 0 ? `No ${many}` : `${limit} ${limit === 1 ? one : many}`;

/** What a plan allows, one line each: [{ text, included }]. An empty limit is unlimited. */
export function planFeatures(limits) {
  const { activeJobs, invitationsPerMonth, talentPool, teamMembers } = limits || {};
  const pool = talentPool !== false;
  const lines = [
    { text: count(activeJobs, "active job", "active jobs"), included: activeJobs !== 0 },
    { text: pool ? "Talent Pool" : "No Talent Pool", included: pool },
  ];
  // Teachers are invited from the Talent Pool.
  if (pool) {
    lines.push({
      text: `${count(invitationsPerMonth, "invitation", "invitations")} a month`,
      included: invitationsPerMonth !== 0,
    });
  }
  lines.push({ text: count(teamMembers, "team member", "team members"), included: teamMembers !== 0 });
  return lines;
}

/** Days until a paid plan ends (0 = today); null when it doesn't end. */
export function daysLeft(validUntil, now = new Date()) {
  if (!validUntil) return null;
  return Math.max(0, Math.ceil((new Date(validUntil) - now) / 86400000));
}

export const ENDS_SOON_DAYS = 14;

/** The paid request that goes on when the running plan ends, if there is one. */
export const renewalOf = ({ validUntil }, requests) =>
  requests.find((r) => r.status === "PAID" && r.periodStart === validUntil);

/** Job statuses that count for a plan's active jobs (job service). */
const COUNTED_JOBS = ["Active", "Scheduled", "Pending Approval"];

/**
 * What the school has used of its plan: [{ label, used, limit, percent, full, excluded? }].
 * `limit` null = no limit; `used` null = not known here. `jobs`: all jobs of the school, or null;
 * `teamMembersUsed`: null leaves the line out.
 */
export function planUsage({ limits, jobs, invitationsSent, teamMembersUsed }) {
  const { activeJobs, invitationsPerMonth, talentPool, teamMembers } = limits || {};
  const line = (label, used, limit = null) => ({
    label,
    used,
    limit,
    full: limit != null && used != null && used >= limit,
    percent: limit ? Math.min(100, ((used ?? 0) / limit) * 100) : 100,
  });
  const lines = [
    line("Active jobs", jobs ? jobs.filter((job) => COUNTED_JOBS.includes(job.status)).length : null, activeJobs),
    talentPool === false
      ? { label: "Talent Pool", used: null, limit: null, excluded: true }
      : line("Invitations this month", invitationsSent ?? null, invitationsPerMonth),
  ];
  if (teamMembersUsed != null) lines.push(line("Team members", teamMembersUsed, teamMembers));
  return lines;
}

/** "3 of 5", "3 · no limit", "Up to 5", "Not in your plan". */
export function usageText({ used, limit, excluded }, between = " of ") {
  if (excluded) return "Not in your plan";
  if (limit == null) return used == null ? "No limit" : `${used} · no limit`;
  return used == null ? `Up to ${limit}` : `${used}${between}${limit}`;
}

/** The service refused because of the school's plan (job, applications, teacher-profile). */
export const isPlanLimit = (error) => {
  const data = error?.response?.data;
  return data?.errorCode === "PLAN_LIMIT" || data?.code === "PLAN_LIMIT";
};

/** The service's own reason for a refusal, else `fallback`. */
export const billingError = (error, fallback) => {
  const status = error?.response?.status;
  return (status >= 400 && status < 500 && error.response.data?.message) || fallback;
};
