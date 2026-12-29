import { toOptions } from "./selectOptions";

// Workflow statuses. These stay in code on purpose: the services' rules and the screens depend on
// each one, so a status added only in configuration would do nothing. All other lists come from
// system-configuration (src/features/lists).
export const JOB_STATUS_OPTIONS = toOptions([
  "Pending Approval", "Approved", "Active", "Scheduled", "Paused", "Draft", "Closed", "Rejected",
]);
export const APPLICANT_STATUS_OPTIONS = toOptions(["Not Reviewed", "Reviewed", "Shortlisted", "Selected", "Rejected"]);
export const INTERVIEW_STATUS_OPTIONS = toOptions(["Scheduled", "Confirmed", "Completed", "Cancelled"]);
