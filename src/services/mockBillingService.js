import { decodeJwtClaims } from "../features/auth/roles";
import { sessionStore } from "../features/auth/sessionStore";
import { mockPlacesUsed, mockSchoolProfileService } from "./mockSchoolProfileService";

/**
 * In-browser stand-in for the /billing calls, under `npm run dev:mock` only (see billingService.js).
 * Same shapes and rules (BillingRules); a change is applied at once. No plan is made up: the admin
 * adds them, as on the server.
 */
const PLANS = "skooljobs_mock_plans";
const DETAILS = "skooljobs_mock_payment_details";
const REQUESTS = "skooljobs_mock_plan_requests";

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const roles = () => {
  const claims = decodeJwtClaims(sessionStore.load()?.accessToken) || {};
  return [].concat(claims.roles || claims.role || []);
};
const isAdmin = () => roles().includes("ADMIN");

function refuse(message, status = 400, code = "BIL_004") {
  const error = new Error(message);
  error.response = { status, data: { code, message } };
  return error;
}
const accepted = () => ({ status: 202, data: { commandId: crypto.randomUUID(), status: "ACCEPTED", message: "Accepted." } });
const ownSchool = async () => (await mockSchoolProfileService.getMySchoolProfile()).data;
const isFree = (plan) => Number(plan.price) === 0;

function entitlementsOf(schoolProfileId) {
  const now = new Date().toISOString();
  const paid = load(REQUESTS, [])
    .filter((r) => r.schoolProfileId === schoolProfileId && r.status === "PAID" && r.periodStart <= now && r.periodEnd > now)
    .sort((a, b) => b.periodStart.localeCompare(a.periodStart))[0];
  if (paid) {
    const { planId, planName, limits, periodEnd } = paid;
    return { schoolProfileId, source: "PLAN", planId, planName, validUntil: periodEnd, limits };
  }
  const free = load(PLANS, []).find((plan) => plan.active && isFree(plan));
  return free
    ? { schoolProfileId, source: "FREE", planId: free.planId, planName: free.name, validUntil: null, limits: free.limits }
    : { schoolProfileId, source: "NONE", planId: null, planName: null, validUntil: null, limits: {} };
}

/** How many members the school may have (null = no limit); `withoutPlan` until there is any plan. */
export function mockTeamLimit(schoolProfileId, withoutPlan) {
  const { source, limits } = entitlementsOf(schoolProfileId);
  return source === "NONE" ? withoutPlan : (limits?.teamMembers ?? null);
}

/** For the other mock services: the limits of the signed-in school; {} for anyone else. */
export async function mockPlanLimits() {
  if (isAdmin()) return {};
  try {
    return entitlementsOf((await ownSchool()).schoolProfileId).limits || {};
  } catch {
    return {};
  }
}
export const planLimitReached = (message) => refuse(message, 400, "PLAN_LIMIT");

async function change(requestId, needed, update) {
  await delay();
  const list = load(REQUESTS, []);
  const request = list.find((r) => r.requestId === requestId);
  if (!request) throw refuse("Plan request not found.", 404, "BIL_003");
  if (request.status !== needed) throw refuse("This request was already decided.");
  Object.assign(request, update(request, list));
  save(REQUESTS, list);
  return accepted();
}
const decided = (status, reason) => ({ status, reason: reason || null, decidedAt: new Date().toISOString() });

export const mockBillingService = {
  async listPlans() {
    await delay();
    const plans = load(PLANS, []).filter((plan) => plan.active || isAdmin());
    return { data: plans.sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99) || a.price - b.price) };
  },

  async savePlan(plan) {
    await delay();
    const others = load(PLANS, []).filter((p) => p.planId !== plan.planId);
    if (plan.active && isFree(plan) && others.some((p) => p.active && isFree(p))) {
      throw refuse("There is already a free plan. Change that one, or hide it first.");
    }
    save(PLANS, [...others, { ...plan, planId: plan.planId || crypto.randomUUID() }]);
    return accepted();
  },

  async getPaymentDetails() {
    await delay();
    return { data: load(DETAILS, {}) };
  },

  async savePaymentDetails(details) {
    await delay();
    save(DETAILS, details);
    return accepted();
  },

  async getMyBilling() {
    await delay();
    const { schoolProfileId } = await ownSchool();
    const requests = load(REQUESTS, []).filter((r) => r.schoolProfileId === schoolProfileId);
    return { data: { entitlements: entitlementsOf(schoolProfileId), teamMembersUsed: mockPlacesUsed(schoolProfileId), teamMemberLimit: mockTeamLimit(schoolProfileId, 3), requests } };
  },

  async requestPlan({ planId }) {
    await delay();
    const school = await ownSchool();
    const plan = load(PLANS, []).find((p) => p.planId === planId);
    const list = load(REQUESTS, []);
    if (!plan) throw refuse("Plan not found.", 404, "BIL_002");
    if (list.some((r) => r.schoolProfileId === school.schoolProfileId && r.status === "REQUESTED")) {
      throw refuse("You already have an open request. Cancel it to choose another plan.");
    }
    const { name: planName, price, billingPeriod, limits } = plan;
    list.unshift({
      requestId: crypto.randomUUID(),
      schoolProfileId: school.schoolProfileId,
      schoolName: school.schoolName || "",
      planId,
      planName,
      price,
      billingPeriod,
      limits,
      status: "REQUESTED",
      requestedAt: new Date().toISOString(),
    });
    save(REQUESTS, list);
    return accepted();
  },

  addPaymentReference: ({ requestId, paymentReference }) => change(requestId, "REQUESTED", () => ({ paymentReference })),
  cancelPlanRequest: ({ requestId }) => change(requestId, "REQUESTED", () => decided("CANCELLED")),
  rejectPlanRequest: ({ requestId, reason }) => change(requestId, "REQUESTED", () => decided("REJECTED", reason)),
  revokePlanPayment: ({ requestId, reason }) => change(requestId, "PAID", () => decided("REVOKED", reason)),

  confirmPlanPayment: ({ requestId, amountReceived, paidOn, paymentReference }) =>
    change(requestId, "REQUESTED", (request, list) => {
      const now = new Date().toISOString();
      const running = list
        .filter((r) => r.schoolProfileId === request.schoolProfileId && r.planId === request.planId)
        .filter((r) => r.status === "PAID" && r.periodEnd > now)
        .map((r) => r.periodEnd)
        .sort()
        .at(-1);
      const end = new Date(running || now);
      if (request.billingPeriod === "YEARLY") end.setFullYear(end.getFullYear() + 1);
      else end.setMonth(end.getMonth() + 1);
      return {
        ...decided("PAID"),
        amountReceived,
        paidOn,
        paymentReference: paymentReference || request.paymentReference || null,
        receiptNumber: `SJ-${now.slice(0, 10).replaceAll("-", "")}-${requestId.slice(0, 6).toUpperCase()}`,
        periodStart: running || now,
        periodEnd: end.toISOString(),
      };
    }),

  async searchPlanRequests({ status, page = 1, limit = 20 } = {}) {
    await delay();
    const found = load(REQUESTS, []).filter((r) => !status || r.status === status);
    return { data: { data: found.slice((page - 1) * limit, page * limit), total: found.length, page, limit } };
  },
};
