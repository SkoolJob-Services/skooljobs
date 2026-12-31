/**
 * The stages of an applicant on the school's lists (tabs of the Applicants page, dashboard, analytics).
 * They follow from the applicant's status (statusOptions.js) and interviews; nothing new is stored.
 */
export const APPLICANT_STAGES = ["Applied", "Viewed", "Shortlisted", "Interview", "Offered", "Rejected"];

const STAGE_OF_STATUS = {
  "Not Reviewed": "Applied",
  Reviewed: "Viewed",
  Selected: "Offered",
};

/** `hasInterview`: an interview that isn't cancelled. It counts while the applicant is shortlisted. */
export const applicantStage = (status, hasInterview) =>
  status === "Shortlisted" && hasInterview ? "Interview" : STAGE_OF_STATUS[status] || status;
