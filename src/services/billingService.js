import { serviceHttp } from "../api/httpClient";
import { mockApiEnabled } from "../api";
import { API_BASE_PATHS } from "./apiConfig";
import { mockBillingService } from "./mockBillingService";

/*
 * Plans, payments and what a plan allows (school-profile service, /billing). Newer than the published
 * @skooljobs/schoolprofile-api client: called directly with the same axios instance and headers.
 * Every change answers 202 and is stored a moment later; 400 with the reason when it isn't possible.
 */
const url = (path) => `${API_BASE_PATHS.schoolProfile}/billing/${path}`;
const get = (path, mock) => (mockApiEnabled ? mockBillingService[mock]() : serviceHttp.get(url(path)));
const post = (path, mock, payload) =>
  mockApiEnabled ? mockBillingService[mock](payload) : serviceHttp.post(url(path), payload);

// Plan[]: the ones offered; for the ADMIN also the hidden ones.
export const listPlans = () => get("plans", "listPlans");
// ADMIN: { planId? (none = new), name, description, price, billingPeriod, limits, active, displayOrder }
export const savePlan = (plan) => post("plans", "savePlan", plan);

// { accountName, accountNumber, ifscCode, bankName, upiId, note }
export const getPaymentDetails = () => get("payment-details", "getPaymentDetails");
export const savePaymentDetails = (details) => post("payment-details", "savePaymentDetails", details);

// School: { entitlements: { source, planName, validUntil, limits }, teamMembersUsed, teamMemberLimit, requests: [PlanRequest] }
export const getMyBilling = () => get("me", "getMyBilling");
export const requestPlan = (planId) => post("requests", "requestPlan", { planId });
export const addPaymentReference = (requestId, paymentReference) =>
  post("requests/reference", "addPaymentReference", { requestId, paymentReference });
export const cancelPlanRequest = (requestId) => post("requests/cancel", "cancelPlanRequest", { requestId });

// ADMIN: { status?, page?, limit? } → { data: [PlanRequest], total }
export const searchPlanRequests = (query = {}) => post("requests/search", "searchPlanRequests", query);
// { requestId, amountReceived, paidOn, paymentReference? }
export const confirmPlanPayment = (payload) => post("requests/confirm", "confirmPlanPayment", payload);
export const rejectPlanRequest = (requestId, reason) =>
  post("requests/reject", "rejectPlanRequest", { requestId, reason });
export const revokePlanPayment = (requestId, reason) =>
  post("requests/revoke", "revokePlanPayment", { requestId, reason });
